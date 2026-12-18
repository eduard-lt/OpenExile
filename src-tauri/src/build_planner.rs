//! Build tracker: the game's Build Planner files (`*.build`).
//!
//! Guide sites (Mobalytics, Maxroll) offer these files as "Download Build File". The player
//! downloads them; the app never fetches guide pages. The game reads them from
//! `Documents\My Games\Path of Exile 2\BuildPlanner`, the folder GGG's developer docs name
//! for third-party builds. The app reads `.build` files there when the player clicks
//! "Look in the game's folder", and writes one there only when the player clicks "Show in
//! the game". It touches nothing else in that folder or in the game.
//!
//! The parts without Tauri (`check_build`, `file_stem`, `check_guide_link`) are plain
//! functions so they can be tested away from Windows.

use std::fs;
use std::path::{Path, PathBuf};

use serde::Serialize;
use tauri::{AppHandle, Manager};

use crate::links;

/// Larger files are skipped or refused: real build files are a few hundred kB at most.
const MAX_BYTES: u64 = 2_000_000;
/// Most files listed from the folder.
const MAX_FILES: usize = 50;
/// Guide sites whose pages a build may link to. Mirrors GUIDE_HOSTS in src/build/tracker.ts.
const GUIDE_HOSTS: [&str; 3] = ["mobalytics.gg", "maxroll.gg", "poe.ninja"];

#[derive(Serialize)]
pub struct PlannerFile {
    name: String,
    text: String,
}

fn folder(handle: &AppHandle) -> Result<PathBuf, String> {
    let documents = handle
        .path()
        .document_dir()
        .map_err(|_| "Could not find your Documents folder.".to_string())?;
    Ok(documents.join("My Games").join("Path of Exile 2").join("BuildPlanner"))
}

/// Lists the `.build` files in the game's Build Planner folder, with their text.
#[tauri::command]
pub fn build_planner_files(handle: AppHandle) -> Result<Vec<PlannerFile>, String> {
    let dir = folder(&handle)?;
    if !dir.is_dir() {
        return Ok(Vec::new());
    }
    let entries = fs::read_dir(&dir).map_err(|e| format!("Could not open the Build Planner folder: {e}"))?;
    let mut paths: Vec<PathBuf> = entries
        .filter_map(|entry| entry.ok())
        .filter(|entry| entry.file_type().map(|t| t.is_file()).unwrap_or(false))
        .map(|entry| entry.path())
        .filter(|path| is_build_file(path))
        .collect();
    paths.sort();
    let mut files = Vec::new();
    for path in paths.into_iter().take(MAX_FILES) {
        let small = fs::metadata(&path).map(|m| m.len() <= MAX_BYTES).unwrap_or(false);
        if !small {
            continue;
        }
        let Ok(text) = fs::read_to_string(&path) else {
            continue;
        };
        let name = path.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
        files.push(PlannerFile { name, text });
    }
    Ok(files)
}

fn is_build_file(path: &Path) -> bool {
    path.extension().map(|e| e.eq_ignore_ascii_case("build")).unwrap_or(false)
}

/// Saves a build file into the game's Build Planner folder, so the in-game planner shows it.
/// Never replaces a different file: a name that is taken gets " (2)", " (3)" and so on.
/// Gives the file name used.
#[tauri::command]
pub fn build_planner_install(handle: AppHandle, text: String) -> Result<String, String> {
    let name = check_build(&text)?;
    let dir = folder(&handle)?;
    fs::create_dir_all(&dir).map_err(|e| format!("Could not make the Build Planner folder: {e}"))?;
    let stem = file_stem(&name);
    for n in 1..=50 {
        let file = if n == 1 { format!("{stem}.build") } else { format!("{stem} ({n}).build") };
        let path = dir.join(&file);
        if path.exists() {
            if fs::read_to_string(&path).map(|old| old == text).unwrap_or(false) {
                return Ok(file);
            }
            continue;
        }
        fs::write(&path, text.as_bytes()).map_err(|e| format!("Could not save {file}: {e}"))?;
        return Ok(file);
    }
    Err("There are too many build files with this name in the Build Planner folder.".into())
}

/// Opens a build's guide page in the default browser. Only guide sites pass.
#[tauri::command]
pub fn build_open_guide(url: String) -> Result<(), String> {
    links::open_in_browser(&check_guide_link(&url)?)
}

/// Checks that the text is a build file the game could read: a JSON object with a name.
/// Gives the build's name.
pub fn check_build(text: &str) -> Result<String, String> {
    if text.len() as u64 > MAX_BYTES {
        return Err("That build file is too large.".into());
    }
    let value: serde_json::Value =
        serde_json::from_str(text.trim_start_matches('\u{feff}')).map_err(|_| "That is not a build file.".to_string())?;
    let name = value
        .as_object()
        .and_then(|object| object.get("name"))
        .and_then(|name| name.as_str())
        .map(str::trim)
        .unwrap_or("");
    if name.is_empty() {
        return Err("That build file has no name.".into());
    }
    Ok(name.to_string())
}

/// A safe Windows file name (without extension) from a build's name.
pub fn file_stem(name: &str) -> String {
    let cleaned: String = name
        .chars()
        .map(|c| if c.is_alphanumeric() || " -_'().,".contains(c) { c } else { ' ' })
        .collect();
    let mut stem = cleaned.split_whitespace().collect::<Vec<_>>().join(" ");
    stem = stem.trim_matches(|c| c == '.' || c == ' ').chars().take(80).collect();
    stem = stem.trim_end_matches(['.', ' ']).to_string();
    if stem.is_empty() {
        return "build".into();
    }
    let reserved = ["CON", "PRN", "AUX", "NUL", "COM1", "COM2", "COM3", "COM4", "LPT1", "LPT2", "LPT3"];
    let upper = stem.to_ascii_uppercase();
    if reserved.iter().any(|r| upper == *r || upper.starts_with(&format!("{r}."))) {
        return format!("build {stem}");
    }
    stem
}

/// Checks a guide link. Mirrors `checkGuideLink` in src/build/tracker.ts.
pub fn check_guide_link(url: &str) -> Result<String, String> {
    let url = url.trim();
    let rest = url
        .strip_prefix("https://")
        .ok_or_else(|| "Guide links start with https://.".to_string())?;
    if url.len() > 2048 || url.chars().any(|c| c.is_whitespace() || c.is_control() || c == '"' || c == '\\') {
        return Err("That link cannot be opened.".into());
    }
    let host = rest.split(['/', '?', '#']).next().unwrap_or("").to_ascii_lowercase();
    if host.contains('@') {
        return Err("That link hides where it goes.".into());
    }
    let host = host.strip_prefix("www.").unwrap_or(&host);
    if !GUIDE_HOSTS.contains(&host) {
        return Err(format!("Only guide pages on {} can be opened.", GUIDE_HOSTS.join(", ")));
    }
    Ok(url.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn checks_build_files() {
        assert_eq!(check_build(r#"{"name":" Titan ","skills":[]}"#).unwrap(), "Titan");
        assert_eq!(check_build("\u{feff}{\"name\":\"x\"}").unwrap(), "x");
        assert!(check_build("[]").is_err());
        assert!(check_build(r#"{"name":""}"#).is_err());
        assert!(check_build("nope").is_err());
    }

    #[test]
    fn safe_file_names() {
        assert_eq!(file_stem("Titan Earthquake (Lv 1-90)"), "Titan Earthquake (Lv 1-90)");
        assert_eq!(file_stem("a/b\\c:d*e?f\"g<h>i|j"), "a b c d e f g h i j");
        assert_eq!(file_stem("../../x"), "x");
        assert_eq!(file_stem("..."), "build");
        assert_eq!(file_stem("con"), "build con");
        assert_eq!(file_stem("Ström's Bolt"), "Ström's Bolt");
        assert_eq!(file_stem(&"x".repeat(200)).len(), 80);
    }

    #[test]
    fn guide_links() {
        assert!(check_guide_link("https://mobalytics.gg/poe-2/builds/x").is_ok());
        assert!(check_guide_link("https://www.maxroll.gg/poe2/build-guides/x").is_ok());
        assert!(check_guide_link("https://poe.ninja/poe2/builds").is_ok());
        assert!(check_guide_link("http://maxroll.gg/x").is_err());
        assert!(check_guide_link("https://evil.example/x").is_err());
        assert!(check_guide_link("https://maxroll.gg@evil.example/x").is_err());
        assert!(check_guide_link("https://maxroll.gg.evil.example/x").is_err());
        assert!(check_guide_link("https://maxroll.gg/a b").is_err());
    }
}
