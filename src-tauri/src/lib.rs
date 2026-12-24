//! OpenExile application shell.

#[cfg(not(windows))]
compile_error!("OpenExile currently supports Windows only.");

mod build_lab;
mod build_lab_store;
mod mcp_market;
mod mcp_protocol;
mod mcp_server;
mod build_planner;
mod clipboard;
mod economy;
mod economy_api;
mod favours;
mod game;
mod hotkeys;
mod item_copy;
mod links;
mod log_tail;
mod my_listings;
mod notes;
mod overlay;
mod placement;
mod owned;
mod pob;
mod pob_code;
mod pob_engine;
mod pob_install;
mod pob_manifest;
mod preset_list;
mod price_close;
mod price_window;
mod recognise;
mod rewards;
mod ritual;
mod runeshape;
mod runeshape_trade;
mod screen;
mod scroll;
mod settings;
mod temple;
mod temple_read;
mod trade;
mod trade_api;
mod trade_helper;
mod trade_search;
mod tray;
mod whisper;
mod window_memory;

use std::path::PathBuf;
use std::sync::atomic::AtomicBool;
use std::sync::Mutex;

use serde::Serialize;
use tauri::{AppHandle, Manager, State, WebviewWindowBuilder, WindowEvent};
use tauri_plugin_global_shortcut::ShortcutState;

use hotkeys::{Action, Binding};
use settings::Settings;

/// Everything the app keeps while running.
pub struct App {
    settings: Mutex<Settings>,
    settings_path: PathBuf,
    /// Problem found while loading the settings, shown in the main window.
    warning: Mutex<Option<String>>,
    /// The hotkeys currently claimed; `None` while the game is not active.
    registered: Mutex<Option<Vec<Binding>>>,
    /// Hotkeys another program held the last time they were claimed.
    taken: Mutex<Vec<String>>,
    report: Mutex<overlay::Report>,
    /// Size of the overlay panel as its page last measured it, in unscaled (CSS) pixels.
    panel: Mutex<Option<(f64, f64)>>,
    /// Whether the user wants the overlay shown while the game is active.
    wanted: AtomicBool,
    /// Stops a second copy from starting while one is running.
    copying: AtomicBool,
    /// Whether the overlay lists every hotkey, not only the check key.
    all_keys: AtomicBool,
    /// The overlay's zoom for the game's size, last set.
    overlay_zoom: Mutex<f64>,
    /// The shown price check result, while it may close by itself.
    price_watch: Mutex<Option<price_close::Watch>>,
    preset_list: preset_list::ListState,
    price_window: price_window::WindowState,
    notes: notes::NotesState,
    /// The Ritual Favours frames over the game.
    favours: favours::FramesState,
    /// The last Temple Console reading.
    temple: Mutex<Option<temple::Taken>>,
}

/// The game counts as active while it is the active window, and also while the preset
/// list or the price check window over it is: hotkeys stay claimed and the overlay stays
/// up.
pub fn game_active(handle: &AppHandle) -> bool {
    game::is_foreground() || preset_list::has_focus(handle) || price_window::has_focus(handle)
}

/// What the main window shows. Mirrors `Status` in src/MainWindow.vue.
#[derive(Serialize)]
struct Status {
    settings: Settings,
    warning: Option<String>,
    taken: Vec<String>,
}

#[tauri::command]
fn get_status(app: State<'_, App>) -> Status {
    Status {
        settings: app.settings.lock().unwrap().clone(),
        warning: app.warning.lock().unwrap().clone(),
        taken: app.taken.lock().unwrap().clone(),
    }
}

/// Saves only settings that can work; otherwise nothing changes and the reason returns.
#[tauri::command]
fn save_settings(handle: AppHandle, settings: Settings) -> Result<(), String> {
    let app = handle.state::<App>();
    let bindings = hotkeys::parse(&settings.hotkeys)?;
    scroll::check(&settings.scroll)?;
    for favorite in &settings.favorites {
        links::check_url(&favorite.url)
            .map_err(|reason| format!("Favorite \"{}\": {reason}", favorite.name))?;
    }
    if settings.hotkeys != app.settings.lock().unwrap().hotkeys {
        // Released keys are claimed again, with the new set, when the game is active.
        hotkeys::release(&handle);
        hotkeys::check_available(&handle, &bindings)?;
        app.taken.lock().unwrap().clear();
    }
    settings::save(&app.settings_path, &settings)
        .map_err(|error| format!("Could not save your settings: {error}"))?;
    scroll::configure(&settings.scroll);
    mcp_server::configure(&handle, &settings.ai);
    *app.settings.lock().unwrap() = settings;
    overlay::refresh(&handle);
    notes::refresh(&handle);
    Ok(())
}

pub fn run() {
    tauri::Builder::default()
        // First, so a second start only brings up the running app.
        .plugin(tauri_plugin_single_instance::init(|handle, _, _| {
            tray::open_main_window(handle)
        }))
        .plugin(window_memory::plugin())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|handle, shortcut, event| {
                    if event.state() != ShortcutState::Pressed {
                        return;
                    }
                    match hotkeys::action_for(handle, shortcut) {
                        Some(Action::ToggleOverlay) => overlay::toggle(handle),
                        Some(Action::CopyItem) => item_copy::on_hotkey(handle.clone()),
                        Some(Action::OpenPresets) => preset_list::toggle(handle),
                        Some(Action::ToggleNotes) => notes::toggle(handle),
                        Some(Action::NextNote) => notes::next(handle),
                        Some(Action::TradeSearch) => trade_search::on_hotkey(handle.clone(), false),
                        Some(Action::PriceCheckPinned) => {
                            trade_search::on_hotkey(handle.clone(), true)
                        }
                        Some(Action::RuneshapePrices) => runeshape::on_hotkey(handle.clone()),
                        Some(Action::FavoursHighlight) => favours::on_hotkey(handle.clone()),
                        Some(Action::ShowKeys) => overlay::toggle_keys(handle),
                        Some(Action::Quit) => handle.exit(0),
                        None => {}
                    }
                })
                .build(),
        )
        .invoke_handler(tauri::generate_handler![
            get_status,
            save_settings,
            overlay::current_report,
            overlay::panel_size,
            preset_list::saved_presets,
            preset_list::use_preset,
            preset_list::use_note,
            preset_list::close_presets,
            preset_list::preset_list_size,
            links::open_favorite,
            links::open_guide,
            notes::current_note,
            notes::notes_size,
            trade_search::trade_leagues,
            trade_search::price_check_search,
            trade_search::price_check_open_site,
            trade_search::price_check_open_page,
            price_window::price_check_history,
            price_window::price_check_current,
            price_window::price_check_close,
            price_window::price_check_size,
            trade_helper::trade_helper_status,
            economy_api::economy_league,
            economy_api::economy_categories,
            economy_api::economy_list,
            economy_api::economy_history,
            economy_api::economy_exchange,
            economy_api::economy_pairs,
            economy_api::economy_icons,
            economy_api::economy_checks,
            economy_api::economy_search,
            economy_api::economy_saved,
            my_listings::my_listings_load,
            my_listings::my_listings_more,
            my_listings::my_listings_open,
            favours::current_favours,
            favours::ritual_watch,
            temple::temple_reading,
            pob::pob_status,
            pob::pob_check,
            pob::pob_install,
            pob::pob_auto_update,
            pob::pob_roll_back,
            pob::pob_engine_check,
            pob::pob_classes,
            pob::pob_load_code,
            pob::pob_export_code,
            pob::pob_set_node,
            pob::pob_load_xml,
            pob::pob_save_xml,
            pob::pob_from_planner,
            pob::pob_explore,
            pob::pob_edit,
            pob::pob_apply_support,
            build_lab::lab_list,
            build_lab::lab_read,
            build_lab::lab_write,
            build_lab::lab_delete,
            build_lab::lab_read_xml,
            build_lab::lab_write_xml,
            build_lab::lab_delete_xml,
            build_lab::lab_folder,
            build_lab::lab_resolve,
            build_lab::lab_code,
            mcp_market::mcp_market,
            mcp_server::mcp_reply,
            mcp_server::mcp_status,
            build_planner::build_planner_files,
            build_planner::build_planner_install,
            build_planner::build_open_guide
        ])
        .setup(|app| {
            let settings_path = app.path().app_config_dir()?.join("settings.json");
            let (mut settings, mut warning) = settings::load(&settings_path);
            if let Err(reason) = hotkeys::parse(&settings.hotkeys) {
                settings.hotkeys = Default::default();
                warning = Some(format!("{reason} The default hotkeys are in use."));
            }
            if let Err(reason) = scroll::check(&settings.scroll) {
                settings.scroll = Default::default();
                warning = Some(format!("{reason} Both scroll features are off."));
            }
            scroll::configure(&settings.scroll);
            let start_minimized = settings.start_minimized;
            let ai = settings.ai.clone();
            app.manage(pob::PobState::default());
            app.manage(App {
                settings: Mutex::new(settings),
                settings_path,
                warning: Mutex::new(warning),
                registered: Mutex::default(),
                taken: Mutex::default(),
                report: Mutex::default(),
                panel: Mutex::default(),
                wanted: AtomicBool::new(false),
                copying: AtomicBool::new(false),
                all_keys: AtomicBool::new(false),
                overlay_zoom: Mutex::new(1.0),
                price_watch: Mutex::default(),
                preset_list: Default::default(),
                price_window: Default::default(),
                notes: Default::default(),
                favours: Default::default(),
                temple: Mutex::default(),
            });
            // Windows are created only now ("create": false in tauri.conf.json): a page can
            // call in while another window is still being built, so the state must exist.
            for window in &app.config().app.windows {
                WebviewWindowBuilder::from_config(app.handle(), window)?.build()?;
            }
            overlay::make_click_through(app.handle())?;
            notes::make_click_through(app.handle())?;
            favours::make_click_through(app.handle())?;
            window_memory::restore_hidden(app.handle());
            tray::create(app)?;
            if !start_minimized {
                tray::open_main_window(app.handle());
            }
            overlay::follow_game(app.handle().clone());
            trade_helper::follow(app.handle().clone());
            mcp_server::configure(app.handle(), &ai);
            Ok(())
        })
        .on_window_event(|window, event| {
            if window.label() != "main" {
                return;
            }
            if let WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let handle = window.app_handle();
                if handle.state::<App>().settings.lock().unwrap().close_to_tray {
                    window_memory::save(handle);
                    if let Err(error) = window.hide() {
                        eprintln!("could not hide the main window: {error}");
                    }
                } else {
                    // The hidden overlay window would otherwise keep the app running.
                    handle.exit(0);
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running OpenExile");
}
