//! Tray icon and the main window it opens.

use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::image::Image;
use tauri::{App, AppHandle, Manager};

pub fn open_main_window(handle: &AppHandle) {
    let Some(window) = handle.get_webview_window("main") else {
        return;
    };
    let result = window
        .unminimize()
        .and_then(|()| window.show())
        .and_then(|()| window.set_focus());
    if let Err(error) = result {
        eprintln!("could not open the main window: {error}");
    }
    crate::window_memory::after_show(&window);
}

/// Windows draws tray icons at 16 px times the screen scale. Pick the hand-made size
/// closest to that, so the icon isn't a blurry shrink of the big one.
fn tray_icon(app: &App) -> Image<'static> {
    let scale = app
        .primary_monitor()
        .ok()
        .flatten()
        .map_or(1.0, |monitor| monitor.scale_factor());
    if scale >= 1.75 {
        tauri::include_image!("icons/tray-32.png")
    } else if scale >= 1.25 {
        tauri::include_image!("icons/tray-24.png")
    } else {
        tauri::include_image!("icons/tray-16.png")
    }
}

pub fn create(app: &App) -> tauri::Result<()> {
    let open = MenuItem::with_id(app, "open", "Open OpenExile", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&open, &quit])?;
    let mut tray = TrayIconBuilder::new()
        .tooltip("OpenExile")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|handle, event| match event.id.as_ref() {
            "open" => open_main_window(handle),
            "quit" => handle.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                open_main_window(tray.app_handle());
            }
        });
    tray = tray.icon(tray_icon(app));
    tray.build(app)?;
    Ok(())
}
