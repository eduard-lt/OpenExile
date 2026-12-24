//! The price check hotkey: one key press copies the hovered item once (the only thing
//! sent to the game) and makes a trade search from it. With the API on (the default), it
//! sends that search and one fetch of the cheapest listings, and shows them in the
//! overlay; the trade site opens in the browser only if the player asked for that too.
//! With the API off, the search goes inside a link that opens in the browser.
//!
//! The keep-open key opens the price check you can click instead (price_window.rs), where
//! the player turns modifiers on and off and searches again.
//!
//! With no item under the mouse, the check key looks at the open game window instead
//! (recognise.rs), and opens the quick menu (preset_list.rs) when it knows neither.

use std::sync::atomic::Ordering;
use std::thread;

use serde::Serialize;
use tauri::{AppHandle, Manager};

use crate::economy_api::{self, Help};
use crate::overlay::PriceCheck;
use crate::price_window::{self, Opened};
use crate::settings::Trade;
use crate::trade::{Listing, Search};
use crate::{
    favours, game, item_copy, links, overlay, preset_list, recognise, runeshape, screen, temple, trade,
    trade_api, App,
};

/// What one key press ends with, for the overlay.
struct Done {
    message: String,
    item: Option<String>,
    prices: Option<PriceCheck>,
}

/// The trade settings with the league to search in.
pub(crate) fn trade_settings(handle: &AppHandle) -> Trade {
    let mut trade = handle.state::<App>().settings.lock().unwrap().trade.clone();
    trade.league = if trade.use_api {
        trade_api::league_for(&trade.league)
    } else if trade.league.trim().is_empty() {
        // Link mode sends nothing, so it cannot ask which league is current.
        "Standard".into()
    } else {
        trade.league.trim().to_string()
    };
    trade
}

/// Notes about what the search left out, for the message.
fn left_out(search: &Search) -> String {
    let mut notes = match search.skipped {
        0 => String::new(),
        1 => " 1 modifier has no trade stat and was left out.".into(),
        n => format!(" {n} modifiers have no trade stat and were left out."),
    };
    // A magic or rare item found by its base alone can be worth far more than these
    // prices (owner's report, 2026-12-16).
    let searched = search
        .stats
        .iter()
        .any(|stat| stat.enabled && !stat.id.is_empty());
    if search.unique == Some(false) && !searched {
        notes.push_str(" Loose match: searched by base type only, no modifier was matched.");
    }
    notes
}

/// Why there is no search for the hovered item.
struct NoSearch {
    reason: String,
    /// The copied item, when there was one: the overlay can still judge a waystone or
    /// tablet the trade site does not know.
    item: Option<String>,
}

/// Copies the hovered item (the one thing sent to the game) and reads it, with the
/// player's listing choice from the settings.
fn copy_and_parse(handle: &AppHandle) -> Result<(String, Search, &'static str), NoSearch> {
    let (item, restored) = item_copy::copy().map_err(|reason| NoSearch {
        reason: reason.to_string(),
        item: None,
    })?;
    let clipboard = if restored {
        ""
    } else {
        " The previous clipboard could NOT be fully restored."
    };
    match trade::parse(&item, trade::index()) {
        Ok(mut search) => {
            search.filters.listing = handle
                .state::<App>()
                .settings
                .lock()
                .unwrap()
                .trade
                .listing
                .clone();
            Ok((item, search, clipboard))
        }
        Err(reason) => Err(NoSearch {
            reason: format!("No trade search: {reason}{clipboard}"),
            item: item.contains("Rarity: ").then_some(item),
        }),
    }
}

/// Prices a search: in link mode it opens the trade site; with the API it sends one
/// search and one fetch, never retried (docs/RULES.md). `extra` ends the message.
fn check(handle: &AppHandle, search: &Search, extra: &str) -> (String, Option<PriceCheck>) {
    let trade = trade_settings(handle);
    let query = trade::query(search);
    let skipped = left_out(search);

    if !trade.use_api {
        // Link mode: the app sends nothing; the trade site runs the search in the browser.
        let url = trade::link(&trade.league, &query);
        let what = format!("Trade search opened as a link in {}.", trade.league);
        return match links::open_in_browser(&url) {
            Ok(()) => (format!("{what}{skipped}{extra}"), None),
            Err(reason) => (format!("{reason}{extra}"), None),
        };
    }

    let found = match trade_api::search(&trade.league, &query) {
        Ok(found) => found,
        Err(reason) => {
            if trade.open_browser {
                let _ = links::open_in_browser(&trade::link(&trade.league, &query));
                return (format!("Opened as a link instead: {reason}.{extra}"), None);
            }
            if let Some(prices) = exchange_only(handle, search, &trade) {
                let message = format!("Exchange price only. Trade site: {reason}.{extra}");
                return (message, Some(prices));
            }
            return (format!("Price check failed: {reason}.{extra}"), None);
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
        if let Some(prices) = exchange_only(handle, search, &trade) {
            let message = format!(
                "Exchange price only: no trade site listings in {}.{skipped}{opened}{extra}",
                trade.league
            );
            return (message, Some(prices));
        }
        let message = format!(
            "Price check: nothing listed in {}.{skipped}{opened}{extra}",
            trade.league
        );
        return (message, None);
    }
    match trade_api::fetch(&found) {
        Ok(listings) => {
            let market = market(handle, search, &listings);
            let currencies: Vec<&str> = listings.iter().map(|l| l.currency.as_str()).collect();
            let rates = economy_api::rates(handle, &currencies, &trade.list_in);
            let currency = is_currency(search);
            let warning = if currency {
                currency_warning(
                    market.as_ref().and_then(|help| help.market),
                    market.as_ref().and_then(|help| help.asked),
                )
            } else {
                ""
            };
            let message = format!(
                "Price check: {} found in {}.{warning}{skipped}{opened}{extra}",
                found.total, trade.league
            );
            let prices = PriceCheck {
                league: trade.league.clone(),
                total: found.total,
                listings,
                market,
                rates,
                currency,
            };
            (message, Some(prices))
        }
        Err(reason) => (
            format!(
                "Price check: {} found, but the listings could not be read: {reason}.{opened}{extra}",
                found.total
            ),
            exchange_only(handle, search, &trade),
        ),
    }
}

/// Currency without trade listings: the exchange price alone still answers the question.
/// `None` for other items, or when poe2scout has no price.
fn exchange_only(handle: &AppHandle, search: &Search, trade: &Trade) -> Option<PriceCheck> {
    if !is_currency(search) {
        return None;
    }
    let market = market(handle, search, &[])?;
    Some(PriceCheck {
        league: trade.league.clone(),
        total: 0,
        listings: Vec::new(),
        market: Some(market),
        rates: economy_api::rates(handle, &[], &trade.list_in),
        currency: true,
    })
}

/// The quick price check (Ctrl+D) for the overlay. `None` when no item was under the
/// mouse, so the check key reads the open menu instead.
fn run(handle: &AppHandle) -> Option<Done> {
    let (item, search, clipboard) = match copy_and_parse(handle) {
        Ok(parsed) => parsed,
        Err(failed) if failed.reason == item_copy::NOTHING_COPIED => return None,
        Err(failed) => {
            return Some(Done {
                message: failed.reason,
                item: failed.item,
                prices: None,
            })
        }
    };
    let (message, prices) = check(handle, &search, clipboard);
    Some(Done {
        message,
        item: Some(item),
        prices,
    })
}

/// The check key with no item under the mouse: one picture of the game, then the help for
/// the game window that is open (recognise.rs), or the quick menu when it is none of them
/// (owner, 2026-12-23). Off the main thread; the overlay must already be hidden. Gives what
/// to run on the main thread.
fn read_menu(handle: &AppHandle) -> Box<dyn FnOnce() + Send> {
    let main = handle.clone();
    let reading = match screen::read_game() {
        Ok(reading) => reading,
        Err(reason) => return Box::new(move || overlay::show(&main, reason, None)),
    };
    let area = reading.area;
    match recognise::screen(&reading.lines) {
        recognise::Screen::Runeshape => {
            let (message, prices, near) =
                runeshape::price(handle, &area, &reading.lines, game::cursor());
            Box::new(move || overlay::show_rewards(&main, message, prices, near))
        }
        recognise::Screen::Favours => match favours::scan(handle, reading.shot, &reading.lines) {
            Some((message, scan)) => {
                let near = favours::grid_box(&area, scan.as_ref());
                Box::new(move || favours::show(&main, message, scan, near))
            }
            None => Box::new(move || preset_list::open_from_check(&main)),
        },
        recognise::Screen::Temple => {
            let taken = temple::scan(reading.shot, &reading.lines);
            Box::new(move || temple::show(&main, taken))
        }
        recognise::Screen::Unknown => Box::new(move || preset_list::open_from_check(&main)),
    }
}

/// The item's name as copied: the lines after "Rarity:", joined.
fn title(item: &str) -> String {
    let header = item.replace('\r', "");
    let header = header.split("--------").next().unwrap_or_default();
    header
        .lines()
        .map(str::trim)
        .filter(|line| {
            !line.is_empty() && !line.starts_with("Item Class: ") && !line.starts_with("Rarity: ")
        })
        .collect::<Vec<_>>()
        .join(", ")
}

/// The price check you can click (the check key again, or its own key): copies and checks like the quick one, then
/// opens the window with the item's modifiers. An item that cannot be read goes to the
/// overlay as a message instead.
fn run_window(handle: &AppHandle) -> Result<Opened, String> {
    let (item, search, clipboard) = copy_and_parse(handle).map_err(|failed| failed.reason)?;
    let api = trade_settings(handle).use_api;
    // In link mode the first search waits for the player's click, so the browser does
    // not open before the modifiers are chosen.
    let (message, prices) = if api {
        check(handle, &search, clipboard)
    } else {
        (
            format!("Choose the modifiers, then open the search on the trade site.{clipboard}"),
            None,
        )
    };
    Ok(Opened {
        title: title(&item),
        search,
        message,
        prices,
        api,
    })
}

/// Currency and other stackables bought in the in-game Currency Exchange (not gems, which
/// are searched like gear).
fn is_currency(search: &Search) -> bool {
    search.unique.is_none()
        && !search
            .info
            .item_class
            .as_deref()
            .is_some_and(|class| class.ends_with("Gems"))
}

/// poe2scout's market price for a unique or a currency, next to the listings, compared
/// with the cheapest listing (a stack's listed price is per item, as the stash sets it).
/// Rares and other gear have no market price.
fn market(handle: &AppHandle, search: &Search, listings: &[Listing]) -> Option<Help> {
    let cheapest = listings
        .first()
        .map(|listing| (listing.amount, listing.currency.as_str()));
    match (&search.unique, &search.name) {
        (Some(true), Some(name)) => Some(economy_api::help(handle, name, cheapest, 1.0)),
        (None, _) => Some(economy_api::help(handle, &search.base, cheapest, 1.0)),
        _ => None,
    }
    // An item poe2scout does not know is not worth a line.
    .filter(|help| help.market.is_some())
}

/// For currency the in-game Currency Exchange is the real market, and the trade site's
/// cheapest single listings are often stale or bait (owner's report, 2026-12-17: an
/// Incurable Hide showed 1 ex while the exchange paid 15.6 chaos). Both prices are in the
/// base currency, when known.
fn currency_warning(market: Option<f64>, cheapest: Option<f64>) -> &'static str {
    match (market, cheapest) {
        (Some(market), Some(cheapest)) if cheapest < market / 2.0 => {
            " The cheapest listings are far under the exchange price: for currency, go by \
             the exchange price below."
        }
        (Some(_), _) => "",
        (None, _) => {
            " Exchange price unknown: trade site listings for currency can be far under \
             the in-game Currency Exchange. Check the exchange before selling."
        }
    }
}

/// `pinned`: the keep-open key, which opens the price check you can click. The check key
/// (`pinned` false) prices the hovered item; pressed again on the same item it opens the
/// price check you can click; with no item under the mouse it reads the open Runeshape or
/// Ritual Favours menu, or opens the quick menu. Each press sends at most one Ctrl+C and
/// takes at most one picture (docs/RULES.md). Call on the main thread (the hotkey handler).
pub fn on_hotkey(handle: AppHandle, pinned: bool) {
    // Either key again, while the price check you can click is open, closes it: one key
    // opens and closes (owner, 2026-12-17).
    if price_window::is_open(&handle) && (pinned || price_window::has_focus(&handle)) {
        price_window::close(&handle, true);
        return;
    }
    // The same for the quick menu.
    if !pinned && preset_list::is_open(&handle) {
        preset_list::close(&handle, true);
        return;
    }
    // Outside the game, do nothing at all.
    // Shares the item copy's guard, so F7 and this key never copy at the same time.
    if !game::is_foreground() {
        return;
    }
    // The check key again while Runeshape or Favours prices are shown closes them.
    if !pinned && overlay::menu_shown(&handle).is_some() {
        overlay::close_shown(&handle);
        return;
    }
    // The check key again on the item just checked: the price check you can click, for
    // the same item. The keep-open key again on its pinned result closes it.
    let mut pinned = pinned;
    if overlay::price_check_pressed_again(&handle, pinned) {
        if pinned {
            return;
        }
        pinned = true;
    }
    if handle.state::<App>().copying.swap(true, Ordering::SeqCst) {
        return;
    }
    // Copying and the request must not block the main thread.
    thread::spawn(move || {
        let main = handle.clone();
        let shown: Box<dyn FnOnce() + Send> = if pinned {
            match run_window(&handle) {
                Ok(opened) => Box::new(move || price_window::open(&main, opened)),
                Err(message) => Box::new(move || overlay::show(&main, message, None)),
            }
        } else {
            match run(&handle) {
                Some(done) => Box::new(move || {
                    overlay::show_price_check(&main, done.message, done.item, done.prices, false)
                }),
                None => {
                    // Our overlay and old frames must not be in the picture.
                    let hide = main.clone();
                    let _ = handle.run_on_main_thread(move || overlay::hide_for_screenshot(&hide));
                    thread::sleep(runeshape::HIDE_WAIT);
                    read_menu(&handle)
                }
            }
        };
        handle.state::<App>().copying.store(false, Ordering::SeqCst);
        if let Err(error) = handle.run_on_main_thread(shown) {
            eprintln!("could not update the overlay: {error}");
        }
    });
}

/// What Search in the price check window ends with. Mirrors `Checked` in
/// src/price-check.ts.
#[derive(Serialize)]
pub struct Checked {
    message: String,
    prices: Option<PriceCheck>,
}

/// Search in the price check window: one search and one fetch for the modifiers and
/// filters the player chose, like one key press (docs/RULES.md).
#[tauri::command]
pub async fn price_check_search(handle: AppHandle, search: Search) -> Result<Checked, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let (message, prices) = check(&handle, &search, "");
        Checked { message, prices }
    })
    .await
    .map_err(|error| error.to_string())
}

/// Open on trade site in the price check window: the search goes in a link, so the app
/// sends nothing; the browser runs it.
#[tauri::command]
pub fn price_check_open_site(handle: AppHandle, search: Search) -> Result<(), String> {
    let trade = trade_settings(&handle);
    links::open_in_browser(&trade::link(&trade.league, &trade::query(&search)))
}

/// Wiki or poe2db in the price check window: the item's page, by its unique name or its
/// base type. Only these two sites; the page sends the name, not a link.
#[tauri::command]
pub fn price_check_open_page(site: String, name: String) -> Result<(), String> {
    links::open_in_browser(&page_link(&site, &name)?)
}

fn page_link(site: &str, name: &str) -> Result<String, String> {
    let page = trade::encode(&name.trim().replace(' ', "_"));
    if page.is_empty() {
        return Err("The item has no name to look up.".into());
    }
    match site {
        "wiki" => Ok(format!("https://www.poe2wiki.net/wiki/{page}")),
        "poe2db" => Ok(format!("https://poe2db.tw/us/{page}")),
        _ => Err("Unknown site.".into()),
    }
}

/// The trade site's leagues, for the Settings page. Only on the player's click.
#[tauri::command]
pub async fn trade_leagues() -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(trade_api::leagues)
        .await
        .map_err(|error| error.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn currency_far_under_the_exchange_price_is_called_out() {
        // 1 ex listed against an exchange price of about 120 ex.
        assert!(currency_warning(Some(120.0), Some(1.0)).contains("far under"));
        assert_eq!(currency_warning(Some(120.0), Some(100.0)), "");
        assert_eq!(currency_warning(Some(120.0), None), "");
        assert!(currency_warning(None, Some(1.0)).contains("Exchange price unknown"));
    }

    #[test]
    fn item_pages_use_underscores_and_only_known_sites() {
        assert_eq!(
            page_link("wiki", "Prospero's Coin").unwrap(),
            "https://www.poe2wiki.net/wiki/Prospero%27s_Coin"
        );
        assert_eq!(
            page_link("poe2db", "Chain Mail").unwrap(),
            "https://poe2db.tw/us/Chain_Mail"
        );
        assert!(page_link("elsewhere", "Chain Mail").is_err());
        assert!(page_link("wiki", "  ").is_err());
    }

    #[test]
    fn the_title_is_the_name_lines() {
        let item = "Item Class: Body Armours\r\nRarity: Rare\r\nDoom Shell\r\nChain Mail\r\n--------\r\nArmour: 120\r\n";
        assert_eq!(title(item), "Doom Shell, Chain Mail");
    }
}
