//! The overlay window: what it says, where it sits and when it is on screen.

use std::sync::atomic::Ordering;
use std::thread::{self, sleep};
use std::time::Duration;

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, State, WebviewWindow};

use crate::economy_api::{Help, Rates};
use crate::favours::FavourScan;
use crate::placement::{self, Near, Rect};
use crate::price_close::{self, Watch};
use crate::rewards::Reward;
use crate::settings::Preset;
use crate::temple;
use crate::trade::Listing;
use crate::whisper::Whisper;
use crate::{game, game_active, hotkeys, notes, preset_list, price_window, scroll, App};

/// What the overlay page shows. Mirrors `Report` in src/Overlay.vue.
#[derive(Clone, Serialize)]
pub struct Report {
    keys: String,
    message: String,
    item: Option<String>,
    prices: Option<PriceCheck>,
    /// The player's saved searches, with a checked item: the page says whether a
    /// waystone, tablet or relic fits them (src/regex/item-verdict.ts).
    presets: Vec<Preset>,
    /// The item comes from the check key, not from the copy key.
    checked: bool,
    helper: Option<TradeHelp>,
    rewards: Option<RewardPrices>,
    /// The Ritual Favours reading; its frames show over the grid while it is here.
    pub favours: Option<FavourScan>,
    /// The Temple Console reading; the page draws it (src/TempleCard.vue).
    temple: Option<temple::Taken>,
    /// What the panel sits next to: the inventory or stash for a price check, the menu
    /// for Runeshape and Favours, the corner for anything else.
    #[serde(skip)]
    pub near: Near,
}

/// The reward lines read from the Runeshape Combinations menu, priced. Mirrors
/// `RewardPrices` in src/rewards.ts.
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RewardPrices {
    pub league: String,
    /// Short name of the base currency, such as "ex".
    pub unit: String,
    /// One Divine Orb in the base currency, to show large prices in divines.
    pub divine: Option<f64>,
    pub rewards: Vec<Reward>,
    /// When poe2scout's prices were fetched, unix seconds.
    pub fetched_at: Option<u64>,
    /// Why prices are missing or old, in plain words.
    pub note: Option<String>,
    /// For each reward, how far below the panel's top its line's middle is on screen,
    /// in physical pixels; empty when the panel is not next to the menu.
    pub rows: Vec<f64>,
}

/// A trade whisper and what the market says about it. Mirrors `TradeHelp` in
/// src/trade-helper.ts.
#[derive(Clone, Debug, Serialize)]
pub struct TradeHelp {
    pub whisper: Whisper,
    pub help: Help,
}

/// The cheapest listings for the item under the cursor. Mirrors `PriceCheck` in
/// src/price-check.ts.
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PriceCheck {
    pub league: String,
    /// How many the search found in all.
    pub total: u64,
    pub listings: Vec<Listing>,
    /// poe2scout's market price for uniques and currency, when it has one.
    pub market: Option<Help>,
    /// What the listing currencies are worth, for the "List at" line.
    pub rates: Option<Rates>,
    /// Currency and other things sold on the in-game Currency Exchange: the "List at" line
    /// goes by the exchange price, not the listings.
    pub currency: bool,
}

impl Default for Report {
    fn default() -> Self {
        Self {
            keys: String::new(),
            message: "Ready.".into(),
            item: None,
            prices: None,
            presets: Vec::new(),
            checked: false,
            helper: None,
            rewards: None,
            favours: None,
            temple: None,
            near: Near::Corner,
        }
    }
}

/// One line listing the hotkeys: by default only the check key, the menu keys the
/// player set and the key for the full list; the full list on that key (owner,
/// 2026-12-17).
fn key_help(app: &App) -> String {
    let hotkeys = app.settings.lock().unwrap().hotkeys.clone();
    if !app.all_keys.load(Ordering::SeqCst) {
        return [
            (hotkeys.trade_search, "check / close"),
            (hotkeys.runeshape_prices, "Runeshape"),
            (hotkeys.favours_highlight, "Ritual Favours"),
            (hotkeys.show_keys, "all keys"),
        ]
        .into_iter()
        .filter(|(keys, _)| !keys.is_empty())
        .map(|(keys, does)| format!("{} {does}", hotkeys::label(&keys)))
        .collect::<Vec<_>>()
        .join(" · ");
    }
    all_keys(app)
}

/// Every hotkey that is set, on one line.
pub fn all_keys(app: &App) -> String {
    let hotkeys = app.settings.lock().unwrap().hotkeys.clone();
    [
        (hotkeys.toggle_overlay, "show/hide"),
        (hotkeys.copy_item, "copy hovered item"),
        (hotkeys.open_presets, "quick menu"),
        (hotkeys.toggle_notes, "notes"),
        (hotkeys.next_note, "next note"),
        (hotkeys.trade_search, "help with item or menu"),
        (hotkeys.price_check_pinned, "price check you can click"),
        (hotkeys.runeshape_prices, "Runeshape prices"),
        (hotkeys.favours_highlight, "Ritual Favours"),
        (hotkeys.show_keys, "key list"),
        (hotkeys.quit, "quit"),
    ]
    .into_iter()
    .filter(|(keys, _)| !keys.is_empty())
    .map(|(keys, does)| format!("{} {does}", hotkeys::label(&keys)))
    .collect::<Vec<_>>()
    .join(" · ")
}

#[tauri::command]
pub fn current_report(app: State<'_, App>) -> Report {
    let mut report = app.report.lock().unwrap().clone();
    report.keys = key_help(&app);
    report
}

/// Sends the page what it should show now, for example after the hotkeys change.
pub fn refresh(handle: &AppHandle) {
    let report = current_report(handle.state::<App>());
    if let Err(error) = handle.emit("overlay://report", report) {
        eprintln!("could not send to the overlay: {error}");
    }
}

/// The page reports how big its panel is, so the window can be no bigger than that.
#[tauri::command]
pub fn panel_size(handle: AppHandle, width: f64, height: f64) {
    *handle.state::<App>().panel.lock().unwrap() = Some((width, height));
    update(&handle);
}

fn window(handle: &AppHandle) -> WebviewWindow {
    handle
        .get_webview_window("overlay")
        .expect("the overlay window is declared in tauri.conf.json")
}

/// Lets every click pass through to the game.
pub fn make_click_through(handle: &AppHandle) -> tauri::Result<()> {
    window(handle).set_ignore_cursor_events(true)
}

/// The game's drawing area as a rectangle for `placement`.
pub fn rect(area: &game::Area) -> Rect {
    Rect {
        x: area.x,
        y: area.y,
        width: area.width,
        height: area.height,
    }
}

/// Puts a panel-sized window over the game, next to what it is about (`near`). Covering
/// the whole game with a transparent window cost frame rate.
fn place(
    window: &WebviewWindow,
    area: game::Area,
    panel: (f64, f64),
    near: Near,
) -> tauri::Result<()> {
    // Move first: the scale to use is the one of the monitor the game is on.
    window.set_position(PhysicalPosition::new(area.x, area.y))?;
    let scale = window.scale_factor()?;
    // The panel grows and shrinks with the game, so it covers the same share of the
    // screen at 1080p and at 4K (owner, 2026-12-17).
    let zoom = placement::zoom(area.height, scale);
    {
        let app = window.state::<App>();
        let mut last = app.overlay_zoom.lock().unwrap();
        if (*last - zoom).abs() > 0.01 {
            window.set_zoom(zoom)?;
            *last = zoom;
        }
    }
    let scale = scale * zoom;
    let pixels = |length: f64, limit: u32| ((length * scale).ceil() as u32).min(limit);
    let size = PhysicalSize::new(pixels(panel.0, area.width), pixels(panel.1, area.height));
    let (x, y) = placement::spot(rect(&area), (size.width, size.height), near);
    let position = PhysicalPosition::new(x, y);
    window.set_size(size)?;
    window.set_position(position)?;
    // Moving to a monitor with other scaling can resize the window, so apply both again.
    window.set_position(position)?;
    window.set_size(size)
}

/// The overlay belongs on screen only if the user left it on and the game is active.
/// It stays up while the preset list has the focus, since that list sits over the game.
fn should_be_visible(handle: &AppHandle) -> bool {
    handle.state::<App>().wanted.load(Ordering::SeqCst) && game_active(handle)
}

/// Shows the overlay over the game, or hides it. Call on the main thread.
fn update(handle: &AppHandle) {
    let window = window(handle);
    let area = should_be_visible(handle).then(game::area).flatten();
    // Until the page has measured itself, use a size that fits the first message.
    let panel = handle
        .state::<App>()
        .panel
        .lock()
        .unwrap()
        .unwrap_or((460.0, 120.0));
    let near = handle.state::<App>().report.lock().unwrap().near;
    let result = match area {
        Some(area) => place(&window, area, panel, near)
            .and_then(|()| window.show())
            // Puts the overlay back above a game that also asks to be on top.
            .and_then(|()| window.set_always_on_top(true)),
        None => window.hide(),
    };
    if let Err(error) = result {
        eprintln!("could not update the overlay: {error}");
    }
    // The favour frames go with the overlay.
    crate::favours::update(handle);
}

/// Follows the active window: hides or shows the overlay and the notes, releases or
/// claims the hotkeys, and closes the preset list when the user moves to another window.
/// Only asks Windows which window is active; nothing is read from the screen.
pub fn follow_game(handle: AppHandle) {
    thread::spawn(move || loop {
        sleep(Duration::from_millis(200));
        // The wheel is watched only while the game is active (see scroll.rs).
        scroll::sync();
        let visible = window(&handle).is_visible().unwrap_or(false);
        let close_list = preset_list::lost_focus(&handle);
        let close_window = price_window::lost_focus(&handle);
        let close_price = visible && price_moved_away(&handle);
        let notes_changed = notes::is_visible(&handle) != notes::should_be_visible(&handle);
        if close_list
            || close_window
            || close_price
            || notes_changed
            || crate::favours::out_of_date(&handle)
            || visible != should_be_visible(&handle)
            || hotkeys::out_of_date(&handle)
        {
            let main = handle.clone();
            let sent = handle.run_on_main_thread(move || {
                if close_price {
                    close(&main);
                }
                if close_list {
                    // The user moved to another window; leave the focus where they put it.
                    preset_list::close(&main, false);
                }
                if close_window {
                    price_window::close(&main, false);
                }
                hotkeys::sync(&main);
                update(&main);
                notes::update(&main);
            });
            if sent.is_err() {
                return;
            }
        }
    });
}

/// Replaces what the overlay says and turns it on.
pub fn show(handle: &AppHandle, message: String, item: Option<String>) {
    show_prices(handle, message, item, None);
}

/// Like `show`, with a price check's listings under the message.
pub fn show_prices(
    handle: &AppHandle,
    message: String,
    item: Option<String>,
    prices: Option<PriceCheck>,
) {
    put(
        handle,
        Report {
            message,
            item,
            prices,
            ..Report::default()
        },
    );
}

/// Shows the trading helper's card for a whisper that just arrived.
pub fn show_helper(handle: &AppHandle, message: String, helper: TradeHelp) {
    put(
        handle,
        Report {
            message,
            helper: Some(helper),
            ..Report::default()
        },
    );
}

/// Shows the Runeshape reward prices. They stay until the show/hide key or the next
/// result, since the player moves the mouse to pick a reward. Call on the main thread.
pub fn show_rewards(
    handle: &AppHandle,
    message: String,
    rewards: Option<RewardPrices>,
    near: Near,
) {
    put(
        handle,
        Report {
            message,
            rewards,
            near,
            ..Report::default()
        },
    );
}

/// Shows the Ritual Favours reading, and its frames over the grid. Call on the main
/// thread.
pub fn show_favours(
    handle: &AppHandle,
    message: String,
    favours: Option<FavourScan>,
    near: Near,
) {
    put(
        handle,
        Report {
            message,
            favours,
            near,
            ..Report::default()
        },
    );
}

/// Shows the Temple Console reading. It stays until the check key again. Call on the main
/// thread.
pub fn show_temple(handle: &AppHandle, message: String, taken: temple::Taken) {
    put(
        handle,
        Report {
            message,
            temple: Some(taken),
            ..Report::default()
        },
    );
}

/// Takes the overlay off the screen before a screenshot, so the picture shows only the
/// game. Call on the main thread.
pub fn hide_for_screenshot(handle: &AppHandle) {
    close(handle);
}

/// Shows a price check's result, which closes by itself when the mouse moves away unless
/// `pinned`. Call on the main thread.
pub fn show_price_check(
    handle: &AppHandle,
    message: String,
    item: Option<String>,
    prices: Option<PriceCheck>,
    pinned: bool,
) {
    let mouse = game::cursor();
    // Next to the inventory or stash the item is in.
    let near = mouse.map_or(Near::Corner, |(mouse_x, _)| Near::Item { mouse_x });
    let presets = match item {
        Some(_) => handle.state::<App>().settings.lock().unwrap().presets.clone(),
        None => Vec::new(),
    };
    put(
        handle,
        Report {
            message,
            item,
            prices,
            presets,
            checked: true,
            near,
            ..Report::default()
        },
    );
    *handle.state::<App>().price_watch.lock().unwrap() =
        mouse.map(|from| Watch { from, pinned });
}

/// Whether the shown price check should close because the mouse moved away.
fn price_moved_away(handle: &AppHandle) -> bool {
    let watch = *handle.state::<App>().price_watch.lock().unwrap();
    match (watch, game::cursor()) {
        (Some(watch), Some(mouse)) => price_close::moved_away(&watch, mouse),
        _ => false,
    }
}

/// Whether a price check key was pressed again on the result it showed: the check key on
/// the same spot (it then opens the price check you can click), or the keep-open key on
/// its own result. Closes the shown result if so.
pub fn price_check_pressed_again(handle: &AppHandle, pinned_key: bool) -> bool {
    let watch = *handle.state::<App>().price_watch.lock().unwrap();
    let closes = match (watch, game::cursor()) {
        (Some(watch), Some(mouse)) => price_close::press_closes(&watch, mouse, pinned_key),
        _ => false,
    };
    if closes {
        close(handle);
    }
    closes
}

/// Which menu reading the overlay shows now, if it is on screen.
#[derive(Clone, Copy, PartialEq)]
pub enum Shown {
    Rewards,
    Favours,
    Temple,
}

pub fn menu_shown(handle: &AppHandle) -> Option<Shown> {
    let app = handle.state::<App>();
    if !app.wanted.load(Ordering::SeqCst) || !window(handle).is_visible().unwrap_or(false) {
        return None;
    }
    let report = app.report.lock().unwrap();
    if report.favours.is_some() {
        Some(Shown::Favours)
    } else if report.rewards.is_some() {
        Some(Shown::Rewards)
    } else if report.temple.is_some() {
        Some(Shown::Temple)
    } else {
        None
    }
}

/// The same key again closes what it opened, so one key opens and closes it (owner,
/// 2026-12-17). Call on the main thread.
pub fn close_shown(handle: &AppHandle) {
    close(handle);
}

/// Hides the overlay after a price check. Call on the main thread.
fn close(handle: &AppHandle) {
    let app = handle.state::<App>();
    *app.price_watch.lock().unwrap() = None;
    app.wanted.store(false, Ordering::SeqCst);
    update(handle);
}

/// Replaces the report and turns the overlay on. Call on the main thread.
fn put(handle: &AppHandle, report: Report) {
    let app = handle.state::<App>();
    // Anything new on the panel stops the price check's closing rule, and shows the short
    // key list.
    *app.price_watch.lock().unwrap() = None;
    app.all_keys.store(false, Ordering::SeqCst);
    *app.report.lock().unwrap() = report;
    app.wanted.store(true, Ordering::SeqCst);
    refresh(handle);
    update(handle);
}

/// The show-all-keys key: lists every hotkey in the overlay, or only the check key again.
/// Shows the overlay if it was hidden. Call on the main thread.
pub fn toggle_keys(handle: &AppHandle) {
    if !game::is_foreground() {
        return;
    }
    let app = handle.state::<App>();
    let visible = window(handle).is_visible().unwrap_or(false);
    let all = !(visible && app.all_keys.load(Ordering::SeqCst));
    app.all_keys.store(all, Ordering::SeqCst);
    // The list is a thing to read: no closing when the mouse moves.
    *app.price_watch.lock().unwrap() = None;
    app.wanted.store(true, Ordering::SeqCst);
    refresh(handle);
    update(handle);
}

pub fn toggle(handle: &AppHandle) {
    // Outside the game the overlay is hidden anyway, so leave its setting alone.
    if !game::is_foreground() {
        return;
    }
    let app = handle.state::<App>();
    *app.price_watch.lock().unwrap() = None;
    app.wanted.fetch_xor(true, Ordering::SeqCst);
    update(handle);
}
