//! The notes overlay: one of the player's notes, shown over the game on a hotkey.
//!
//! Like the status overlay, it is read-only and click-through, and it never takes the
//! focus, so the game keeps every click and key. It shows only while the game is the
//! active window, and is hidden (no frame-rate cost) when turned off. The window is only
//! as big as the note, on the right side of the game below the minimap.

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, WebviewWindow};

use crate::settings::{self, Note, Settings};
use crate::{game, game_active, App};

/// What the app keeps about the notes overlay while running.
#[derive(Default)]
pub struct NotesState {
    /// Whether the player turned the notes on with the hotkey.
    wanted: AtomicBool,
    /// Size of the panel as its page last measured it, in unscaled (CSS) pixels.
    panel: Mutex<Option<(f64, f64)>>,
}

/// What the notes page shows. Mirrors `Shown` in src/NotesOverlay.vue.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Shown {
    name: String,
    text: String,
    /// Such as "2 of 3", or empty with only one note.
    position: String,
    /// Shown when there is no note to show.
    empty: bool,
}

/// Used until the page has measured itself.
const FIRST_SIZE: (f64, f64) = (340.0, 120.0);

fn window(handle: &AppHandle) -> WebviewWindow {
    handle
        .get_webview_window("notes")
        .expect("the notes window is declared in tauri.conf.json")
}

fn state(handle: &AppHandle) -> &NotesState {
    &handle.state::<App>().inner().notes
}

/// A note's name as the player sees it.
pub fn title(note: &Note) -> String {
    if note.name.trim().is_empty() {
        "Untitled note".into()
    } else {
        note.name.clone()
    }
}

/// Which note is the chosen one. A stale choice (notes deleted since) falls back to the
/// last note; `None` when there are no notes.
pub fn shown_index(settings: &Settings) -> Option<usize> {
    let last = settings.notes.len().checked_sub(1)?;
    Some(settings.shown_note.min(last))
}

/// The note to show, or an empty-state message when there are no notes.
pub fn shown(settings: &Settings) -> Shown {
    let count = settings.notes.len();
    let Some(index) = shown_index(settings) else {
        return Shown {
            name: "No notes yet".into(),
            text: "Write notes on the Notes page in the OpenExile main window.".into(),
            position: String::new(),
            empty: true,
        };
    };
    let note = &settings.notes[index];
    Shown {
        name: title(note),
        text: note.text.clone(),
        position: if count > 1 {
            format!("{} of {count}", index + 1)
        } else {
            String::new()
        },
        empty: false,
    }
}

/// The note after the shown one, back to the first after the last.
pub fn next_index(current: usize, count: usize) -> usize {
    if count == 0 {
        0
    } else {
        (current.min(count - 1) + 1) % count
    }
}

/// The panel's place in physical pixels: at the game's right edge, a fifth of the way
/// down (below the minimap), never taller than the rest of the game below that point.
/// `area` and the result are (x, y, width, height).
fn placed(area: (i32, i32, u32, u32), wanted: (u32, u32)) -> (i32, i32, u32, u32) {
    let (x, y, area_width, area_height) = area;
    let margin = (area_width / 100).min(24);
    let top = area_height / 5;
    let width = wanted.0.min(area_width.saturating_sub(margin));
    let height = wanted.1.min(area_height.saturating_sub(top + margin));
    let left = area_width.saturating_sub(width + margin);
    let offset = |length: u32| i32::try_from(length).unwrap_or(0);
    (x + offset(left), y + offset(top), width, height)
}

fn place(window: &WebviewWindow, area: &game::Area, panel: (f64, f64)) -> tauri::Result<()> {
    // Move onto the game's monitor first: its scaling decides the size in pixels.
    window.set_position(PhysicalPosition::new(area.x, area.y))?;
    let scale = window.scale_factor()?;
    let pixels = |length: f64| (length * scale).ceil() as u32;
    let (x, y, width, height) = placed(
        (area.x, area.y, area.width, area.height),
        (pixels(panel.0), pixels(panel.1)),
    );
    let (position, size) = (
        PhysicalPosition::new(x, y),
        PhysicalSize::new(width, height),
    );
    window.set_size(size)?;
    window.set_position(position)?;
    // Moving to a monitor with other scaling can resize the window, so apply both again.
    window.set_size(size)?;
    window.set_position(position)
}

/// Lets every click pass through to the game.
pub fn make_click_through(handle: &AppHandle) -> tauri::Result<()> {
    window(handle).set_ignore_cursor_events(true)
}

/// Whether the player has the notes turned on.
pub fn is_wanted(handle: &AppHandle) -> bool {
    state(handle).wanted.load(Ordering::SeqCst)
}

/// Whether the notes belong on screen: turned on, and the game is active.
pub fn should_be_visible(handle: &AppHandle) -> bool {
    state(handle).wanted.load(Ordering::SeqCst) && game_active(handle)
}

pub fn is_visible(handle: &AppHandle) -> bool {
    window(handle).is_visible().unwrap_or(false)
}

/// Shows the notes over the game, or hides them. Call on the main thread.
pub fn update(handle: &AppHandle) {
    let window = window(handle);
    let area = should_be_visible(handle).then(game::area).flatten();
    let panel = state(handle).panel.lock().unwrap().unwrap_or(FIRST_SIZE);
    let result = match area {
        Some(area) => place(&window, &area, panel)
            .and_then(|()| window.show())
            // Puts the notes back above a game that also asks to be on top.
            .and_then(|()| window.set_always_on_top(true)),
        None => window.hide(),
    };
    if let Err(error) = result {
        eprintln!("could not update the notes: {error}");
    }
}

/// Sends the page the note to show, for example after it was edited.
pub fn refresh(handle: &AppHandle) {
    let shown = shown(&handle.state::<App>().settings.lock().unwrap());
    if let Err(error) = handle.emit_to("notes", "notes://shown", shown) {
        eprintln!("could not send the note: {error}");
    }
}

/// The notes hotkey: turns the notes on or off. Only while the game is active.
pub fn toggle(handle: &AppHandle) {
    if !game_active(handle) {
        return;
    }
    let was = state(handle).wanted.fetch_xor(true, Ordering::SeqCst);
    if !was {
        refresh(handle);
    }
    update(handle);
}

/// The next-note hotkey: while the notes are on, shows the next note and remembers it.
pub fn next(handle: &AppHandle) {
    if !state(handle).wanted.load(Ordering::SeqCst) || !game_active(handle) {
        return;
    }
    let index = {
        let settings = &handle.state::<App>().settings;
        let settings = settings.lock().unwrap();
        if settings.notes.len() < 2 {
            return;
        }
        next_index(settings.shown_note, settings.notes.len())
    };
    choose(handle, index);
}

/// A note picked in the quick menu: shows it, or hides the notes if it was on screen.
/// Call on the main thread.
pub fn pick(handle: &AppHandle, index: usize) {
    let shown = {
        let settings = &handle.state::<App>().settings;
        let settings = settings.lock().unwrap();
        if index >= settings.notes.len() {
            return;
        }
        shown_index(&settings)
    };
    let hide = is_wanted(handle) && shown == Some(index);
    state(handle).wanted.store(!hide, Ordering::SeqCst);
    if !hide {
        choose(handle, index);
    }
    update(handle);
}

/// Makes a note the shown one and remembers it.
fn choose(handle: &AppHandle, index: usize) {
    let app = handle.state::<App>();
    let saved = {
        let mut settings = app.settings.lock().unwrap();
        settings.shown_note = index;
        settings::save(&app.settings_path, &settings)
    };
    if let Err(error) = saved {
        eprintln!("could not save the shown note: {error}");
    }
    refresh(handle);
    // The main window shows which note is shown in game.
    if let Err(error) = handle.emit("status://changed", ()) {
        eprintln!("could not report the shown note: {error}");
    }
}

#[tauri::command]
pub fn current_note(handle: AppHandle) -> Shown {
    shown(&handle.state::<App>().settings.lock().unwrap())
}

/// The page reports how big the note is, so the window fits it.
#[tauri::command]
pub fn notes_size(handle: AppHandle, width: f64, height: f64) {
    *state(&handle).panel.lock().unwrap() = Some((width, height));
    if is_visible(&handle) {
        update(&handle);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::settings::Note;

    fn note(name: &str, text: &str) -> Note {
        Note {
            name: name.into(),
            text: text.into(),
        }
    }

    #[test]
    fn placed_at_the_right_below_the_minimap() {
        // 1920 wide: margin 19; a fifth of 1080 is 216.
        assert_eq!(
            placed((100, 50, 1920, 1080), (340, 200)),
            (100 + 1920 - 340 - 19, 50 + 216, 340, 200)
        );
    }

    #[test]
    fn never_bigger_than_the_game() {
        // 300 wide: margin 3. 1000 high: top 200, so at most 797 high.
        assert_eq!(placed((0, 0, 300, 1000), (500, 2000)), (0, 200, 297, 797));
    }

    #[test]
    fn next_goes_round() {
        assert_eq!(next_index(0, 3), 1);
        assert_eq!(next_index(2, 3), 0);
        // A stale index after notes were deleted.
        assert_eq!(next_index(7, 3), 0);
        assert_eq!(next_index(0, 0), 0);
    }

    #[test]
    fn shows_the_chosen_note() {
        let settings = Settings {
            notes: vec![note("Act 1", "route"), note("Craft", "recipe")],
            shown_note: 1,
            ..Default::default()
        };
        let shown = shown(&settings);
        assert_eq!(shown.name, "Craft");
        assert_eq!(shown.text, "recipe");
        assert_eq!(shown.position, "2 of 2");
        assert!(!shown.empty);
    }

    #[test]
    fn a_stale_choice_shows_the_last_note() {
        let settings = Settings {
            notes: vec![note("Only", "text")],
            shown_note: 5,
            ..Default::default()
        };
        let shown = shown(&settings);
        assert_eq!(shown.name, "Only");
        assert_eq!(shown.position, "");
    }

    #[test]
    fn no_notes_says_where_to_write_them() {
        let shown = shown(&Settings::default());
        assert!(shown.empty);
        assert!(shown.text.contains("Notes page"));
    }

    #[test]
    fn a_note_without_a_name_gets_one() {
        let settings = Settings {
            notes: vec![note("  ", "text")],
            ..Default::default()
        };
        assert_eq!(shown(&settings).name, "Untitled note");
    }
}
