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
    /// Shows or hides the chosen note over the game.
    pub toggle_notes: String,
    /// Switches the shown note to the next one. Not set by default.
    pub next_note: String,
    /// The check key: prices the hovered item (the result closes when the mouse moves
    /// away); pressed again on the same item, opens the price check you can click; with
    /// no item hovered, reads the open Runeshape or Ritual Favours menu (2026-12-17).
    pub trade_search: String,
    /// Opens the price check you can click straight away. Not set by default since the
    /// check key does it on a second press (2026-12-17).
    pub price_check_pinned: String,
    /// With the Runeshape Combinations menu open: one screenshot, the reward lines read
    /// and priced in the overlay (owner, 2026-12-16). Not set by default: the check key
    /// does it with no item hovered.
    pub runeshape_prices: String,
    /// With the Ritual Favours window open: one screenshot, the items on its grid named
    /// by their picture and the valuable ones framed (owner, 2026-12-16). Not set by
    /// default: the check key does it with no item hovered.
    pub favours_highlight: String,
    pub quit: String,
    /// Shows every hotkey in the overlay; the overlay otherwise lists only the check key
    /// (owner, 2026-12-17: "only show the most important ... press ` for the big list").
    pub show_keys: String,
}

impl Default for Hotkeys {
    fn default() -> Self {
        Self {
            toggle_overlay: "F6".into(),
            copy_item: "F7".into(),
            open_presets: "F8".into(),
            toggle_notes: "F9".into(),
            next_note: String::new(),
            // F2: away from WASD, so it never moves the character or closes a menu, and
            // in reach of the left hand (owner, 2026-12-17; was Ctrl+D).
            trade_search: "F2".into(),
            // One check key does these too (2026-12-17); each can still get its own key.
            price_check_pinned: String::new(),
            runeshape_prices: String::new(),
            favours_highlight: String::new(),
            quit: "Ctrl+Shift+F6".into(),
            show_keys: "Backquote".into(),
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

/// A link the player uses often, such as a build guide or a trade search.
/// Every field has a default, so a file missing one still loads.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Favorite {
    pub name: String,
    /// Only http and https links are opened (see `links::check_url`).
    pub url: String,
}

/// Plain text the player can show over the game, such as a leveling route.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Note {
    pub name: String,
    pub text: String,
}

/// A key the player holds to turn wheel notches into game actions.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum HeldKey {
    Ctrl,
    Shift,
    Alt,
}

/// Stash tab scroll and scroll click. Both are off by default (see docs/PLAN.md).
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Scroll {
    /// While `stash_tabs_key` is held, each wheel notch presses Left or Right once.
    pub stash_tabs: bool,
    pub stash_tabs_key: HeldKey,
    /// While `scroll_click_key` is held, each wheel notch clicks once where the mouse is.
    pub scroll_click: bool,
    pub scroll_click_key: HeldKey,
}

impl Default for Scroll {
    fn default() -> Self {
        Self {
            stash_tabs: false,
            stash_tabs_key: HeldKey::Ctrl,
            scroll_click: false,
            // Ctrl+click moves an item between the stash and the inventory.
            scroll_click_key: HeldKey::Ctrl,
        }
    }
}

/// The item trade search (see docs/PLAN.md).
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Trade {
    /// The league to search in, as the trade site names it. Empty means the current
    /// league (with the API on, asked from the trade site once per run).
    pub league: String,
    /// Send the search to the trade site's API (owner, 2026-12-15). When off, the search
    /// goes inside the link and the app sends nothing.
    pub use_api: bool,
    /// With the API on, also open the results on the trade site after the price check in
    /// the overlay (owner, 2026-12-16: the overlay comes first).
    pub open_browser: bool,
    /// Pop up the market price when a trade whisper arrives, read from the game's log
    /// (owner, 2026-12-16; see docs/RULES.md). Off means the log is never opened.
    pub whisper_helper: bool,
    /// Where the game's Client.txt is. Empty means next to the running game.
    pub log_path: String,
    /// Which listings price checks search first: "securable" (instant buyout),
    /// "available" (instant buyout or seller online), "online" or "any". The clickable
    /// price check can change it for one item.
    pub listing: String,
    /// The currency the "List at" line suggests: "auto" (Divine Orbs once worth one),
    /// "exalted" or "divine".
    pub list_in: String,
    /// The player's account name as the trade site shows it ("Name#1234"), for the My
    /// listings page. Sent only in that page's search, on the player's click.
    pub account: String,
}

impl Default for Trade {
    fn default() -> Self {
        Self {
            league: String::new(),
            use_api: true,
            open_browser: false,
            whisper_helper: true,
            log_path: String::new(),
            listing: "online".into(),
            list_in: "auto".into(),
            account: String::new(),
        }
    }
}

/// An item starred on the Economy page.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Starred {
    /// "currency" or "unique".
    pub kind: String,
    /// poe2scout's category id, such as "currency" or "accessory".
    pub category: String,
    /// poe2scout's item id.
    pub id: u32,
    /// Shown while the price is loading, and if poe2scout drops the item.
    pub name: String,
}

/// The Economy page's choices.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Economy {
    pub starred: Vec<Starred>,
    /// "auto" (divines once worth one), "base" or "divine".
    pub unit: String,
}

/// The Ritual helpers' choices.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Ritual {
    /// Favours worth this many Divine Orbs or more get a frame on the grid and a mark on
    /// the Ritual page.
    pub highlight_above: f64,
    /// Items the player always wants framed, whatever their price (owner, 2026-12-17), by
    /// name as poe2scout shows it ("Omen of Whittling", "Bramblejack").
    pub watched: Vec<String>,
}

impl Default for Ritual {
    fn default() -> Self {
        Self {
            highlight_above: 1.0,
            watched: Vec::new(),
        }
    }
}

/// The skill tree planner's choices.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Planner {
    /// Download new Path of Building releases by itself when the Skill tree page opens.
    pub auto_update: bool,
}

impl Default for Planner {
    fn default() -> Self {
        Self { auto_update: true }
    }
}

/// The local AI connection (Build lab step 4): an MCP server on this PC only.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Ai {
    /// Let AI apps on this PC (Claude Desktop, Claude Code, ...) use the Build lab tools.
    pub mcp: bool,
    /// Port on 127.0.0.1.
    pub port: u16,
    /// Secret the AI app must send; made by the app when the connection is turned on.
    pub token: String,
}

impl Default for Ai {
    fn default() -> Self {
        Self { mcp: false, port: 39217, token: String::new() }
    }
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
    pub favorites: Vec<Favorite>,
    pub notes: Vec<Note>,
    /// Which note the notes hotkey shows (an index into `notes`).
    pub shown_note: usize,
    pub scroll: Scroll,
    pub trade: Trade,
    pub economy: Economy,
    pub ritual: Ritual,
    pub planner: Planner,
    pub ai: Ai,
    /// Which change of default keys this file has seen. Missing in files from before
    /// 2026-12-16 (0); see `migrate`.
    #[serde(default)]
    pub keys_version: u32,
}

/// The current `keys_version`: 2 moved the price check from F10 to Ctrl+D; 3 added the
/// Runeshape prices key; 4 the Favours highlight key; 5 merged the keep-open, Runeshape
/// and Favours keys into the check key, so their old defaults are cleared.
pub const KEYS_VERSION: u32 = 5;

/// Moves keys left at an old default to the new one (owner, 2026-12-16: "Ctrl+D, like
/// Exiled Exchange", saved keys switch too). A key the player chose stays.
pub fn migrate(settings: &mut Settings) {
    if settings.keys_version < 2 && settings.hotkeys.trade_search == "F10" {
        settings.hotkeys.trade_search = Hotkeys::default().trade_search;
    }
    // A file from before the Runeshape key got its default; if the player already uses
    // that key for something else, the new action starts without a key rather than
    // making every hotkey fall back to the defaults.
    if settings.keys_version < 3 {
        let keys = &mut settings.hotkeys;
        let new = keys.runeshape_prices.to_lowercase();
        let taken = [
            &keys.toggle_overlay,
            &keys.copy_item,
            &keys.open_presets,
            &keys.toggle_notes,
            &keys.next_note,
            &keys.trade_search,
            &keys.price_check_pinned,
            &keys.favours_highlight,
            &keys.quit,
        ]
        .iter()
        .any(|other| other.to_lowercase() == new);
        if taken {
            keys.runeshape_prices.clear();
        }
    }
    // The same for the Favours key (4).
    if settings.keys_version < 4 {
        let keys = &mut settings.hotkeys;
        let new = keys.favours_highlight.to_lowercase();
        let taken = [
            &keys.toggle_overlay,
            &keys.copy_item,
            &keys.open_presets,
            &keys.toggle_notes,
            &keys.next_note,
            &keys.trade_search,
            &keys.price_check_pinned,
            &keys.runeshape_prices,
            &keys.quit,
        ]
        .iter()
        .any(|other| !other.is_empty() && other.to_lowercase() == new);
        if taken {
            keys.favours_highlight.clear();
        }
    }
    // The check key now does these (5). Keys still at their old defaults are freed; a
    // key the player chose stays and keeps working on its own. The check key moves from
    // Ctrl+D to F2 (Ctrl+D is "move right" with WASD); a Runeshape, Favours or keep-open
    // key on F2 gives it up, since the check key does that too. If F2 is used by another
    // action, the check key stays on Ctrl+D.
    if settings.keys_version < 5 {
        let keys = &mut settings.hotkeys;
        if keys.trade_search == "Ctrl+KeyD" {
            let f2 = |key: &String| key.eq_ignore_ascii_case("F2");
            let other = [
                &keys.toggle_overlay,
                &keys.copy_item,
                &keys.open_presets,
                &keys.toggle_notes,
                &keys.next_note,
                &keys.quit,
            ]
            .into_iter()
            .any(f2);
            if !other {
                for merged in [
                    &mut keys.price_check_pinned,
                    &mut keys.runeshape_prices,
                    &mut keys.favours_highlight,
                ] {
                    if f2(merged) {
                        merged.clear();
                    }
                }
                keys.trade_search = "F2".into();
            }
        }
        for (key, old) in [
            (&mut keys.price_check_pinned, "Ctrl+Alt+KeyD"),
            (&mut keys.runeshape_prices, "Ctrl+Alt+KeyR"),
            (&mut keys.favours_highlight, "Ctrl+Alt+KeyF"),
        ] {
            if key.eq_ignore_ascii_case(old) {
                key.clear();
            }
        }
    }
    settings.keys_version = settings.keys_version.max(KEYS_VERSION);
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            hotkeys: Hotkeys::default(),
            close_to_tray: true,
            start_minimized: false,
            presets: Vec::new(),
            favorites: Vec::new(),
            notes: Vec::new(),
            shown_note: 0,
            scroll: Scroll::default(),
            trade: Trade::default(),
            economy: Economy::default(),
            ritual: Ritual::default(),
            planner: Planner::default(),
            ai: Ai::default(),
            keys_version: KEYS_VERSION,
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
        Ok(mut settings) => {
            migrate(&mut settings);
            (settings, None)
        }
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
        settings.favorites.push(Favorite {
            name: "Build guide".into(),
            url: "https://poe.ninja/poe2/builds".into(),
        });
        settings.notes.push(Note {
            name: "Act 1".into(),
            text: "Clearfell: take the waypoint
Then the Grelwood"
                .into(),
        });
        settings.notes.push(Note {
            name: "Crafting".into(),
            text: String::new(),
        });
        settings.shown_note = 1;
        settings.scroll = Scroll {
            stash_tabs: true,
            stash_tabs_key: HeldKey::Alt,
            scroll_click: true,
            scroll_click_key: HeldKey::Ctrl,
        };
        settings.trade = Trade {
            league: "HC Conquerors of Wraeclast".into(),
            use_api: false,
            open_browser: true,
            whisper_helper: false,
            log_path: r"D:\Games\Path of Exile 2\logs\Client.txt".into(),
            listing: "securable".into(),
            list_in: "divine".into(),
            account: "Exile#1234".into(),
        };
        settings.economy = Economy {
            starred: vec![Starred {
                kind: "unique".into(),
                category: "accessory".into(),
                id: 17,
                name: "Headhunter".into(),
            }],
            unit: "divine".into(),
        };
        save(&path, &settings).unwrap();
        assert_eq!(load(&path), (settings, None));
        fs::remove_dir_all(folder).unwrap();
    }

    #[test]
    fn the_old_f10_default_moves_to_ctrl_d_once() {
        let old = r#"{"hotkeys":{"tradeSearch":"F10","toggleOverlay":"F6"}}"#;
        let mut settings: Settings = serde_json::from_str(old).unwrap();
        assert_eq!(settings.keys_version, 0);
        migrate(&mut settings);
        assert_eq!(settings.hotkeys.trade_search, "F2");
        assert_eq!(settings.hotkeys.price_check_pinned, "");
        assert_eq!(settings.keys_version, KEYS_VERSION);
        // Chosen again after the move: it stays.
        settings.hotkeys.trade_search = "F10".into();
        migrate(&mut settings);
        assert_eq!(settings.hotkeys.trade_search, "F10");
        // A key the player picked before is kept.
        let picked = r#"{"hotkeys":{"tradeSearch":"Alt+KeyP"}}"#;
        let mut settings: Settings = serde_json::from_str(picked).unwrap();
        migrate(&mut settings);
        assert_eq!(settings.hotkeys.trade_search, "Alt+KeyP");
    }

    #[test]
    fn the_merged_keys_lose_their_old_defaults_once() {
        // A file saved with the version 4 defaults.
        let old = r#"{"keysVersion":4,"hotkeys":{"tradeSearch":"Ctrl+KeyD","priceCheckPinned":"Ctrl+Alt+KeyD","runeshapePrices":"Ctrl+Alt+KeyR","favoursHighlight":"Ctrl+Alt+KeyF"}}"#;
        let mut settings: Settings = serde_json::from_str(old).unwrap();
        migrate(&mut settings);
        assert_eq!(settings.hotkeys.trade_search, "F2");
        assert_eq!(settings.hotkeys.price_check_pinned, "");
        assert_eq!(settings.hotkeys.runeshape_prices, "");
        assert_eq!(settings.hotkeys.favours_highlight, "");
        assert_eq!(settings.keys_version, KEYS_VERSION);
        // Runeshape on F2 (Eduard's own pick): the check key takes F2 and does Runeshape.
        let picked = r#"{"keysVersion":4,"hotkeys":{"tradeSearch":"Ctrl+KeyD","runeshapePrices":"F2"}}"#;
        let mut settings: Settings = serde_json::from_str(picked).unwrap();
        migrate(&mut settings);
        assert_eq!(settings.hotkeys.trade_search, "F2");
        assert_eq!(settings.hotkeys.runeshape_prices, "");
        // F2 on another action: the check key stays on Ctrl+D.
        let taken = r#"{"keysVersion":4,"hotkeys":{"tradeSearch":"Ctrl+KeyD","copyItem":"F2"}}"#;
        let mut kept: Settings = serde_json::from_str(taken).unwrap();
        migrate(&mut kept);
        assert_eq!(kept.hotkeys.trade_search, "Ctrl+KeyD");
        assert_eq!(kept.hotkeys.copy_item, "F2");
        // A key the player chose stays.
        let own = r#"{"keysVersion":4,"hotkeys":{"tradeSearch":"Alt+KeyQ","runeshapePrices":"F3"}}"#;
        let mut own: Settings = serde_json::from_str(own).unwrap();
        migrate(&mut own);
        assert_eq!(own.hotkeys.trade_search, "Alt+KeyQ");
        assert_eq!(own.hotkeys.runeshape_prices, "F3");
        // Set again after the move: not touched.
        settings.hotkeys.favours_highlight = "Ctrl+Alt+KeyF".into();
        migrate(&mut settings);
        assert_eq!(settings.hotkeys.favours_highlight, "Ctrl+Alt+KeyF");
        assert_eq!(settings.ritual.highlight_above, 1.0);
    }

    #[test]
    fn missing_fields_take_defaults() {
        let settings: Settings = serde_json::from_str(r#"{"hotkeys":{"copyItem":""}}"#).unwrap();
        assert_eq!(settings.hotkeys.copy_item, "");
        assert_eq!(settings.hotkeys.toggle_overlay, "F6");
        assert_eq!(settings.hotkeys.open_presets, "F8");
        assert_eq!(settings.hotkeys.toggle_notes, "F9");
        assert_eq!(settings.hotkeys.next_note, "");
        assert!(settings.close_to_tray);
    }

    #[test]
    fn files_from_before_favorites_and_notes_still_load() {
        // A settings file as the regex step wrote it.
        let text = r#"{"hotkeys":{"toggleOverlay":"F6","copyItem":"F7","openPresets":"F8","quit":"Ctrl+Shift+F6"},"closeToTray":true,"startMinimized":false,"presets":[]}"#;
        let settings: Settings = serde_json::from_str(text).unwrap();
        assert!(settings.favorites.is_empty());
        assert!(settings.notes.is_empty());
        assert_eq!(settings.shown_note, 0);
        assert_eq!(settings.hotkeys.toggle_notes, "F9");
    }

    #[test]
    fn files_from_before_the_scroll_features_load_with_both_off() {
        let text = r#"{"hotkeys":{"toggleNotes":"F9"},"notes":[],"shownNote":0}"#;
        let settings: Settings = serde_json::from_str(text).unwrap();
        assert_eq!(settings.scroll, Scroll::default());
        assert!(!settings.scroll.stash_tabs);
        assert!(!settings.scroll.scroll_click);
        assert_eq!(settings.scroll.stash_tabs_key, HeldKey::Ctrl);
    }

    #[test]
    fn files_from_before_the_trade_search_use_the_api_in_the_current_league() {
        let text = r#"{"hotkeys":{"toggleNotes":"F9"},"scroll":{"stashTabs":true}}"#;
        let settings: Settings = serde_json::from_str(text).unwrap();
        assert_eq!(settings.trade, Trade::default());
        assert_eq!(settings.trade.league, "");
        assert!(settings.trade.use_api);
        assert!(!settings.trade.open_browser);
        assert!(settings.trade.whisper_helper);
        assert_eq!(settings.trade.log_path, "");
        assert!(settings.economy.starred.is_empty());
        assert_eq!(settings.economy.unit, "");
        assert_eq!(settings.hotkeys.trade_search, "F2");
        assert_eq!(settings.hotkeys.price_check_pinned, "");
    }

    #[test]
    fn scroll_settings_are_stored_with_readable_key_names() {
        let text = serde_json::to_string(&Scroll::default()).unwrap();
        assert_eq!(
            text,
            r#"{"stashTabs":false,"stashTabsKey":"Ctrl","scrollClick":false,"scrollClickKey":"Ctrl"}"#
        );
    }

    #[test]
    fn a_favorite_or_note_with_a_missing_field_still_loads() {
        let text = r#"{"favorites":[{"name":"Wiki"}],"notes":[{"text":"route"}]}"#;
        let settings: Settings = serde_json::from_str(text).unwrap();
        assert_eq!(settings.favorites[0].url, "");
        assert_eq!(settings.notes[0].name, "");
        assert_eq!(settings.notes[0].text, "route");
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
