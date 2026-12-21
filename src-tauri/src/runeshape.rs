//! The Runeshape prices key (owner's to-do, 2026-12-16; roadmap Part 4e): with the
//! Runeshape Combinations menu open, one key press takes one picture of the game, reads
//! the reward lines ("3x Regal Orb") and shows what each is worth in the overlay, the
//! most valuable marked. Nothing is sent to the game and nothing watches the screen: the
//! next reading is the next key press (docs/RULES.md).

use std::sync::atomic::Ordering;
use std::thread;
use std::time::Duration;

use tauri::{AppHandle, Manager};

use crate::overlay::RewardPrices;
use crate::placement::{self, Near, Rect};
use crate::rewards::{self, TextLine};
use crate::{economy, economy_api, game, overlay, screen, App};

/// Time for Windows to take our overlay off the screen before the picture.
pub const HIDE_WAIT: Duration = Duration::from_millis(150);

/// One reading: picture, text, prices. The message, what the overlay lists and where.
fn run(handle: &AppHandle, pointer: Option<(i32, i32)>) -> (String, Option<RewardPrices>, Near) {
    match screen::read_game() {
        Ok(reading) => price(handle, &reading.area, &reading.lines, pointer),
        Err(reason) => (reason, None, Near::Corner),
    }
}

/// Whether the text read from the game has stack, skill or support rows, so the
/// Runeshape Combinations menu is open.
pub fn has_rewards(lines: &[TextLine]) -> bool {
    lines.iter().any(|line| rewards::parse_line(&line.text).is_some())
}

/// The box around the reward lines on screen, for the overlay to sit next to the menu.
fn menu(area: &game::Area, lines: &[TextLine]) -> Near {
    let boxes = lines
        .iter()
        .filter(|line| rewards::parse_line(&line.text).is_some())
        .map(|line| Rect {
            x: area.x + line.x as i32,
            y: area.y + line.y as i32,
            width: line.width.max(0.0) as u32,
            height: line.height.max(0.0) as u32,
        });
    placement::around(boxes).map_or(Near::Corner, Near::Beside)
}

/// Prices the reward lines in text already read from the game.
pub fn price(
    handle: &AppHandle,
    area: &game::Area,
    lines: &[TextLine],
    pointer: Option<(i32, i32)>,
) -> (String, Option<RewardPrices>, Near) {
    let near = menu(area, lines);
    let (message, mut prices) = price_lines(handle, lines);
    let near = match (&mut prices, near) {
        (Some(prices), Near::Beside(menu)) => {
            // The window starts a little above the first line, so the first price tag,
            // centred on its line, is not cut off or pushed down out of line.
            let lead = (area.height / 24).max(24);
            let menu = Rect {
                y: menu.y - lead as i32,
                height: menu.height + lead,
                ..menu
            };
            prices.rows = rows(area, lines, &menu);
            if prices.rewards.iter().any(|r| r.gem.is_some() && r.total.is_none()) {
                let settings = handle.state::<App>().settings.lock().unwrap().clone();
                let keys = settings.hotkeys;
                let key = if keys.runeshape_prices.is_empty() {
                    format!("{} twice", crate::hotkeys::label(&keys.trade_search))
                } else {
                    crate::hotkeys::label(&keys.runeshape_prices)
                };
                let league = settings.trade.league.trim();
                let league = if league.is_empty() { prices.league.as_str() } else { league };
                let y = pointer.filter(|(x, y)| {
                    *x >= menu.x && *x <= menu.x + menu.width as i32
                        && *y >= menu.y && *y <= menu.y + menu.height as i32
                }).map(|(_, y)| (y - area.y) as f32);
                prices.note = Some(if !settings.trade.use_api {
                    "Enable trade searches for gem prices".into()
                } else if league.is_empty() {
                    "Select a trade league for gem prices".into()
                } else {
                    crate::runeshape_trade::check(&mut prices.rewards, league, y, &key)
                });
                // A trade ask in a different currency cannot be ranked against Scout.
                for reward in &mut prices.rewards {
                    reward.best = false;
                }
            }
            Near::Beside(menu)
        }
        _ => Near::Corner,
    };
    (message, prices, near)
}

/// How far below the top of the overlay window each reward line's middle is, in
/// physical pixels, in the order `rewards::rewards` lists them (top to bottom). The
/// overlay puts each price at the height of its line (owner, 2026-12-17).
fn rows(area: &game::Area, lines: &[TextLine], menu: &Rect) -> Vec<f64> {
    let mut middles: Vec<f64> = lines
        .iter()
        .filter(|line| rewards::parse_line(&line.text).is_some())
        .map(|line| {
            f64::from(area.y) + f64::from(line.y) + f64::from(line.height) / 2.0
                - f64::from(menu.y)
        })
        .collect();
    middles.sort_by(f64::total_cmp);
    middles
}

fn price_lines(handle: &AppHandle, lines: &[TextLine]) -> (String, Option<RewardPrices>) {
    if !has_rewards(lines) {
        return ("Couldn't read any Runeshape rewards. Make sure the rows are visible and press again.".into(), None);
    }
    let (league, items) = match economy_api::price_list(handle) {
        Ok(found) => found,
        Err(reason) => {
            // Still list what was read, without prices.
            let found = rewards::rewards(lines, &[]);
            let prices = RewardPrices {
                league: String::new(),
                unit: "ex".into(),
                divine: None,
                rewards: found,
                fetched_at: None,
                note: Some(reason.clone()),
                rows: Vec::new(),
            };
            return (format!("Rewards read, but no prices: {reason}"), Some(prices));
        }
    };
    let mut found = rewards::rewards(lines, &items.data);
    for reward in &mut found {
        reward.icon = reward
            .icon
            .take()
            .and_then(|url| economy_api::picture(handle, &url));
    }
    let message = match found.iter().find(|reward| reward.best) {
        Some(best) => format!(
            "{} rewards read. Most valuable: {}.",
            found.len(),
            best.item.as_deref().unwrap_or(&best.read)
        ),
        None => format!("{} rewards read; none has a market price.", found.len()),
    };
    let note = items.note.or_else(|| {
        found.iter().all(|reward| reward.total.is_none())
            .then(|| format!("{} rewards · no poe2scout prices", found.len()))
    });
    let prices = RewardPrices {
        unit: economy::short_currency(&league.base),
        divine: league.divine.filter(|_| league.base != "Divine Orb"),
        league: league.name,
        rewards: found,
        fetched_at: Some(items.fetched_at),
        note,
        rows: Vec::new(),
    };
    (message, Some(prices))
}

/// Call on the main thread (the hotkey handler).
pub fn on_hotkey(handle: AppHandle) {
    // Outside the game, do nothing at all.
    if !game::is_foreground() {
        return;
    }
    // The dedicated key rescans after scrolling. The general check key closes.
    let pointer = game::cursor();
    // One reading at a time; shares the price check's guard.
    if handle.state::<App>().copying.swap(true, Ordering::SeqCst) {
        return;
    }
    // Our overlay must not be in the picture.
    overlay::hide_for_screenshot(&handle);
    thread::spawn(move || {
        thread::sleep(HIDE_WAIT);
        let (message, prices, near) = run(&handle, pointer);
        handle.state::<App>().copying.store(false, Ordering::SeqCst);
        let main = handle.clone();
        let shown = handle
            .run_on_main_thread(move || overlay::show_rewards(&main, message, prices, near));
        if let Err(error) = shown {
            eprintln!("could not update the overlay: {error}");
        }
    });
}
