//! Build lab storage and share links, without Tauri so it can be tested anywhere.
//!
//! Each build is a folder under the app data folder:
//!
//! ```text
//! builds/<build id>/build.json          history: branches, versions, notes, summaries
//! builds/<build id>/versions/<id>.xml   one Path of Building build per version
//! ```
//!
//! Plain files on purpose: the player can back them up, and a later step can put the
//! folder under real git if wanted. The history itself is worked out in `src/lab/history.ts`.

use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::time::Duration;

/// A build.json with hundreds of versions stays well under this.
const MAX_META: u64 = 32_000_000;
/// PoB build XML is rarely over 1 MB.
const MAX_XML: u64 = 20_000_000;
/// A share link's answer is one build code.
const MAX_CODE: u64 = 4_000_000;

/// Ids are made by the app (`newId` in history.ts), but they arrive from the webview, so
/// they are checked before they become part of a path.
pub fn check_id(id: &str) -> Result<&str, String> {
    let ok = !id.is_empty() && id.len() <= 64 && id.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_');
    if ok {
        Ok(id)
    } else {
        Err("That is not a build lab id.".into())
    }
}

fn build_dir(root: &Path, id: &str) -> Result<PathBuf, String> {
    Ok(root.join(check_id(id)?))
}

fn read_limited(path: &Path, limit: u64) -> Result<String, String> {
    let file = fs::File::open(path).map_err(|e| format!("Could not open {}: {e}", path.display()))?;
    let mut text = String::new();
    file.take(limit + 1)
        .read_to_string(&mut text)
        .map_err(|e| format!("Could not read {}: {e}", path.display()))?;
    if text.len() as u64 > limit {
        return Err(format!("{} is larger than expected.", path.display()));
    }
    Ok(text)
}

/// Writes through a temporary file, so a crash never leaves half a file.
fn write_atomic(path: &Path, text: &str) -> Result<(), String> {
    let dir = path.parent().ok_or("No folder to save in.")?;
    fs::create_dir_all(dir).map_err(|e| format!("Could not create {}: {e}", dir.display()))?;
    let tmp = path.with_extension("tmp");
    fs::write(&tmp, text).map_err(|e| format!("Could not save {}: {e}", tmp.display()))?;
    fs::rename(&tmp, path).map_err(|e| format!("Could not save {}: {e}", path.display()))
}

/// Every stored build.json, unread folders skipped. Newest folders first is left to the page.
pub fn list(root: &Path) -> Vec<String> {
    let Ok(entries) = fs::read_dir(root) else {
        return Vec::new();
    };
    let mut out = Vec::new();
    for entry in entries.flatten() {
        let name = entry.file_name();
        let Some(name) = name.to_str() else { continue };
        if check_id(name).is_err() {
            continue;
        }
        if let Ok(text) = read_limited(&entry.path().join("build.json"), MAX_META) {
            out.push(text);
        }
    }
    out
}

pub fn read_meta(root: &Path, id: &str) -> Result<String, String> {
    read_limited(&build_dir(root, id)?.join("build.json"), MAX_META)
}

/// The first time a build is saved in a newer file format, the file as it was is kept as
/// `build.old-format.json`, so an older OpenExile can still be given its own file back.
fn keep_old_format(path: &Path, json: &str) -> Result<(), String> {
    let backup = path.with_file_name("build.old-format.json");
    if !json.starts_with(r#"{"fileVersion":2"#) || backup.exists() || !path.exists() {
        return Ok(());
    }
    let before = read_limited(path, MAX_META)?;
    if before.starts_with(r#"{"fileVersion":1"#) {
        write_atomic(&backup, &before)?;
    }
    Ok(())
}

pub fn write_meta(root: &Path, id: &str, json: &str) -> Result<(), String> {
    if json.len() as u64 > MAX_META {
        return Err("The build's history is too large to save.".into());
    }
    let path = build_dir(root, id)?.join("build.json");
    keep_old_format(&path, json)?;
    write_atomic(&path, json)
}

fn xml_path(root: &Path, id: &str, version: &str) -> Result<PathBuf, String> {
    Ok(build_dir(root, id)?.join("versions").join(format!("{}.xml", check_id(version)?)))
}

pub fn read_xml(root: &Path, id: &str, version: &str) -> Result<String, String> {
    read_limited(&xml_path(root, id, version)?, MAX_XML)
}

pub fn write_xml(root: &Path, id: &str, version: &str, xml: &str) -> Result<(), String> {
    if !xml.contains("<PathOfBuilding") {
        return Err("That is not a Path of Building build.".into());
    }
    if xml.len() as u64 > MAX_XML {
        return Err("That build is too large to save.".into());
    }
    write_atomic(&xml_path(root, id, version)?, xml)
}

pub fn delete_xml(root: &Path, id: &str, version: &str) -> Result<(), String> {
    match fs::remove_file(xml_path(root, id, version)?) {
        Err(e) if e.kind() != std::io::ErrorKind::NotFound => Err(format!("Could not delete a version: {e}")),
        _ => Ok(()),
    }
}

pub fn delete_build(root: &Path, id: &str) -> Result<(), String> {
    let dir = build_dir(root, id)?;
    if dir.is_dir() {
        fs::remove_dir_all(&dir).map_err(|e| format!("Could not delete the build: {e}"))?;
    }
    Ok(())
}

// ---- Share links ----

/// Sites whose share links hold a Path of Building code, with the address Path of Building
/// itself downloads the code from (PoB's Modules/BuildSiteTools.lua, read 2026-12-18). Only
/// links the player pastes are fetched; guide pages are never read. poe.ninja is left out:
/// it asks other apps not to use its internal endpoints.
const SITES: &[(&str, &str, &str)] = &[
    // (name, link prefix after https://, download address with {id})
    ("pobb.in", "pobb.in/", "https://pobb.in/pob/{id}"),
    ("pob.codes", "pob.codes/b/", "https://api.pob.codes/{id}/raw"),
    ("Maxroll", "maxroll.gg/poe2/pob/", "https://maxroll.gg/poe2/api/pob/{id}"),
    ("poe2db", "poe2db.tw/pob/", "https://poe2db.tw/pob/{id}/raw"),
];

/// The site name and download address for a pasted share link.
pub fn share_link(link: &str) -> Result<(&'static str, String), String> {
    let trimmed = link.trim();
    let rest = trimmed
        .strip_prefix("https://")
        .or_else(|| trimmed.strip_prefix("http://"))
        .ok_or("Paste a link that starts with https://")?;
    let rest = rest.strip_prefix("www.").unwrap_or(rest);
    for (name, prefix, download) in SITES {
        if let Some(tail) = rest.strip_prefix(prefix) {
            let id: String = tail.chars().take_while(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_').collect();
            if id.is_empty() || id.len() > 64 {
                return Err(format!("That {name} link has no build in it."));
            }
            return Ok((name, download.replace("{id}", &id)));
        }
    }
    Err("Links from pobb.in, pob.codes, Maxroll (its Path of Building links) and poe2db work. \
         For other sites, copy the build code itself."
        .into())
}

/// Downloads the build code behind a share link.
pub fn fetch_code(link: &str, user_agent: &str) -> Result<String, String> {
    let (site, url) = share_link(link)?;
    let agent: ureq::Agent = ureq::Agent::config_builder()
        .http_status_as_error(false)
        .timeout_global(Some(Duration::from_secs(20)))
        .user_agent(user_agent)
        .build()
        .into();
    let mut response = agent.get(&url).call().map_err(|e| format!("Could not reach {site} ({e})."))?;
    let status = response.status().as_u16();
    if status == 404 {
        return Err(format!("{site} has no build at that link."));
    }
    if status != 200 {
        return Err(format!("{site} answered {status}. Try again later, or copy the build code itself."));
    }
    let mut body = String::new();
    response
        .body_mut()
        .as_reader()
        .take(MAX_CODE + 1)
        .read_to_string(&mut body)
        .map_err(|e| format!("The download from {site} broke off ({e})."))?;
    if body.len() as u64 > MAX_CODE {
        return Err(format!("{site} sent more than a build code."));
    }
    Ok(body.trim().to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_root(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("openexile-lab-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        dir
    }

    #[test]
    fn ids_cannot_leave_the_folder() {
        assert!(check_id("abc_12-x").is_ok());
        for bad in ["", "..", "a/b", "a\\b", "c:", "a.b", &"x".repeat(65)] {
            assert!(check_id(bad).is_err(), "{bad}");
        }
    }

    #[test]
    fn stores_builds_and_versions() {
        let root = temp_root("store");
        assert!(list(&root).is_empty());
        write_meta(&root, "b1", "{\"build\":1}").unwrap();
        write_xml(&root, "b1", "v1", "<PathOfBuilding2/>").unwrap();
        assert!(write_xml(&root, "b1", "v2", "<html/>").is_err());
        assert!(write_xml(&root, "b1", "../v2", "<PathOfBuilding2/>").is_err());
        assert_eq!(read_meta(&root, "b1").unwrap(), "{\"build\":1}");
        assert_eq!(read_xml(&root, "b1", "v1").unwrap(), "<PathOfBuilding2/>");
        fs::create_dir_all(root.join("not a build")).unwrap();
        assert_eq!(list(&root), vec!["{\"build\":1}".to_string()]);
        delete_xml(&root, "b1", "v1").unwrap();
        delete_xml(&root, "b1", "v1").unwrap();
        assert!(read_xml(&root, "b1", "v1").is_err());
        delete_build(&root, "b1").unwrap();
        assert!(list(&root).is_empty());
        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn keeps_the_file_from_before_a_new_format() {
        let root = temp_root("format");
        let old = r#"{"fileVersion":1,"build":{}}"#;
        let new = r#"{"fileVersion":2,"build":{}}"#;
        write_meta(&root, "b1", old).unwrap();
        write_meta(&root, "b1", new).unwrap();
        write_meta(&root, "b1", &new.replace("{}", "{\"x\":1}")).unwrap();
        assert_eq!(fs::read_to_string(root.join("b1").join("build.old-format.json")).unwrap(), old);
        write_meta(&root, "b2", new).unwrap();
        assert!(!root.join("b2").join("build.old-format.json").exists());
        assert_eq!(list(&root).len(), 2);
        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn reads_share_links() {
        assert_eq!(share_link("https://pobb.in/AbC-12_x").unwrap(), ("pobb.in", "https://pobb.in/pob/AbC-12_x".into()));
        assert_eq!(share_link(" https://www.pobb.in/abc?x=1 ").unwrap().1, "https://pobb.in/pob/abc");
        assert_eq!(share_link("https://maxroll.gg/poe2/pob/k2j3").unwrap().1, "https://maxroll.gg/poe2/api/pob/k2j3");
        assert_eq!(share_link("https://pob.codes/b/xyz/").unwrap().1, "https://api.pob.codes/xyz/raw");
        assert_eq!(share_link("https://poe2db.tw/pob/q1").unwrap().1, "https://poe2db.tw/pob/q1/raw");
        assert!(share_link("https://pobb.in/").unwrap_err().contains("no build"));
        assert!(share_link("https://mobalytics.gg/poe-2/builds/x").unwrap_err().contains("build code itself"));
        assert!(share_link("https://poe.ninja/poe2/pob/abc").is_err());
        assert!(share_link("pobb.in/abc").unwrap_err().contains("https"));
    }
}
