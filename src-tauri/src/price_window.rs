//! The price check you can click (the check key pressed again on the same item, or its own optional key): the item's
//! modifiers with a switch and min and max for each, the item filters, and the listings.
//!
//! Like the preset list, it is its own window that takes the focus while open (clicks and
//! typing in the min and max fields need it) and gives the focus back to the game when it
//! closes: on Esc, on the key again, or when the player clicks another window. The quick
//! price check (Ctrl+D) stays in the click-through overlay.
//!
//! Each click on Search sends one search and one fetch, like one key press, never retried
//! (docs/RULES.md). Open on trade site sends nothing: the search goes in a link.

use std::sync::atomic::{AtomicBool, AtomicI32, Ordering};
use std::sync::Mutex;

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, WebviewWindow};
use windows::Win32::Foundation::HWND;

use crate::overlay::PriceCheck;
use crate::placement::{self, Near, Rect};
use crate::trade::Search;
use crate::{game, App};

/// What the window keeps while the app runs.
#[derive(Default)]
pub struct WindowState {
    open: AtomicBool,
    /// Whether the open window has been the active window; only then does losing the
    /// focus close it.
    had_focus: AtomicBool,
    /// Size of the panel as its page last measured it, in unscaled (CSS) pixels.
    panel: Mutex<Option<(f64, f64)>>,
    /// Where the mouse was over the item, which decides the side: next to the inventory
    /// (right half) or the stash (left half).
    mouse_x: AtomicI32,
    shown: Mutex<Option<Opened>>,
    /// The last price checks, newest first, for Recent in the window. Kept only while
    /// the app runs.
    history: Mutex<Vec<Opened>>,
}

/// How many price checks Recent keeps.
const HISTORY: usize = 10;

/// What the window shows. Mirrors `Opened` in src/price-check.ts.
#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Opened {
    /// The item's name as copied, for the header.
    pub title: String,
    pub search: Search,
    pub message: String,
    pub prices: Option<PriceCheck>,
    /// Whether Search sends the search from the app (API on) or opens the trade site.
    pub api: bool,
}

/// Used until the page has measured itself.
const FIRST_SIZE: (f64, f64) = (460.0, 560.0);

fn window(handle: &AppHandle) -> WebviewWindow {
    handle
        .get_webview_window("pricecheck")
        .expect("the pricecheck window is declared in tauri.conf.json")
}

fn state(handle: &AppHandle) -> &WindowState {
    &handle.state::<App>().inner().price_window
}

fn hwnd(handle: &AppHandle) -> Option<HWND> {
    window(handle).hwnd().ok().map(|hwnd| HWND(hwnd.0))
}

pub fn is_open(handle: &AppHandle) -> bool {
    state(handle).open.load(Ordering::SeqCst)
}

/// Whether the window is open and is the active window.
pub fn has_focus(handle: &AppHandle) -> bool {
    is_open(handle) && hwnd(handle).is_some_and(game::is_active)
}

/// The window's place in physical pixels: next to the inventory or stash the item is in
/// (owner, 2026-12-17), never wider than half the game nor taller than it less a margin.
/// `area` and the result are (x, y, width, height).
fn beside(area: (i32, i32, u32, u32), wanted: (u32, u32), mouse_x: i32) -> (i32, i32, u32, u32) {
    let (x, y, area_width, area_height) = area;
    let margin = area_height / 20;
    let width = wanted.0.min(area_width / 2);
    let height = wanted.1.min(area_height.saturating_sub(margin * 2));
    let game = Rect {
        x,
        y,
        width: area_width,
        height: area_height,
    };
    let (left, top) = placement::spot(game, (width, height), Near::Item { mouse_x });
    (left, top, width, height)
}

fn place(
    window: &WebviewWindow,
    area: &game::Area,
    panel: (f64, f64),
    mouse_x: i32,
) -> tauri::Result<()> {
    // Move onto the game's monitor first: its scaling decides the size in pixels.
    window.set_position(PhysicalPosition::new(area.x, area.y))?;
    let scale = window.scale_factor()?;
    let pixels = |length: f64| (length * scale).ceil() as u32;
    let (x, y, width, height) = beside(
        (area.x, area.y, area.width, area.height),
        (pixels(panel.0), pixels(panel.1)),
        mouse_x,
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

/// Opens the window over the game with a price check. Call on the main thread.
pub fn open(handle: &AppHandle, opened: Opened) {
    let Some(area) = game::area() else {
        return;
    };
    // Sent first, so the page shows this item by the time the window is up.
    if let Err(error) = handle.emit_to("pricecheck", "price-check://opened", opened.clone()) {
        eprintln!("could not send the price check: {error}");
    }
    let shown = state(handle);
    remember(&mut shown.history.lock().unwrap(), opened.clone());
    *shown.shown.lock().unwrap() = Some(opened);
    shown.had_focus.store(false, Ordering::SeqCst);
    shown.open.store(true, Ordering::SeqCst);
    // The item is under the mouse: the window goes next to its inventory or stash.
    let middle = area.x + i32::try_from(area.width / 2).unwrap_or(0);
    let mouse_x = game::cursor().map_or(middle, |(x, _)| x);
    shown.mouse_x.store(mouse_x, Ordering::SeqCst);
    let window = window(handle);
    let panel = shown.panel.lock().unwrap().unwrap_or(FIRST_SIZE);
    let result = place(&window, &area, panel, mouse_x)
        .and_then(|()| window.show())
        .and_then(|()| window.set_always_on_top(true));
    if let Err(error) = result {
        eprintln!("could not open the price check: {error}");
    }
    // Windows lets the app that just received the hotkey take the focus.
    if !hwnd(handle).is_some_and(game::activate) {
        eprintln!("Windows did not let the price check take the focus");
    }
}

/// Puts a price check first in the history; the same item checked again replaces its
/// older entry.
fn remember(history: &mut Vec<Opened>, opened: Opened) {
    history.retain(|old| old.title != opened.title);
    history.insert(0, opened);
    history.truncate(HISTORY);
}

/// Hides the window. With `give_back`, the game becomes the active window again first.
pub fn close(handle: &AppHandle, give_back: bool) {
    if !state(handle).open.swap(false, Ordering::SeqCst) {
        return;
    }
    if give_back && !game::focus() {
        eprintln!("could not give the focus back to the game");
    }
    if let Err(error) = window(handle).hide() {
        eprintln!("could not hide the price check: {error}");
    }
}

/// Called from the overlay's loop, off the main thread. True when the player has moved
/// to another window, so the price check should close.
pub fn lost_focus(handle: &AppHandle) -> bool {
    let shown = state(handle);
    if !shown.open.load(Ordering::SeqCst) {
        return false;
    }
    if has_focus(handle) {
        shown.had_focus.store(true, Ordering::SeqCst);
        return false;
    }
    shown.had_focus.load(Ordering::SeqCst)
}

/// What the window shows now, for a page that loads after it opened.
#[tauri::command]
pub fn price_check_current(handle: AppHandle) -> Option<Opened> {
    state(&handle).shown.lock().unwrap().clone()
}

/// Recent in the window: the last price checks, newest first. Picking one shows it
/// again without asking the trade site.
#[tauri::command]
pub fn price_check_history(handle: AppHandle) -> Vec<Opened> {
    state(&handle).history.lock().unwrap().clone()
}

/// Esc in the window.
#[tauri::command]
pub fn price_check_close(handle: AppHandle) {
    close(&handle, true);
}

/// The page reports how big the panel is, so the window fits it.
#[tauri::command]
pub fn price_check_size(handle: AppHandle, width: f64, height: f64) {
    let shown = state(&handle);
    *shown.panel.lock().unwrap() = Some((width, height));
    if !shown.open.load(Ordering::SeqCst) {
        return;
    }
    let mouse_x = shown.mouse_x.load(Ordering::SeqCst);
    if let Some(area) = game::area() {
        if let Err(error) = place(&window(&handle), &area, (width, height), mouse_x) {
            eprintln!("could not resize the price check: {error}");
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn opened(title: &str) -> Opened {
        let search = crate::trade::parse(
            "Item Class: Stackable Currency\nRarity: Currency\nDivine Orb\n",
            crate::trade::index(),
        )
        .unwrap();
        Opened {
            title: title.into(),
            search,
            message: String::new(),
            prices: None,
            api: true,
        }
    }

    #[test]
    fn history_keeps_the_newest_ten_once_each() {
        let mut history = Vec::new();
        for i in 0..12 {
            remember(&mut history, opened(&format!("item {i}")));
        }
        remember(&mut history, opened("item 5"));
        let titles: Vec<&str> = history.iter().map(|o| o.title.as_str()).collect();
        assert_eq!(titles.len(), 10);
        assert_eq!(&titles[..3], ["item 5", "item 11", "item 10"]);
        assert_eq!(titles.iter().filter(|t| **t == "item 5").count(), 1);
    }

    #[test]
    fn sits_next_to_the_inventory_or_the_stash() {
        // 1920x1080 game: side panels 665 px, gap 10 px, top 103 px.
        assert_eq!(
            beside((0, 0, 1920, 1080), (460, 560), 1700),
            (1920 - 665 - 10 - 460, 103, 460, 560)
        );
        assert_eq!(
            beside((100, 0, 1920, 1080), (460, 560), 300),
            (100 + 665 + 10, 103, 460, 560)
        );
    }

    #[test]
    fn never_wider_than_half_the_game_or_taller_than_it() {
        let (x, y, width, height) = beside((0, 0, 800, 600), (900, 2000), 700);
        assert_eq!((width, height), (400, 600 - 60));
        assert!(x >= 0 && x + 400 <= 800);
        assert!(y >= 0 && y + 540 <= 600);
    }
}
