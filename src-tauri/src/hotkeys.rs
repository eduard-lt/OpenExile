//! Global hotkeys. They are claimed only while the game is the active window, so the
//! same keys keep working normally in every other program.

use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut};

use crate::settings::Hotkeys;
use crate::{game_active, App};

/// Each action does one fixed thing (see docs/RULES.md).
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Action {
    ToggleOverlay,
    CopyItem,
    OpenPresets,
    ToggleNotes,
    NextNote,
    TradeSearch,
    PriceCheckPinned,
    RuneshapePrices,
    FavoursHighlight,
    ShowKeys,
    Quit,
}

pub type Binding = (Action, Shortcut);

/// "Ctrl+KeyD" as people read it: "Ctrl+D". Also takes the library's own spelling,
/// such as "shift+control+KeyD".
pub fn label(keys: &str) -> String {
    let mut parts: Vec<&str> = keys
        .split('+')
        .map(|part| match part {
            "control" => "Ctrl",
            "alt" => "Alt",
            "shift" => "Shift",
            "super" => "Super",
            "Backquote" => "`",
            _ => part
                .strip_prefix("Key")
                .or_else(|| part.strip_prefix("Digit"))
                .unwrap_or(part),
        })
        .collect();
    // Modifiers in the order the editor writes them; the key stays last.
    parts.sort_by_key(|part| match *part {
        "Ctrl" => 0,
        "Alt" => 1,
        "Shift" => 2,
        "Super" => 3,
        _ => 4,
    });
    parts.join("+")
}

/// Turns the stored text into hotkeys, refusing combinations that cannot work.
pub fn parse(hotkeys: &Hotkeys) -> Result<Vec<Binding>, String> {
    let copy_command = Shortcut::new(Some(Modifiers::CONTROL), Code::KeyC);
    let mut bindings: Vec<Binding> = Vec::new();
    for (action, keys) in [
        (Action::ToggleOverlay, &hotkeys.toggle_overlay),
        (Action::CopyItem, &hotkeys.copy_item),
        (Action::OpenPresets, &hotkeys.open_presets),
        (Action::ToggleNotes, &hotkeys.toggle_notes),
        (Action::NextNote, &hotkeys.next_note),
        (Action::TradeSearch, &hotkeys.trade_search),
        (Action::PriceCheckPinned, &hotkeys.price_check_pinned),
        (Action::RuneshapePrices, &hotkeys.runeshape_prices),
        (Action::FavoursHighlight, &hotkeys.favours_highlight),
        (Action::ShowKeys, &hotkeys.show_keys),
        (Action::Quit, &hotkeys.quit),
    ] {
        if keys.is_empty() {
            continue;
        }
        let shortcut: Shortcut = keys
            .parse()
            .map_err(|_| format!("{} cannot be used as a hotkey.", label(keys)))?;
        if shortcut.id() == copy_command.id() {
            return Err("Ctrl+C is the game's copy command and cannot be a hotkey.".into());
        }
        if bindings
            .iter()
            .any(|(_, other)| other.id() == shortcut.id())
        {
            return Err(format!(
                "{} is already used by another action.",
                label(keys)
            ));
        }
        bindings.push((action, shortcut));
    }
    Ok(bindings)
}

/// Checks that no other program holds any of these. Call on the main thread, with our
/// own hotkeys released.
pub fn check_available(handle: &AppHandle, bindings: &[Binding]) -> Result<(), String> {
    let shortcuts = handle.global_shortcut();
    for (_, shortcut) in bindings {
        if shortcuts.register(*shortcut).is_err() {
            return Err(format!(
                "Another program already uses {}.",
                label(&shortcut.into_string())
            ));
        }
        shortcuts
            .unregister(*shortcut)
            .map_err(|error| error.to_string())?;
    }
    Ok(())
}

/// Gives every hotkey back to Windows. Call on the main thread.
pub fn release(handle: &AppHandle) {
    if let Err(error) = handle.global_shortcut().unregister_all() {
        eprintln!("could not release the hotkeys: {error}");
    }
    *handle.state::<App>().registered.lock().unwrap() = None;
}

/// Whether hotkeys need claiming or releasing.
pub fn out_of_date(handle: &AppHandle) -> bool {
    handle.state::<App>().registered.lock().unwrap().is_some() != game_active(handle)
}

/// Claims the hotkeys when the game (or the preset list over it) is active, releases them
/// when it is not.
/// Call on the main thread.
pub fn sync(handle: &AppHandle) {
    if !out_of_date(handle) {
        return;
    }
    if !game_active(handle) {
        release(handle);
        return;
    }
    let app = handle.state::<App>();
    let bindings = parse(&app.settings.lock().unwrap().hotkeys).unwrap_or_default();
    let mut claimed = Vec::new();
    let mut taken = Vec::new();
    for (action, shortcut) in bindings {
        match handle.global_shortcut().register(shortcut) {
            Ok(()) => claimed.push((action, shortcut)),
            Err(_) => taken.push(label(&shortcut.into_string())),
        }
    }
    *app.registered.lock().unwrap() = Some(claimed);
    *app.taken.lock().unwrap() = taken;
    // The main window shows which keys another program holds.
    if let Err(error) = handle.emit("status://changed", ()) {
        eprintln!("could not report the hotkey status: {error}");
    }
}

pub fn action_for(handle: &AppHandle, pressed: &Shortcut) -> Option<Action> {
    let registered = handle.state::<App>().registered.lock().unwrap().clone()?;
    registered
        .into_iter()
        .find(|(_, shortcut)| shortcut.id() == pressed.id())
        .map(|(action, _)| action)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn hotkeys(toggle: &str, copy: &str, quit: &str) -> Hotkeys {
        Hotkeys {
            toggle_overlay: toggle.into(),
            copy_item: copy.into(),
            open_presets: String::new(),
            toggle_notes: String::new(),
            next_note: String::new(),
            trade_search: String::new(),
            price_check_pinned: String::new(),
            runeshape_prices: String::new(),
            favours_highlight: String::new(),
            show_keys: String::new(),
            quit: quit.into(),
        }
    }

    #[test]
    fn defaults_are_valid() {
        // Next note, keep-open, Runeshape and Favours have no key by default: the check
        // key does those three.
        assert_eq!(parse(&Hotkeys::default()).unwrap().len(), 7);
    }

    #[test]
    fn empty_means_no_hotkey() {
        let bindings = parse(&hotkeys("", "Ctrl+Shift+KeyD", "")).unwrap();
        assert_eq!(bindings.len(), 1);
        assert_eq!(bindings[0].0, Action::CopyItem);
    }

    #[test]
    fn refuses_duplicates_ctrl_c_and_nonsense() {
        assert!(parse(&hotkeys("F6", "F6", "")).is_err());
        assert!(parse(&hotkeys("Ctrl+KeyC", "", "")).is_err());
        assert!(parse(&hotkeys("Ctrl+Shift", "", "")).is_err());
        let mut same = Hotkeys::default();
        same.open_presets = same.copy_item.clone();
        assert!(parse(&same).is_err());
    }

    #[test]
    fn preset_list_has_its_own_action() {
        let bindings = parse(&Hotkeys::default()).unwrap();
        let f8: Shortcut = "F8".parse().unwrap();
        let found = bindings
            .iter()
            .find(|(_, shortcut)| shortcut.id() == f8.id());
        assert_eq!(found.map(|(action, _)| *action), Some(Action::OpenPresets));
    }

    #[test]
    fn notes_keys_are_their_own_actions() {
        let mut keys = Hotkeys {
            next_note: "Shift+F9".into(),
            ..Default::default()
        };
        let bindings = parse(&keys).unwrap();
        let action = |text: &str| {
            let wanted: Shortcut = text.parse().unwrap();
            bindings
                .iter()
                .find(|(_, shortcut)| shortcut.id() == wanted.id())
                .map(|(action, _)| *action)
        };
        assert_eq!(action("F9"), Some(Action::ToggleNotes));
        assert_eq!(action("Shift+F9"), Some(Action::NextNote));
        keys.next_note = "F9".into();
        assert!(parse(&keys).is_err());
    }

    #[test]
    fn the_check_key_is_f2_and_keep_open_can_have_its_own() {
        let keys = Hotkeys {
            price_check_pinned: "Ctrl+Alt+KeyD".into(),
            ..Default::default()
        };
        let bindings = parse(&keys).unwrap();
        let action = |text: &str| {
            let wanted: Shortcut = text.parse().unwrap();
            bindings
                .iter()
                .find(|(_, shortcut)| shortcut.id() == wanted.id())
                .map(|(action, _)| *action)
        };
        assert_eq!(action("F2"), Some(Action::TradeSearch));
        assert_eq!(action("Ctrl+Alt+KeyD"), Some(Action::PriceCheckPinned));
    }

    #[test]
    fn labels_drop_the_technical_prefixes() {
        assert_eq!(label("Ctrl+KeyD"), "Ctrl+D");
        assert_eq!(label("Alt+Digit1"), "Alt+1");
        let library: Shortcut = "Ctrl+Shift+KeyD".parse().unwrap();
        assert_eq!(label(&library.into_string()), "Ctrl+Shift+D");
    }
}
