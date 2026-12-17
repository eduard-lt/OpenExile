//! The main window opens where it was left: same size, same place, maximized or not.
//!
//! The window-state plugin keeps the numbers in `.window-state.json` next to
//! `settings.json`. Only the main window is remembered; the overlays place themselves.
//!
//! The main window starts hidden (it may stay in the tray), and maximizing a hidden window
//! on Windows shows it. So size and position are put back as soon as the window exists,
//! and "maximized" only when it is first shown.

use std::sync::atomic::{AtomicBool, Ordering};

use tauri::plugin::TauriPlugin;
use tauri::{AppHandle, Manager, Runtime, WebviewWindow};
use tauri_plugin_window_state::{AppHandleExt, StateFlags, WindowExt};

const MAIN: &str = "main";

fn flags() -> StateFlags {
    StateFlags::SIZE | StateFlags::POSITION | StateFlags::MAXIMIZED
}

static MAXIMIZE_CHECKED: AtomicBool = AtomicBool::new(false);

pub fn plugin<R: Runtime>() -> TauriPlugin<R> {
    tauri_plugin_window_state::Builder::new()
        .with_state_flags(flags())
        .with_filter(|label| label == MAIN)
        .skip_initial_state(MAIN)
        .build()
}

/// Puts back the last size and position while the window is still hidden. A place on a
/// monitor that is no longer there is ignored, and Windows picks one instead.
pub fn restore_hidden(handle: &AppHandle) {
    let Some(window) = handle.get_webview_window(MAIN) else {
        return;
    };
    if let Err(error) = window.restore_state(StateFlags::SIZE | StateFlags::POSITION) {
        eprintln!("could not restore the main window's size and place: {error}");
    }
}

/// Call right after the window is shown: maximizes it if it was maximized last time.
pub fn after_show(window: &WebviewWindow) {
    if MAXIMIZE_CHECKED.swap(true, Ordering::SeqCst) {
        return;
    }
    if let Err(error) = window.restore_state(StateFlags::MAXIMIZED) {
        eprintln!("could not maximize the main window: {error}");
    }
}

/// Writes the file now (call before hiding the window), not only when the app quits, so a crash or a Windows shutdown
/// while OpenExile sits in the tray does not lose it.
pub fn save(handle: &AppHandle) {
    if let Err(error) = handle.save_window_state(flags()) {
        eprintln!("could not save the main window's size and place: {error}");
    }
}
