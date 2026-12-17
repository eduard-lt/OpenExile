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

/// Some of the text that was read, to show why no reward line was found.
fn seen(lines: &[TextLine]) -> String {
    let mut text = String::new();
    for line in lines.iter().filter(|line| line.text.trim().len() > 2) {
        if text.chars().count() > 140 {
            text.push_str(" ...");
            break;
        }
        if !text.is_empty() {
            text.push_str(" | ");
        }
        text.push_str(line.text.trim());
    }
    text
}

/// One reading: picture, text, prices. The message, what the overlay lists and where.
fn run(handle: &AppHandle) -> (String, Option<RewardPrices>, Near) {
    match screen::read_game() {
        Ok(reading) => price(handle, &reading.area, &reading.lines),
        Err(reason) => (reason, None, Near::Corner),
    }
}

/// Whether the text read from the game has reward lines ("3x Regal Orb"), so the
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
) -> (String, Option<RewardPrices>, Near) {
    let near = menu(area, lines);
    let (message, prices) = price_lines(handle, lines);
    let near = if prices.is_some() { near } else { Near::Corner };
    (message, prices, near)
}

fn price_lines(handle: &AppHandle, lines: &[TextLine]) -> (String, Option<RewardPrices>) {
    let (league, items) = match economy_api::price_list(handle) {
        Ok(found) => found,
        Err(reason) => {
            // Still list what was read, without prices.
            let found = rewards::rewards(lines, &[]);
            if found.is_empty() {
                return (format!("No prices: {reason}"), None);
            }
            let prices = RewardPrices {
                league: String::new(),
                unit: "ex".into(),
                divine: None,
                rewards: found,
                fetched_at: None,
                note: Some(reason.clone()),
            };
            return (format!("Rewards read, but no prices: {reason}"), Some(prices));
        }
    };
    let mut found = rewards::rewards(lines, &items.data);
    if found.is_empty() {
        let text = seen(lines);
        let message = if text.is_empty() {
            "No text found on the screen. Open the Runeshape Combinations menu, then press \
             again."
                .to_string()
        } else {
            format!(
                "No reward lines (like \"3x Regal Orb\") found. Is the Runeshape \
                 Combinations menu open? Text seen: {text}"
            )
        };
        return (message, None);
    }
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
    let prices = RewardPrices {
        unit: economy::short_currency(&league.base),
        divine: league.divine.filter(|_| league.base != "Divine Orb"),
        league: league.name,
        rewards: found,
        fetched_at: Some(items.fetched_at),
        note: items.note,
    };
    (message, Some(prices))
}

/// Call on the main thread (the hotkey handler).
pub fn on_hotkey(handle: AppHandle) {
    // Outside the game, do nothing at all.
    if !game::is_foreground() {
        return;
    }
    // The key again closes the prices it showed.
    if overlay::menu_shown(&handle) == Some(overlay::Shown::Rewards) {
        overlay::close_shown(&handle);
        return;
    }
    // One reading at a time; shares the price check's guard.
    if handle.state::<App>().copying.swap(true, Ordering::SeqCst) {
        return;
    }
    // Our overlay must not be in the picture.
    overlay::hide_for_screenshot(&handle);
    thread::spawn(move || {
        thread::sleep(HIDE_WAIT);
        let (message, prices, near) = run(&handle);
        handle.state::<App>().copying.store(false, Ordering::SeqCst);
        let main = handle.clone();
        let shown = handle
            .run_on_main_thread(move || overlay::show_rewards(&main, message, prices, near));
        if let Err(error) = shown {
            eprintln!("could not update the overlay: {error}");
        }
    });
}
