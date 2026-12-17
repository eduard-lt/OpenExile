//! The Ritual Favours key (owner's to-do, 2026-12-16; roadmap Part 4f): with the Favours
//! window open, one key press takes one picture of the game, finds the 12 by 10 grid,
//! names the items on it by comparing their pictures with poe2scout's item pictures, and
//! frames the valuable ones over the game with their price. A favour the mouse is over
//! also gets its value per 1,000 Tribute when its description shows its Tribute price.
//!
//! Nothing is sent to the game and nothing watches the screen: the next reading is the
//! next key press (docs/RULES.md). The frames go away after two minutes, with the overlay,
//! or when the game is not the active window.

use std::sync::atomic::Ordering;
use std::sync::Mutex;
use std::thread;
use std::time::{Duration, Instant};

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, WebviewWindow};

use crate::economy::{self, ScoutAnyItem};
use crate::ritual::{self, Picture, WatchItem};
use crate::placement::{Near, Rect};
use crate::rewards::TextLine;
use crate::screen::Shot;
use crate::{economy_api, game, game_active, overlay, screen, App};

/// Time for Windows to take our overlay and frames off the screen before the picture.
pub const HIDE_WAIT: Duration = Duration::from_millis(150);

/// How long the frames stay over the game: the window may be closed by then.
const FRAMES_FOR: Duration = Duration::from_secs(120);

/// Pictures fetched at once the first time (then they are on disk).
const FETCHERS: usize = 6;

/// What the app keeps about the frames window.
#[derive(Default)]
pub struct FramesState {
    /// When the shown frames were made; `None` when there are none.
    since: Mutex<Option<Instant>>,
}

/// One item named on the grid. Mirrors `Favour` in src/ritual.ts.
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Favour {
    pub name: String,
    /// Price in the league's base currency; `None` when poe2scout has none.
    pub price: Option<f64>,
    pub column: usize,
    pub row: usize,
    pub columns: usize,
    pub rows: usize,
    /// Worth the highlight price or more, or on the player's watch list.
    pub valuable: bool,
    /// On the player's own watch list.
    pub watched: bool,
    /// The most valuable item on the grid.
    pub best: bool,
    /// Another item looked almost as alike (the mirrored Dextral and Sinistral Omens).
    pub unsure: bool,
    pub icon: Option<String>,
}

/// The favour under the mouse, read from its description.
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Hovered {
    pub name: String,
    pub price: Option<f64>,
    /// Its Tribute price, as the description shows it.
    pub cost: Option<u32>,
}

/// One reading of the Favours window. Mirrors `FavourScan` in src/ritual.ts.
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FavourScan {
    pub league: String,
    pub unit: String,
    pub divine: Option<f64>,
    /// The Tribute the player has.
    pub tribute: Option<u32>,
    /// Most valuable first.
    pub favours: Vec<Favour>,
    /// Items on the grid we could not name (cheap uniques, or a picture we lack).
    pub unnamed: usize,
    pub hovered: Option<Hovered>,
    /// The highlight price in the base currency.
    pub highlight_above: f64,
    /// The grid in game pixels from the game's top-left corner: x, y, cell size.
    pub grid: (f64, f64, f64),
    pub fetched_at: Option<u64>,
    pub note: Option<String>,
}

/// Downloads (or reads from disk) the candidates' pictures, a few at a time.
fn pictures(handle: &AppHandle, items: &[&ScoutAnyItem]) -> Vec<Option<ritual::Decoded>> {
    let urls: Vec<Option<String>> = items.iter().map(|item| item.icon_url.clone()).collect();
    let mut found: Vec<Option<ritual::Decoded>> = (0..urls.len()).map(|_| None).collect();
    let chunk = urls.len().div_ceil(FETCHERS).max(1);
    thread::scope(|scope| {
        for (urls, out) in urls.chunks(chunk).zip(found.chunks_mut(chunk)) {
            let handle = handle.clone();
            scope.spawn(move || {
                for (url, slot) in urls.iter().zip(out.iter_mut()) {
                    *slot = url
                        .as_deref()
                        .and_then(|url| economy_api::picture_file(&handle, url))
                        .and_then(|bytes| ritual::decode(&bytes));
                }
            });
        }
    });
    found
}

/// One reading: picture, text, grid, names, prices. The message, what to show and where.
fn run(handle: &AppHandle) -> (String, Option<FavourScan>, Near) {
    let reading = match screen::read_game() {
        Ok(reading) => reading,
        Err(reason) => return (reason, None, Near::Corner),
    };
    let area = reading.area;
    match scan(handle, reading.shot, &reading.lines) {
        Some((message, scan)) => {
            let near = grid_box(&area, scan.as_ref());
            (message, scan, near)
        }
        None => (
            "No Tribute line found. Open the Ritual Favours window (at a Ritual altar), then \
             press again."
                .into(),
            None,
            Near::Corner,
        ),
    }
}

/// The Favours grid on screen, for the overlay to sit next to it.
pub fn grid_box(area: &game::Area, scan: Option<&FavourScan>) -> Near {
    let Some(scan) = scan else {
        return Near::Corner;
    };
    let (x, y, cell) = scan.grid;
    Near::Beside(Rect {
        x: area.x + x as i32,
        y: area.y + y as i32,
        width: (cell * ritual::COLUMNS as f64) as u32,
        height: (cell * ritual::ROWS as f64) as u32,
    })
}

/// Reads the Favours window from a picture and its text. `None` when the text has no
/// Tribute line, so the Favours window is not open.
pub fn scan(
    handle: &AppHandle,
    shot: Shot,
    lines: &[TextLine],
) -> Option<(String, Option<FavourScan>)> {
    // Text boxes come in game pixels; the grid is found on the picture's pixels.
    let scale = shot.scale;
    let on_picture: Vec<_> = lines
        .iter()
        .cloned()
        .map(|mut line| {
            line.x = (f64::from(line.x) * scale) as f32;
            line.y = (f64::from(line.y) * scale) as f32;
            line.width = (f64::from(line.width) * scale) as f32;
            line.height = (f64::from(line.height) * scale) as f32;
            line
        })
        .collect();
    let (header, tribute) = ritual::tribute(&on_picture)?;
    let picture = Picture {
        width: shot.width as usize,
        height: shot.height as usize,
        pixels: &shot.pixels,
    };
    let guess = ritual::CELL_PER_HEIGHT * f64::from(shot.height);
    let Some(grid) = ritual::find_grid(&picture, &on_picture, guess) else {
        return Some((
            format!(
                "Found the Tribute ({tribute}) but not the Favours grid. Is something over \
                 the window?"
            ),
            None,
        ));
    };
    let full = ritual::occupied(&picture, &grid);
    let (league, items) = match economy_api::price_list(handle) {
        Ok(found) => found,
        Err(reason) => return Some((format!("No prices, so nothing to compare: {reason}"), None)),
    };
    let base_divine = league.divine.filter(|_| league.base != "Divine Orb");
    let (highlight_above, watched) = {
        let ritual = handle
            .state::<App>()
            .settings
            .lock()
            .unwrap()
            .ritual
            .clone();
        (
            ritual.highlight_above * base_divine.unwrap_or(1.0),
            ritual.watched,
        )
    };
    let wanted = ritual::candidates(&items.data, highlight_above, &watched);
    let decoded = pictures(handle, &wanted);
    let omen_widths: Vec<usize> = wanted
        .iter()
        .zip(&decoded)
        .filter(|(item, _)| ritual::is_omen(item))
        .filter_map(|(_, picture)| picture.as_ref().map(|p| p.width))
        .collect();
    let all_widths: Vec<usize> = decoded.iter().flatten().map(|p| p.width).collect();
    let Some(unit) = ritual::unit(&omen_widths, &all_widths) else {
        return Some((
            "Could not get any item pictures to compare with.".into(),
            None,
        ));
    };
    let icons: Vec<_> = decoded
        .iter()
        .map(|picture| picture.as_ref().and_then(|p| ritual::icon(p, unit)))
        .collect();
    drop(decoded);
    let found = ritual::identify(&picture, &grid, &full, &icons);
    let unnamed = ritual::unnamed(&full, &found);
    let hovered = ritual::named(&on_picture[header + 1..], &wanted).map(|item| Hovered {
        name: ritual::display_name(item).to_string(),
        price: Some(item.current_price).filter(|p| *p > 0.0),
        cost: ritual::hovered_cost(&on_picture, header),
    });
    // The picture is no longer needed.
    drop(shot);

    let mut favours: Vec<Favour> = found
        .iter()
        .map(|spot| {
            let item = wanted[spot.item];
            let price = Some(item.current_price).filter(|p| *p > 0.0);
            let is_watched = ritual::is_watched(item, &watched);
            Favour {
                name: ritual::display_name(item).to_string(),
                price,
                column: spot.column,
                row: spot.row,
                columns: spot.columns,
                rows: spot.rows,
                valuable: is_watched || price.is_some_and(|p| p >= highlight_above),
                watched: is_watched,
                best: false,
                unsure: spot.unsure,
                icon: item
                    .icon_url
                    .as_deref()
                    .and_then(|url| economy_api::picture(handle, url)),
            }
        })
        .collect();
    favours.sort_by(|a, b| b.price.unwrap_or(0.0).total_cmp(&a.price.unwrap_or(0.0)));
    if let Some(first) = favours.first_mut().filter(|f| f.price.is_some()) {
        first.best = true;
    }
    let message = match favours.first() {
        Some(best) if best.valuable => {
            let mut text = format!("Most valuable favour: {}.", best.name);
            let mine: Vec<&str> = favours
                .iter()
                .filter(|f| f.watched)
                .map(|f| f.name.as_str())
                .collect();
            if !mine.is_empty() {
                text.push_str(&format!(" On your watch list: {}.", mine.join(", ")));
            }
            text
        }
        Some(_) => "Nothing on the grid reaches your highlight price.".to_string(),
        None if unnamed > 0 => "No Omen or valuable unique recognised on the grid.".to_string(),
        None => "The Favours grid is empty.".to_string(),
    };
    let back = |value: f64| value / scale;
    let scan = FavourScan {
        unit: economy::short_currency(&league.base),
        divine: base_divine,
        league: league.name,
        tribute: Some(tribute),
        favours,
        unnamed,
        hovered,
        highlight_above,
        grid: (back(grid.x), back(grid.y), back(grid.cell)),
        fetched_at: Some(items.fetched_at),
        note: items.note,
    };
    Some((message, Some(scan)))
}

/// Shows a reading in the overlay and its frames over the grid for two minutes. Call on
/// the main thread.
pub fn show(handle: &AppHandle, message: String, scan: Option<FavourScan>, near: Near) {
    *handle.state::<App>().favours.since.lock().unwrap() = scan.as_ref().map(|_| Instant::now());
    overlay::show_favours(handle, message, scan, near);
}

/// Call on the main thread (the hotkey handler).
pub fn on_hotkey(handle: AppHandle) {
    // Outside the game, do nothing at all.
    if !game::is_foreground() {
        return;
    }
    // The key again closes the list and the frames it showed.
    if overlay::menu_shown(&handle) == Some(overlay::Shown::Favours) {
        overlay::close_shown(&handle);
        return;
    }
    // One reading at a time; shares the price check's guard.
    if handle.state::<App>().copying.swap(true, Ordering::SeqCst) {
        return;
    }
    // Our overlay and the old frames must not be in the picture.
    overlay::hide_for_screenshot(&handle);
    thread::spawn(move || {
        thread::sleep(HIDE_WAIT);
        let (message, scan, near) = run(&handle);
        handle.state::<App>().copying.store(false, Ordering::SeqCst);
        let main = handle.clone();
        let shown = handle.run_on_main_thread(move || show(&main, message, scan, near));
        if let Err(error) = shown {
            eprintln!("could not update the overlay: {error}");
        }
    });
}

/// The frames window; `None` while the app is still building its windows (the overlay's
/// page can ask for an update before this window exists).
fn window(handle: &AppHandle) -> Option<WebviewWindow> {
    handle.get_webview_window("favours")
}

/// Lets every click pass through to the game.
pub fn make_click_through(handle: &AppHandle) -> tauri::Result<()> {
    match window(handle) {
        Some(window) => window.set_ignore_cursor_events(true),
        None => Ok(()),
    }
}

/// The scan the frames show, if they should be on screen now.
fn wanted(handle: &AppHandle) -> Option<FavourScan> {
    let app = handle.state::<App>();
    let since = (*app.favours.since.lock().unwrap())?;
    if since.elapsed() > FRAMES_FOR || !app.wanted.load(Ordering::SeqCst) || !game_active(handle) {
        return None;
    }
    let scan = app.report.lock().unwrap().favours.clone();
    scan
}

/// Whether the frames window shows something it should not, or the other way round.
pub fn out_of_date(handle: &AppHandle) -> bool {
    let Some(window) = window(handle) else {
        return false;
    };
    window.is_visible().unwrap_or(false) != wanted(handle).is_some()
}

/// Shows the frames over the grid, or hides them. Call on the main thread.
pub fn update(handle: &AppHandle) {
    let Some(window) = window(handle) else {
        return;
    };
    let result = match wanted(handle).zip(game::area()) {
        Some((scan, area)) => {
            let (x, y, cell) = scan.grid;
            let position =
                PhysicalPosition::new(area.x + x.round() as i32, area.y + y.round() as i32);
            let size = PhysicalSize::new(
                (cell * ritual::COLUMNS as f64).round() as u32,
                (cell * ritual::ROWS as f64).round() as u32,
            );
            let _ = handle.emit_to("favours", "favours://scan", &scan);
            window
                .set_position(position)
                .and_then(|()| window.set_size(size))
                // Moving to a monitor with other scaling can resize the window.
                .and_then(|()| window.set_position(position))
                .and_then(|()| window.set_size(size))
                .and_then(|()| window.show())
                .and_then(|()| window.set_always_on_top(true))
        }
        None => window.hide(),
    };
    if let Err(error) = result {
        eprintln!("could not update the favour frames: {error}");
    }
}

/// What the frames page shows when it starts.
#[tauri::command]
pub fn current_favours(handle: AppHandle) -> Option<FavourScan> {
    wanted(&handle)
}

/// What the Ritual page lists. Mirrors `RitualWatch` in src/ritual.ts.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RitualWatch {
    pub league: String,
    pub unit: String,
    pub divine: Option<f64>,
    pub items: Vec<WatchItem>,
    pub fetched_at: u64,
    pub note: Option<String>,
}

fn watch(handle: &AppHandle) -> Result<RitualWatch, String> {
    let (league, items) = economy_api::price_list(handle)?;
    let watched = handle
        .state::<App>()
        .settings
        .lock()
        .unwrap()
        .ritual
        .watched
        .clone();
    let mut list = ritual::watch_list(&items.data, &watched);
    for item in &mut list {
        item.icon = item
            .icon_url
            .as_deref()
            .and_then(|url| economy_api::picture(handle, url));
    }
    Ok(RitualWatch {
        unit: economy::short_currency(&league.base),
        divine: league.divine.filter(|_| league.base != "Divine Orb"),
        league: league.name,
        items: list,
        fetched_at: items.fetched_at,
        note: items.note,
    })
}

/// The Ritual page: every Omen, An Audience with the King and the top uniques with
/// today's price. Two poe2scout requests at most (cached).
#[tauri::command]
pub async fn ritual_watch(handle: AppHandle) -> Result<RitualWatch, String> {
    economy_api::blocking(move || watch(&handle)).await
}
