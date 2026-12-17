//! Downloads and updates OpenExile's copy of Path of Building (PoE2).
//!
//! Layout under the app data folder (`root`):
//!
//! - `<version>/` one complete copy: `src/`, `runtime/lua/`, `LICENSE.md`, `manifest.xml`
//! - `current.txt` the version in use
//! - `.staging-<version>/` a copy being built; removed when it fails
//!
//! An update builds a new copy next to the old one. Files whose SHA-1 did not change are
//! copied from the current copy; the rest come from PoB's GitHub and must match the SHA-1
//! in PoB's manifest. The new copy then has to pass a self-test (PoB starts, opens a blank
//! build and calculates) before `current.txt` points at it. The copy before stays on disk
//! as a fallback; older ones are removed.
//!
//! No Tauri here, so this can be tested away from Windows.

use std::collections::HashMap;
use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, AtomicUsize, Ordering};
use std::sync::Mutex;
use std::time::Duration;

use serde::Serialize;

use crate::pob_manifest::{self, Manifest, Wanted};

const CURRENT: &str = "current.txt";
const MANIFEST: &str = "manifest.xml";
const STAGING: &str = ".staging-";
/// Parallel downloads. raw.githubusercontent.com handles this easily.
const WORKERS: usize = 8;
const TRIES: usize = 3;
/// No single PoB file is near this; the largest data files are a few MB.
const MAX_FILE: u64 = 64 * 1024 * 1024;

#[derive(Clone, Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Progress {
    /// "manifest", "copy", "download", "test" or "done".
    pub stage: &'static str,
    pub done: usize,
    pub total: usize,
    pub bytes: u64,
}

/// The version in use, if a copy is installed and complete.
pub fn current(root: &Path) -> Option<String> {
    let version = fs::read_to_string(root.join(CURRENT)).ok()?.trim().to_string();
    let dir = root.join(&version);
    (dir.join("src").join("Launch.lua").is_file() && dir.join(MANIFEST).is_file()).then_some(version)
}

/// The folder of the version in use.
pub fn current_dir(root: &Path) -> Option<PathBuf> {
    current(root).map(|version| root.join(version))
}

fn agent(user_agent: &str) -> ureq::Agent {
    ureq::Agent::config_builder()
        .http_status_as_error(false)
        .timeout_global(Some(Duration::from_secs(60)))
        .user_agent(user_agent)
        .build()
        .into()
}

fn get(agent: &ureq::Agent, url: &str) -> Result<Vec<u8>, String> {
    let mut response = agent.get(url).call().map_err(|e| format!("could not reach GitHub ({e})"))?;
    let status = response.status().as_u16();
    if status != 200 {
        return Err(format!("GitHub answered {status} for {url}"));
    }
    let mut body = Vec::new();
    response
        .body_mut()
        .as_reader()
        .take(MAX_FILE + 1)
        .read_to_end(&mut body)
        .map_err(|e| format!("download broke off ({e})"))?;
    if body.len() as u64 > MAX_FILE {
        return Err(format!("{url} is larger than expected"));
    }
    Ok(body)
}

/// PoB's newest manifest, as text.
pub fn fetch_manifest(user_agent: &str) -> Result<String, String> {
    let body = get(&agent(user_agent), pob_manifest::MANIFEST_URL)?;
    String::from_utf8(body).map_err(|_| "The Path of Building manifest is not text.".to_string())
}

pub fn sha1_hex(bytes: &[u8]) -> String {
    sha1_smol::Sha1::from(bytes).digest().to_string()
}

/// PoB's manifest hashes some text files with Windows line endings, so its own updater
/// accepts either form; so does this.
pub fn matches_sha1(body: &[u8], sha1: &str) -> bool {
    if sha1_hex(body) == sha1 {
        return true;
    }
    if !body.contains(&b'\n') {
        return false;
    }
    let mut crlf = Vec::with_capacity(body.len() + body.len() / 20);
    for &b in body {
        if b == b'\n' {
            crlf.push(b'\r');
        }
        crlf.push(b);
    }
    sha1_hex(&crlf) == sha1
}

fn local_path(dir: &Path, wanted_path: &str) -> PathBuf {
    wanted_path.split('/').fold(dir.to_path_buf(), |path, part| path.join(part))
}

/// What the current copy holds, by path, from its own manifest.
fn current_files(root: &Path) -> HashMap<String, String> {
    let Some(dir) = current_dir(root) else { return HashMap::new() };
    let Ok(text) = fs::read_to_string(dir.join(MANIFEST)) else { return HashMap::new() };
    let Ok(manifest) = pob_manifest::parse(&text) else { return HashMap::new() };
    pob_manifest::wanted(&manifest)
        .unwrap_or_default()
        .into_iter()
        .map(|w| (w.path, w.sha1))
        .collect()
}

fn write_file(path: &Path, bytes: &[u8]) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("could not create {} ({e})", parent.display()))?;
    }
    fs::write(path, bytes).map_err(|e| format!("could not write {} ({e})", path.display()))
}

/// Downloads every file in `list` into `dir`, several at a time. Stops at the first file
/// that cannot be fetched after a few tries or whose SHA-1 is wrong.
fn download_all(
    dir: &Path,
    list: Vec<Wanted>,
    user_agent: &str,
    progress: &(dyn Fn(Progress) + Sync),
) -> Result<(), String> {
    let total = list.len();
    let queue = Mutex::new(list);
    let done = AtomicUsize::new(0);
    let bytes = AtomicU64::new(0);
    let failed = AtomicBool::new(false);
    let error: Mutex<Option<String>> = Mutex::new(None);
    let agent = agent(user_agent);
    progress(Progress { stage: "download", done: 0, total, bytes: 0 });
    std::thread::scope(|scope| {
        for _ in 0..WORKERS.min(total.max(1)) {
            scope.spawn(|| loop {
                if failed.load(Ordering::Relaxed) {
                    return;
                }
                let Some(item) = queue.lock().unwrap().pop() else { return };
                let mut last = String::new();
                let mut ok = false;
                for _ in 0..TRIES {
                    match get(&agent, &item.url) {
                        Ok(body) if item.sha1.is_empty() || matches_sha1(&body, &item.sha1) => {
                            match write_file(&local_path(dir, &item.path), &body) {
                                Ok(()) => {
                                    bytes.fetch_add(body.len() as u64, Ordering::Relaxed);
                                    ok = true;
                                }
                                Err(e) => last = e,
                            }
                            break;
                        }
                        Ok(_) => last = format!("{} did not match its checksum", item.path),
                        Err(e) => last = e,
                    }
                }
                if !ok {
                    failed.store(true, Ordering::Relaxed);
                    error.lock().unwrap().get_or_insert(last);
                    return;
                }
                let n = done.fetch_add(1, Ordering::Relaxed) + 1;
                if n.is_multiple_of(25) || n == total {
                    progress(Progress { stage: "download", done: n, total, bytes: bytes.load(Ordering::Relaxed) });
                }
            });
        }
    });
    match error.into_inner().unwrap() {
        Some(e) => Err(e),
        None => Ok(()),
    }
}

/// Removes copies other than the one in use and the one before it, and any staging left
/// behind by an update that did not finish.
fn tidy(root: &Path, keep: &[&str]) {
    let Ok(entries) = fs::read_dir(root) else { return };
    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().to_string();
        let is_dir = entry.file_type().map(|t| t.is_dir()).unwrap_or(false);
        if is_dir && !keep.contains(&name.as_str()) {
            let _ = fs::remove_dir_all(entry.path());
        }
    }
}

/// Builds the copy described by `manifest_text`, self-tests it, and switches to it.
/// Returns the new version.
pub fn install(
    root: &Path,
    manifest_text: &str,
    user_agent: &str,
    progress: &(dyn Fn(Progress) + Sync),
    self_test: &dyn Fn(&Path) -> Result<(), String>,
) -> Result<String, String> {
    let manifest: Manifest = pob_manifest::parse(manifest_text)?;
    let wanted = pob_manifest::wanted(&manifest)?;
    let version = manifest.version.clone();
    if version.is_empty() || !version.chars().all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '-') {
        return Err(format!("Unexpected Path of Building version \"{version}\"."));
    }
    fs::create_dir_all(root).map_err(|e| format!("could not create {} ({e})", root.display()))?;
    let previous = current(root);
    let staging = root.join(format!("{STAGING}{version}"));
    let _ = fs::remove_dir_all(&staging);
    fs::create_dir_all(&staging).map_err(|e| format!("could not create {} ({e})", staging.display()))?;

    let result = (|| {
        // Unchanged files come from the copy in use.
        let have = current_files(root);
        let from = current_dir(root);
        let mut fetch = Vec::new();
        let total = wanted.len();
        let mut copied: usize = 0;
        for item in wanted {
            let reuse = match (&from, have.get(&item.path)) {
                (Some(dir), Some(sha1)) if !sha1.is_empty() && *sha1 == item.sha1 => Some(local_path(dir, &item.path)),
                _ => None,
            };
            let target = local_path(&staging, &item.path);
            let copied_ok = reuse.is_some_and(|source| {
                target.parent().map(fs::create_dir_all).transpose().is_ok() && fs::copy(&source, &target).is_ok()
            });
            if copied_ok {
                copied += 1;
                if copied.is_multiple_of(200) {
                    progress(Progress { stage: "copy", done: copied, total, bytes: 0 });
                }
            } else {
                fetch.push(item);
            }
        }
        download_all(&staging, fetch, user_agent, progress)?;
        write_file(&staging.join(MANIFEST), manifest_text.as_bytes())?;
        progress(Progress { stage: "test", done: 0, total: 1, bytes: 0 });
        self_test(&staging).map_err(|e| format!("The new Path of Building {version} did not pass its self-test, so the app keeps the copy it had. {e}"))
    })();
    if let Err(e) = result {
        let _ = fs::remove_dir_all(&staging);
        return Err(e);
    }

    let target = root.join(&version);
    if previous.as_deref() == Some(version.as_str()) {
        // Reinstalling the version in use: move it aside first so it can come back.
        let aside = root.join(format!("{STAGING}old-{version}"));
        let _ = fs::remove_dir_all(&aside);
        fs::rename(&target, &aside).map_err(|e| format!("could not replace {} ({e})", target.display()))?;
    } else {
        let _ = fs::remove_dir_all(&target);
    }
    fs::rename(&staging, &target).map_err(|e| format!("could not move the new copy into place ({e})"))?;
    let pointer = root.join(format!("{CURRENT}.tmp"));
    write_file(&pointer, version.as_bytes())?;
    fs::rename(&pointer, root.join(CURRENT)).map_err(|e| format!("could not switch to the new copy ({e})"))?;
    let keep: Vec<&str> = [Some(version.as_str()), previous.as_deref()].into_iter().flatten().collect();
    tidy(root, &keep);
    progress(Progress { stage: "done", done: 1, total: 1, bytes: 0 });
    Ok(version)
}

/// Goes back to the copy kept from before the last update, if there is one.
pub fn roll_back(root: &Path) -> Result<String, String> {
    let now = current(root).ok_or("No Path of Building copy is installed.")?;
    let mut other: Vec<String> = fs::read_dir(root)
        .map_err(|e| e.to_string())?
        .flatten()
        .filter(|e| e.file_type().map(|t| t.is_dir()).unwrap_or(false))
        .map(|e| e.file_name().to_string_lossy().to_string())
        .filter(|name| !name.starts_with('.') && *name != now && root.join(name).join("src").join("Launch.lua").is_file())
        .collect();
    other.sort_by(|a, b| {
        if pob_manifest::is_newer(a, b) {
            std::cmp::Ordering::Greater
        } else if pob_manifest::is_newer(b, a) {
            std::cmp::Ordering::Less
        } else {
            std::cmp::Ordering::Equal
        }
    });
    let back = other.pop().ok_or("There is no earlier copy to go back to.")?;
    write_file(&root.join(CURRENT), back.as_bytes())?;
    Ok(back)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sha1_matches_known_value() {
        assert_eq!(sha1_hex(b"abc"), "a9993e364706816aba3e25717850c26c9cd0d89d");
        let crlf = sha1_hex(b"a\r\nb\r\n");
        assert!(matches_sha1(b"a\nb\n", &crlf));
        assert!(!matches_sha1(b"a\nc\n", &crlf));
    }

    #[test]
    fn no_copy_means_no_current() {
        let root = std::env::temp_dir().join(format!("oe-pob-test-{}", std::process::id()));
        let _ = fs::remove_dir_all(&root);
        assert_eq!(current(&root), None);
        fs::create_dir_all(root.join("0.1.0").join("src")).unwrap();
        fs::write(root.join(CURRENT), "0.1.0").unwrap();
        assert_eq!(current(&root), None, "incomplete copy must not count");
        fs::write(root.join("0.1.0").join("src").join("Launch.lua"), "").unwrap();
        fs::write(root.join("0.1.0").join(MANIFEST), "").unwrap();
        assert_eq!(current(&root).as_deref(), Some("0.1.0"));
        let _ = fs::remove_dir_all(&root);
    }
}
