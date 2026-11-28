//! Overlay test (0.1 build order, step 1).

#[cfg(not(windows))]
compile_error!("OpenExile currently supports Windows only.");

mod clipboard;
mod game;

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::thread::{self, sleep};
use std::time::Duration;

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, State, WebviewWindow};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

/// What the overlay page shows. Mirrors `Report` in src/App.vue.
#[derive(Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
struct Report {
    game_found: bool,
    message: String,
    item: Option<String>,
}

#[derive(Default)]
struct App {
    report: Mutex<Report>,
    /// Stops a second copy from starting while one is running.
    copying: AtomicBool,
}

#[tauri::command]
fn current_report(app: State<'_, App>) -> Report {
    app.report.lock().unwrap().clone()
}

fn overlay(handle: &AppHandle) -> WebviewWindow {
    handle
        .get_webview_window("overlay")
        .expect("the overlay window is declared in tauri.conf.json")
}

/// Covers the game window, or the primary monitor if the game is not there.
/// Returns whether the game was found.
fn place(window: &WebviewWindow) -> tauri::Result<bool> {
    let area = game::area();
    let found = area.is_some();
    let (position, size) = match area {
        Some(a) => (
            PhysicalPosition::new(a.x, a.y),
            PhysicalSize::new(a.width, a.height),
        ),
        None => match window.primary_monitor()? {
            Some(monitor) => (*monitor.position(), *monitor.size()),
            None => return Ok(false),
        },
    };
    window.set_position(position)?;
    window.set_size(size)?;
    // Moving to a monitor with other scaling can resize the window, so apply both again.
    window.set_position(position)?;
    window.set_size(size)?;
    Ok(found)
}

fn show(handle: &AppHandle, message: String, item: Option<String>) {
    let window = overlay(handle);
    let game_found = place(&window).unwrap_or_else(|error| {
        eprintln!("could not place the overlay: {error}");
        false
    });
    let report = Report {
        game_found,
        message,
        item,
    };
    *handle.state::<App>().report.lock().unwrap() = report.clone();
    let result = handle
        .emit("overlay://report", report)
        .and_then(|()| window.show())
        // Puts the overlay back above a game that also asks to be on top.
        .and_then(|()| window.set_always_on_top(true));
    if let Err(error) = result {
        eprintln!("could not show the overlay: {error}");
    }
}

fn toggle(handle: &AppHandle) {
    let window = overlay(handle);
    if window.is_visible().unwrap_or(false) {
        if let Err(error) = window.hide() {
            eprintln!("could not hide the overlay: {error}");
        }
    } else {
        let report = handle.state::<App>().report.lock().unwrap().clone();
        show(handle, report.message, report.item);
    }
}

/// One key press: one copy command, one read of the result, old clipboard put back.
fn copy_item() -> Result<(String, bool), &'static str> {
    // Only ever send keys to the game.
    if !game::is_foreground() {
        return Err("Nothing sent: Path of Exile 2 is not the active window.");
    }
    // Let the hotkey press finish before sending keys.
    sleep(Duration::from_millis(50));
    let saved = clipboard::save().ok_or("Nothing sent: the clipboard is busy.")?;
    let before = clipboard::sequence();
    if !game::send_copy() {
        return Err("Windows blocked the copy keys. Is the game running as administrator?");
    }
    // Generous, because a copy that arrives after we give up would replace the old
    // clipboard content without it being restored.
    if !clipboard::wait_for_change(before, Duration::from_secs(1)) {
        return Err("The game copied nothing. Hover an item and try again.");
    }
    let item = clipboard::text();
    let restored = clipboard::restore(&saved);
    let item = item.ok_or("The game copied something that is not text.")?;
    Ok((item, restored))
}

fn on_copy_hotkey(handle: AppHandle) {
    if handle.state::<App>().copying.swap(true, Ordering::SeqCst) {
        return;
    }
    // Waiting for the game must not block the main thread.
    thread::spawn(move || {
        let (message, item) = match copy_item() {
            Ok((item, true)) => ("Item copied. Previous clipboard restored.", Some(item)),
            Ok((item, false)) => (
                "Item copied, but the previous clipboard could NOT be fully restored.",
                Some(item),
            ),
            Err(reason) => (reason, None),
        };
        handle.state::<App>().copying.store(false, Ordering::SeqCst);
        let main = handle.clone();
        let message = message.to_string();
        if let Err(error) = handle.run_on_main_thread(move || show(&main, message, item)) {
            eprintln!("could not update the overlay: {error}");
        }
    });
}

pub fn run() {
    // Fixed keys for this test. The hotkey editor comes with the app shell.
    let toggle_key = Shortcut::new(None, Code::F6);
    let copy_key = Shortcut::new(None, Code::F7);
    let quit_key = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::F6);

    tauri::Builder::default()
        .manage(App::default())
        .invoke_handler(tauri::generate_handler![current_report])
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(move |handle, shortcut, event| {
                    if event.state() != ShortcutState::Pressed {
                        return;
                    }
                    if *shortcut == toggle_key {
                        toggle(handle);
                    } else if *shortcut == copy_key {
                        on_copy_hotkey(handle.clone());
                    } else if *shortcut == quit_key {
                        handle.exit(0);
                    }
                })
                .build(),
        )
        .setup(move |app| {
            overlay(app.handle()).set_ignore_cursor_events(true)?;
            let taken: Vec<&str> = [
                (toggle_key, "F6"),
                (copy_key, "F7"),
                (quit_key, "Ctrl+Shift+F6"),
            ]
            .into_iter()
            .filter(|(key, _)| app.global_shortcut().register(*key).is_err())
            .map(|(_, name)| name)
            .collect();
            let message = if taken.is_empty() {
                "Ready.".to_string()
            } else {
                format!("Another program already uses: {}", taken.join(", "))
            };
            show(app.handle(), message, None);
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running OpenExile");
}
