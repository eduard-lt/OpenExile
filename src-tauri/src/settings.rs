//! Settings, stored as one JSON file on the user's PC.

use std::collections::BTreeMap;
use std::fs;
use std::io::{self, ErrorKind};
use std::path::Path;

use serde::{Deserialize, Serialize};

/// Key combinations such as "Ctrl+Shift+F6". An empty string means "no hotkey".
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Hotkeys {
    pub toggle_overlay: String,
    pub copy_item: String,
    /// Opens the list of saved searches over the game.
    pub open_presets: String,
    pub quit: String,
}

impl Default for Hotkeys {
    fn default() -> Self {
        Self {
            toggle_overlay: "F6".into(),
            copy_item: "F7".into(),
            open_presets: "F8".into(),
            quit: "Ctrl+Shift+F6".into(),
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Choice {
    Want,
    Avoid,
}

/// A saved search from one of the regex builders.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Preset {
    pub name: String,
    /// Which builder made it, such as "waystones".
    pub item: String,
    /// Modifier id to choice, so the builder can show the preset again.
    pub choices: BTreeMap<String, Choice>,
    #[serde(default)]
    pub want_all: bool,
    /// Vendor builder: lowest accepted value per stat.
    #[serde(default)]
    pub minimums: BTreeMap<String, u32>,
    /// The finished search text, for use without the builder.
    pub search: String,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Settings {
    pub hotkeys: Hotkeys,
    /// Closing the main window leaves the app running in the tray.
    pub close_to_tray: bool,
    /// Start with only the tray icon.
    pub start_minimized: bool,
    pub presets: Vec<Preset>,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            hotkeys: Hotkeys::default(),
            close_to_tray: true,
            start_minimized: false,
            presets: Vec::new(),
        }
    }
}

/// Never fails: a missing or broken file gives the defaults, and a broken file is kept
/// under another name so nothing the user wrote is lost. The text is a warning to show.
pub fn load(path: &Path) -> (Settings, Option<String>) {
    let text = match fs::read_to_string(path) {
        Ok(text) => text,
        Err(error) if error.kind() == ErrorKind::NotFound => return (Settings::default(), None),
        Err(error) => {
            let warning = format!("Could not read your settings, using defaults: {error}");
            return (Settings::default(), Some(warning));
        }
    };
    match serde_json::from_str(&text) {
        Ok(settings) => (settings, None),
        Err(error) => {
            let backup = path.with_extension("json.bad");
            let kept = match fs::rename(path, &backup) {
                Ok(()) => format!("The old file was kept as {}.", backup.display()),
                Err(_) => "The old file could not be moved aside.".into(),
            };
            let warning =
                format!("Your settings file is damaged ({error}). Using defaults. {kept}");
            (Settings::default(), Some(warning))
        }
    }
}

/// Writes a temporary file first, so a crash cannot leave half a settings file.
pub fn save(path: &Path, settings: &Settings) -> io::Result<()> {
    if let Some(folder) = path.parent() {
        fs::create_dir_all(folder)?;
    }
    let temporary = path.with_extension("json.tmp");
    fs::write(&temporary, serde_json::to_string_pretty(settings)?)?;
    fs::rename(temporary, path)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn folder(name: &str) -> std::path::PathBuf {
        let folder = std::env::temp_dir().join(format!("openexile-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&folder);
        folder
    }

    #[test]
    fn missing_file_gives_defaults_without_warning() {
        let (settings, warning) = load(&folder("missing").join("settings.json"));
        assert_eq!(settings, Settings::default());
        assert!(warning.is_none());
    }

    #[test]
    fn saved_settings_load_again_and_can_be_overwritten() {
        let folder = folder("roundtrip");
        let path = folder.join("settings.json");
        let mut settings = Settings::default();
        settings.hotkeys.copy_item = "Ctrl+KeyD".into();
        save(&path, &settings).unwrap();
        settings.start_minimized = true;
        settings.presets.push(Preset {
            name: "No reflect".into(),
            item: "waystones".into(),
            choices: BTreeMap::from([("MapMonsterFireDamage".into(), Choice::Avoid)]),
            want_all: false,
            minimums: BTreeMap::new(),
            search: "\"!fir\"".into(),
        });
        save(&path, &settings).unwrap();
        assert_eq!(load(&path), (settings, None));
        fs::remove_dir_all(folder).unwrap();
    }

    #[test]
    fn missing_fields_take_defaults() {
        let settings: Settings = serde_json::from_str(r#"{"hotkeys":{"copyItem":""}}"#).unwrap();
        assert_eq!(settings.hotkeys.copy_item, "");
        assert_eq!(settings.hotkeys.toggle_overlay, "F6");
        assert_eq!(settings.hotkeys.open_presets, "F8");
        assert!(settings.close_to_tray);
    }

    #[test]
    fn older_presets_without_minimums_still_load() {
        let text = r#"{"presets":[{"name":"A","item":"waystones","choices":{"X":"avoid"},"search":"\"!x\""}]}"#;
        let settings: Settings = serde_json::from_str(text).unwrap();
        assert_eq!(settings.presets[0].choices["X"], Choice::Avoid);
        assert!(settings.presets[0].minimums.is_empty());
        assert!(!settings.presets[0].want_all);
    }

    #[test]
    fn damaged_file_is_kept_and_reported() {
        let folder = folder("damaged");
        let path = folder.join("settings.json");
        fs::create_dir_all(&folder).unwrap();
        fs::write(&path, "{ not json").unwrap();
        let (settings, warning) = load(&path);
        assert_eq!(settings, Settings::default());
        assert!(warning.is_some());
        assert_eq!(
            fs::read_to_string(folder.join("settings.json.bad")).unwrap(),
            "{ not json"
        );
        fs::remove_dir_all(folder).unwrap();
    }
}
