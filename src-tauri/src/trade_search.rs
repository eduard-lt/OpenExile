//! The price check hotkey: one key press copies the hovered item once (the only thing
//! sent to the game) and makes a trade search from it. With the API on (the default), it
//! sends that search and one fetch of the cheapest listings, and shows them in the
//! overlay; the trade site opens in the browser only if the player asked for that too.
//! With the API off, the search goes inside a link that opens in the browser.

use std::sync::atomic::Ordering;
use std::thread;

use tauri::{AppHandle, Manager};

use crate::economy_api::{self, Help};
use crate::overlay::PriceCheck;
use crate::trade::{Listing, Search};
use crate::{game, item_copy, links, overlay, trade, trade_api, App};

/// What one key press ends with, for the overlay.
struct Done {
    message: String,
    item: Option<String>,
    prices: Option<PriceCheck>,
}

impl Done {
    fn text(message: String) -> Self {
        Self {
            message,
            item: None,
            prices: None,
        }
    }
}

fn run(handle: &AppHandle) -> Done {
    let (item, restored) = match item_copy::copy() {
        Ok(copied) => copied,
        Err(reason) => return Done::text(reason.to_string()),
    };
    let clipboard = if restored {
        ""
    } else {
        " The previous clipboard could NOT be fully restored."
    };
    let search = match trade::parse(&item, trade::index()) {
        Ok(search) => search,
        Err(reason) => return Done::text(format!("No trade search: {reason}{clipboard}")),
    };
    let mut trade = handle.state::<App>().settings.lock().unwrap().trade.clone();
    trade.league = if trade.use_api {
        trade_api::league_for(&trade.league)
    } else if trade.league.trim().is_empty() {
        // Link mode sends nothing, so it cannot ask which league is current.
        "Standard".into()
    } else {
        trade.league.trim().to_string()
    };
    let query = trade::query(&search);
    let mut skipped = match search.skipped {
        0 => String::new(),
        1 => " 1 modifier has no trade stat and was left out.".into(),
        n => format!(" {n} modifiers have no trade stat and were left out."),
    };
    // A magic or rare item found by its base alone can be worth far more than these
    // prices (owner's report, 2026-12-16).
    if search.unique == Some(false) && search.stats.is_empty() {
        skipped.push_str(" Loose match: searched by base type only, no modifier was matched.");
    }

    if !trade.use_api {
        // Link mode: the app sends nothing; the trade site runs the search in the browser.
        let url = trade::link(&trade.league, &query);
        let what = format!("Trade search opened as a link in {}.", trade.league);
        return match links::open_in_browser(&url) {
            Ok(()) => Done::text(format!("{what}{skipped}{clipboard}")),
            Err(reason) => Done::text(format!("{reason}{clipboard}")),
        };
    }

    // One search and one fetch per press, never retried (docs/RULES.md).
    let found = match trade_api::search(&trade.league, &query) {
        Ok(found) => found,
        Err(reason) => {
            if trade.open_browser {
                let _ = links::open_in_browser(&trade::link(&trade.league, &query));
                return Done::text(format!("Opened as a link instead: {reason}.{clipboard}"));
            }
            return Done::text(format!("Price check failed: {reason}.{clipboard}"));
        }
    };
    let opened = if trade.open_browser {
        match links::open_in_browser(&trade::result_page(&trade.league, &found.id)) {
            Ok(()) => " Opened on the trade site too.".to_string(),
            Err(reason) => format!(" {reason}"),
        }
    } else {
        String::new()
    };
    if found.total == 0 {
        return Done {
            message: format!(
                "Price check: nothing listed in {}.{skipped}{opened}{clipboard}",
                trade.league
            ),
            item: Some(item),
            prices: None,
        };
    }
    match trade_api::fetch(&found) {
        Ok(listings) => {
            let market = market(handle, &search, &listings);
            Done {
                message: format!(
                    "Price check: {} found in {}.{skipped}{opened}{clipboard}",
                    found.total, trade.league
                ),
                item: Some(item),
                prices: Some(PriceCheck {
                    league: trade.league.clone(),
                    total: found.total,
                    listings,
                    market,
                }),
            }
        }
        Err(reason) => Done {
            message: format!(
                "Price check: {} found, but the listings could not be read: {reason}.{opened}{clipboard}",
                found.total
            ),
            item: Some(item),
            prices: None,
        },
    }
}

/// poe2scout's market price for a unique or a currency, next to the listings. Uniques are
/// compared with the cheapest listing; stacks of currency are not, since a stack's price
/// can be for the whole stack. Rares and other gear have no market price.
fn market(handle: &AppHandle, search: &Search, listings: &[Listing]) -> Option<Help> {
    match (&search.unique, &search.name) {
        (Some(true), Some(name)) => {
            let cheapest = listings
                .first()
                .map(|listing| (listing.amount, listing.currency.as_str()));
            Some(economy_api::help(handle, name, cheapest, 1.0))
        }
        (None, _) => Some(economy_api::help(handle, &search.base, None, 1.0)),
        _ => None,
    }
    // An item poe2scout does not know is not worth a line.
    .filter(|help| help.market.is_some())
}

/// `pinned`: the keep-open key, whose result stays until pressed again. Call on the main
/// thread (the hotkey handler).
pub fn on_hotkey(handle: AppHandle, pinned: bool) {
    // Outside the game, do nothing at all.
    // Shares the item copy's guard, so F7 and this key never copy at the same time.
    if !game::is_foreground() {
        return;
    }
    // Pressing again where the result showed closes it; nothing is sent to the game.
    if overlay::close_price_check_on_press(&handle, pinned) {
        return;
    }
    if handle.state::<App>().copying.swap(true, Ordering::SeqCst) {
        return;
    }
    // Copying and the request must not block the main thread.
    thread::spawn(move || {
        let done = run(&handle);
        handle.state::<App>().copying.store(false, Ordering::SeqCst);
        let main = handle.clone();
        let shown =
            move || overlay::show_price_check(&main, done.message, done.item, done.prices, pinned);
        if let Err(error) = handle.run_on_main_thread(shown) {
            eprintln!("could not update the overlay: {error}");
        }
    });
}

/// The trade site's leagues, for the Settings page. Only on the player's click.
#[tauri::command]
pub async fn trade_leagues() -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(trade_api::leagues)
        .await
        .map_err(|error| error.to_string())?
}
