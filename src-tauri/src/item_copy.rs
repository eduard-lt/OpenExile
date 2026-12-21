//! The item copy from the overlay test: one key press, one copy command, one read of
//! the result, old clipboard put back.

use std::sync::atomic::Ordering;
use std::thread;
use std::time::Duration;

use tauri::{AppHandle, Emitter, Manager};

use crate::{clipboard, game, overlay, App};

/// What `copy` says when no item was under the mouse. The check key then reads the open
/// menu instead.
pub const NOTHING_COPIED: &str = "The game copied nothing. Hover an item and try again.";

/// Sends one copy command to the game and reads the item. Gives the item text and
/// whether the old clipboard came back.
pub fn copy() -> Result<(String, bool), &'static str> {
    // Only ever send keys to the game.
    if !game::is_foreground() {
        return Err("Nothing sent: Path of Exile 2 is not the active window.");
    }
    // A held Shift or Alt would turn Ctrl+C into another command.
    if !game::wait_for_modifiers_released(Duration::from_secs(1)) {
        return Err("Nothing sent: let go of Ctrl, Shift, Alt and the Windows key.");
    }
    let saved = clipboard::save().ok_or("Nothing sent: the clipboard is busy.")?;
    let before = clipboard::sequence();
    if !game::send_copy() {
        return Err("Windows blocked the copy keys. Is the game running as administrator?");
    }
    // Generous, because a copy that arrives after we give up would replace the old
    // clipboard content without it being restored.
    if !clipboard::wait_for_change(before, Duration::from_secs(1)) {
        return Err(NOTHING_COPIED);
    }
    let item = clipboard::text();
    let restored = clipboard::restore(&saved);
    let item = item.ok_or("The game copied something that is not text.")?;
    Ok((item, restored))
}

pub fn on_hotkey(handle: AppHandle) {
    // Outside the game, do nothing at all: no keys, and no change to the overlay.
    if !game::is_foreground() || handle.state::<App>().copying.swap(true, Ordering::SeqCst) {
        return;
    }
    // Waiting for the game must not block the main thread.
    thread::spawn(move || {
        let (message, item) = match copy() {
            Ok((item, true)) => ("Item copied. Previous clipboard restored.", Some(item)),
            Ok((item, false)) => (
                "Item copied, but the previous clipboard could NOT be fully restored.",
                Some(item),
            ),
            Err(reason) => (reason, None),
        };
        handle.state::<App>().copying.store(false, Ordering::SeqCst);
        if let Some(raw) = &item {
            let _ = handle.emit_to("main", "lab://item", raw);
        }
        let main = handle.clone();
        let message = message.to_string();
        if let Err(error) = handle.run_on_main_thread(move || overlay::show(&main, message, item)) {
            eprintln!("could not update the overlay: {error}");
        }
    });
}
