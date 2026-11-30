//! The preset list: the user's saved searches and favorite links, shown over the game on
//! a hotkey.
//!
//! It is its own window, not a mode of the status overlay. The overlay never takes clicks
//! or the focus, so the game keeps both. The list needs both while it is open (a click to
//! pick a search, Esc to close), so it is a normal window that gives the focus back to
//! the game when it closes. Closed, it is hidden and costs no frame rate.
//!
//! Picking a search only puts its text on the clipboard. The user pastes it with Ctrl+V:
//! the app never types into the game (docs/RULES.md, one action per key press).
//! Picking a favorite opens it in the browser (see links.rs).

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, WebviewWindow};
use windows::Win32::Foundation::HWND;

use crate::settings::{Favorite, Preset, Settings};
use crate::{clipboard, game, App};

/// What the app keeps about the list while running.
#[derive(Default)]
pub struct ListState {
    open: AtomicBool,
    /// Whether the open list has been the active window. Only then does losing the focus
    /// close it; if Windows refused to activate it, it stays up until the hotkey.
    had_focus: AtomicBool,
    /// Size of the list as its page last measured it, in unscaled (CSS) pixels.
    panel: Mutex<Option<(f64, f64)>>,
}

/// What the list shows. Mirrors `ListContent` in src/PresetList.vue.
#[derive(Clone, Serialize)]
pub struct ListContent {
    presets: Vec<Preset>,
    favorites: Vec<Favorite>,
}

fn content(settings: &Settings) -> ListContent {
    ListContent {
        presets: settings.presets.clone(),
        favorites: settings.favorites.clone(),
    }
}

/// Used until the page has measured itself.
const FIRST_SIZE: (f64, f64) = (380.0, 240.0);

fn window(handle: &AppHandle) -> WebviewWindow {
    handle
        .get_webview_window("presets")
        .expect("the presets window is declared in tauri.conf.json")
}

fn state(handle: &AppHandle) -> &ListState {
    &handle.state::<App>().inner().preset_list
}

fn hwnd(handle: &AppHandle) -> Option<HWND> {
    window(handle).hwnd().ok().map(|hwnd| HWND(hwnd.0))
}

/// Whether the list is open and is the active window.
pub fn has_focus(handle: &AppHandle) -> bool {
    state(handle).open.load(Ordering::SeqCst) && hwnd(handle).is_some_and(game::is_active)
}

/// The list's place in physical pixels: centred over the game, at most the game's width
/// and four fifths of its height (the page scrolls if it needs more).
/// `area` and the result are (x, y, width, height).
fn centred(area: (i32, i32, u32, u32), wanted: (u32, u32)) -> (i32, i32, u32, u32) {
    let (x, y, area_width, area_height) = area;
    let width = wanted.0.min(area_width);
    let height = wanted.1.min(area_height / 5 * 4);
    let offset = |free: u32| i32::try_from(free / 2).unwrap_or(0);
    (
        x + offset(area_width - width),
        y + offset(area_height - height),
        width,
        height,
    )
}

fn place(window: &WebviewWindow, area: &game::Area, panel: (f64, f64)) -> tauri::Result<()> {
    // Move onto the game's monitor first: its scaling decides the size in pixels.
    window.set_position(PhysicalPosition::new(area.x, area.y))?;
    let scale = window.scale_factor()?;
    let pixels = |length: f64| (length * scale).ceil() as u32;
    let (x, y, width, height) = centred(
        (area.x, area.y, area.width, area.height),
        (pixels(panel.0), pixels(panel.1)),
    );
    let (position, size) = (PhysicalPosition::new(x, y), PhysicalSize::new(width, height));
    window.set_size(size)?;
    window.set_position(position)?;
    // Moving to a monitor with other scaling can resize the window, so apply both again.
    window.set_size(size)?;
    window.set_position(position)
}

/// Opens the list over the game. Call on the main thread.
fn open(handle: &AppHandle) {
    let Some(area) = game::area() else {
        return;
    };
    let app = handle.state::<App>();
    let shown = content(&app.settings.lock().unwrap());
    // Sent first, so the page shows the current list by the time the window is up.
    if let Err(error) = handle.emit_to("presets", "presets://opened", shown) {
        eprintln!("could not send the presets: {error}");
    }
    let list = state(handle);
    list.had_focus.store(false, Ordering::SeqCst);
    list.open.store(true, Ordering::SeqCst);
    let window = window(handle);
    let panel = list.panel.lock().unwrap().unwrap_or(FIRST_SIZE);
    let result = place(&window, &area, panel)
        .and_then(|()| window.show())
        .and_then(|()| window.set_always_on_top(true));
    if let Err(error) = result {
        eprintln!("could not open the preset list: {error}");
    }
    // Windows lets the app that just received the hotkey take the focus.
    if !hwnd(handle).is_some_and(game::activate) {
        eprintln!("Windows did not let the preset list take the focus");
    }
}

/// Hides the list. With `give_back`, the game becomes the active window again first, so
/// Windows does not pick another window (such as OpenExile's main window) instead.
pub fn close(handle: &AppHandle, give_back: bool) {
    if !state(handle).open.swap(false, Ordering::SeqCst) {
        return;
    }
    if give_back && !game::focus() {
        eprintln!("could not give the focus back to the game");
    }
    if let Err(error) = window(handle).hide() {
        eprintln!("could not hide the preset list: {error}");
    }
}

/// The hotkey: opens the list while the game is active, closes it while it is open.
pub fn toggle(handle: &AppHandle) {
    if state(handle).open.load(Ordering::SeqCst) {
        close(handle, true);
    } else if game::is_foreground() {
        open(handle);
    }
}

/// Called five times a second from the overlay's loop, off the main thread. True when
/// the user has moved to another window, so the list should close.
pub fn lost_focus(handle: &AppHandle) -> bool {
    let list = state(handle);
    if !list.open.load(Ordering::SeqCst) {
        return false;
    }
    if has_focus(handle) {
        list.had_focus.store(true, Ordering::SeqCst);
        return false;
    }
    list.had_focus.load(Ordering::SeqCst)
}

#[tauri::command]
pub fn saved_presets(handle: AppHandle) -> ListContent {
    content(&handle.state::<App>().settings.lock().unwrap())
}

/// The user clicked a preset: its search goes on the clipboard and the list closes.
#[tauri::command]
pub fn use_preset(handle: AppHandle, search: String) -> Result<(), String> {
    if !clipboard::set_text(&search) {
        return Err("The clipboard is busy. Click the search again.".into());
    }
    close(&handle, true);
    Ok(())
}

/// Esc in the list.
#[tauri::command]
pub fn close_presets(handle: AppHandle) {
    close(&handle, true);
}

/// The page reports how big the list is, so the window fits it.
#[tauri::command]
pub fn preset_list_size(handle: AppHandle, width: f64, height: f64) {
    let list = state(&handle);
    *list.panel.lock().unwrap() = Some((width, height));
    if !list.open.load(Ordering::SeqCst) {
        return;
    }
    if let Some(area) = game::area() {
        if let Err(error) = place(&window(&handle), &area, (width, height)) {
            eprintln!("could not resize the preset list: {error}");
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn centred_in_the_game() {
        assert_eq!(
            centred((100, 50, 1920, 1080), (400, 300)),
            (100 + 760, 50 + 390, 400, 300)
        );
    }

    #[test]
    fn never_bigger_than_the_game() {
        // Height is capped at four fifths of the game, width at the game's width.
        assert_eq!(centred((0, 0, 300, 1000), (500, 2000)), (0, 100, 300, 800));
    }
}
