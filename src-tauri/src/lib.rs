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
    message: String,
    item: Option<String>,
}

#[derive(Default)]
struct App {
    report: Mutex<Report>,
    /// Size of the panel as the page last measured it, in unscaled (CSS) pixels.
    panel: Mutex<Option<(f64, f64)>>,
    /// Whether the user wants the overlay shown while the game is active.
    wanted: AtomicBool,
    /// Stops a second copy from starting while one is running.
    copying: AtomicBool,
}

#[tauri::command]
fn current_report(app: State<'_, App>) -> Report {
    app.report.lock().unwrap().clone()
}

/// The page reports how big its panel is, so the window can be no bigger than that.
#[tauri::command]
fn panel_size(handle: AppHandle, width: f64, height: f64) {
    *handle.state::<App>().panel.lock().unwrap() = Some((width, height));
    update(&handle);
}

fn overlay(handle: &AppHandle) -> WebviewWindow {
    handle
        .get_webview_window("overlay")
        .expect("the overlay window is declared in tauri.conf.json")
}

/// Puts a panel-sized window in the game's top-left corner. Covering the whole game with
/// a transparent window cost frame rate.
fn place(window: &WebviewWindow, area: game::Area, panel: (f64, f64)) -> tauri::Result<()> {
    let position = PhysicalPosition::new(area.x, area.y);
    // Move first: the scale to use is the one of the monitor the game is on.
    window.set_position(position)?;
    let scale = window.scale_factor()?;
    let pixels = |length: f64, limit: u32| ((length * scale).ceil() as u32).min(limit);
    let size = PhysicalSize::new(pixels(panel.0, area.width), pixels(panel.1, area.height));
    window.set_size(size)?;
    // Moving to a monitor with other scaling can resize the window, so apply both again.
    window.set_position(position)?;
    window.set_size(size)
}

/// The overlay belongs on screen only if the user left it on and the game is active.
fn should_be_visible(handle: &AppHandle) -> bool {
    handle.state::<App>().wanted.load(Ordering::SeqCst) && game::is_foreground()
}

/// Shows the overlay over the game, or hides it. Call on the main thread.
fn update(handle: &AppHandle) {
    let window = overlay(handle);
    let area = should_be_visible(handle).then(game::area).flatten();
    // Until the page has measured itself, use a size that fits the first message.
    let panel = handle
        .state::<App>()
        .panel
        .lock()
        .unwrap()
        .unwrap_or((460.0, 120.0));
    let result = match area {
        Some(area) => place(&window, area, panel)
            .and_then(|()| window.show())
            // Puts the overlay back above a game that also asks to be on top.
            .and_then(|()| window.set_always_on_top(true)),
        None => window.hide(),
    };
    if let Err(error) = result {
        eprintln!("could not update the overlay: {error}");
    }
}

/// Hides the overlay when another window becomes active and brings it back with the game.
/// Only asks Windows which window is active; nothing is read from the screen.
fn follow_game(handle: AppHandle) {
    thread::spawn(move || loop {
        sleep(Duration::from_millis(200));
        let visible = overlay(&handle).is_visible().unwrap_or(false);
        if visible != should_be_visible(&handle) {
            let main = handle.clone();
            if handle.run_on_main_thread(move || update(&main)).is_err() {
                return;
            }
        }
    });
}

/// Replaces what the overlay says and turns it on.
fn show(handle: &AppHandle, message: String, item: Option<String>) {
    let report = Report { message, item };
    let app = handle.state::<App>();
    *app.report.lock().unwrap() = report.clone();
    app.wanted.store(true, Ordering::SeqCst);
    if let Err(error) = handle.emit("overlay://report", report) {
        eprintln!("could not send to the overlay: {error}");
    }
    update(handle);
}

fn toggle(handle: &AppHandle) {
    // Outside the game the overlay is hidden anyway, so leave its setting alone.
    if !game::is_foreground() {
        return;
    }
    handle
        .state::<App>()
        .wanted
        .fetch_xor(true, Ordering::SeqCst);
    update(handle);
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
    // Outside the game, do nothing at all: no keys, and no change to the overlay.
    if !game::is_foreground() || handle.state::<App>().copying.swap(true, Ordering::SeqCst) {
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
        .invoke_handler(tauri::generate_handler![current_report, panel_size])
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
            follow_game(app.handle().clone());
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running OpenExile");
}
