//! The My listings page (roadmap Part 4c): what the player has listed on the trade site,
//! found by their account name, with today's price next to each item. Only on the
//! player's click: Refresh sends one search and one fetch, "Show 10 more" one fetch;
//! never retried, never on a timer (docs/RULES.md). Uniques, currency and gems are priced
//! from poe2scout's cached list; other items use the normal price check, one click each.

use serde::Serialize;
use tauri::AppHandle;

use crate::economy_api::{self, Help, Rates};
use crate::owned::{self, Owned};
use crate::trade::{self, Search};
use crate::trade_search::trade_settings;
use crate::{links, trade_api};

/// One listed item and what the app could find out about its price. Mirrors `Mine` in
/// src/my-listings.ts.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Mine {
    item: Owned,
    /// The price check search for the item, when its text could be read.
    search: Option<Search>,
    /// Why there is no search.
    unreadable: Option<String>,
    /// poe2scout's market price for uniques, currency and gems, with the verdict on the
    /// asking price.
    market: Option<Help>,
}

/// What Refresh ends with. Mirrors `Listed` in src/my-listings.ts.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Listed {
    league: String,
    account: String,
    search_id: String,
    total: u64,
    /// Ids of the items found but not fetched yet, for "Show 10 more".
    more: Vec<String>,
    items: Vec<Mine>,
    rates: Option<Rates>,
}

/// What "Show 10 more" ends with.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct More {
    items: Vec<Mine>,
    rates: Option<Rates>,
}

/// The trade site's fetch takes at most 10 items.
const PER_FETCH: usize = 10;

fn price(handle: &AppHandle, item: Owned) -> Mine {
    let (search, unreadable) = match trade::parse(&item.text, trade::index()) {
        Ok(search) => (Some(search), None),
        Err(reason) => (None, Some(reason)),
    };
    let asking = item.amount.zip(item.currency.as_deref());
    let market = search.as_ref().and_then(|search| {
        let count = item.stack.unwrap_or(1).max(1) as f64;
        match (&search.unique, &search.name) {
            (Some(true), Some(name)) => Some(economy_api::help(handle, name, asking, 1.0)),
            (None, _) => Some(economy_api::help(handle, &search.base, asking, count)),
            _ => None,
        }
    });
    Mine {
        item,
        search,
        unreadable,
        market: market.filter(|help| help.market.is_some()),
    }
}

fn priced(handle: &AppHandle, items: Vec<Owned>, list_in: &str) -> (Vec<Mine>, Option<Rates>) {
    let currencies: Vec<String> = items.iter().filter_map(|i| i.currency.clone()).collect();
    let currencies: Vec<&str> = currencies.iter().map(String::as_str).collect();
    let rates = economy_api::rates(handle, &currencies, list_in);
    let mine = items.into_iter().map(|item| price(handle, item)).collect();
    (mine, rates)
}

fn fetch(search_id: &str, ids: &[String]) -> Result<Vec<Owned>, String> {
    let body = trade_api::fetch_body(search_id, ids)?;
    owned::read(&body).ok_or_else(|| "the items came in an unknown way".to_string())
}

fn load(handle: &AppHandle) -> Result<Listed, String> {
    let trade = trade_settings(handle);
    let account = trade.account.trim().to_string();
    if account.is_empty() {
        return Err("Type your account name first, as the trade site shows it (Name#1234).".into());
    }
    if !trade.use_api {
        return Err(
            "My listings asks the trade site directly, and that is turned off on the Price \
             check page."
                .into(),
        );
    }
    let found = trade_api::search(&trade.league, &owned::account_query(&account))
        .map_err(|reason| format!("Could not search: {reason}."))?;
    let first: Vec<String> = found.result.iter().take(PER_FETCH).cloned().collect();
    let more: Vec<String> = found.result.iter().skip(PER_FETCH).cloned().collect();
    let items = if first.is_empty() {
        Vec::new()
    } else {
        fetch(&found.id, &first).map_err(|reason| {
            format!(
                "Found {} listed, but could not read them: {reason}.",
                found.total
            )
        })?
    };
    let (items, rates) = priced(handle, items, &trade.list_in);
    Ok(Listed {
        league: trade.league,
        account,
        search_id: found.id,
        total: found.total,
        more,
        items,
        rates,
    })
}

/// Refresh: one search for the account's listings and one fetch of the first 10.
#[tauri::command]
pub async fn my_listings_load(handle: AppHandle) -> Result<Listed, String> {
    tauri::async_runtime::spawn_blocking(move || load(&handle))
        .await
        .map_err(|error| error.to_string())?
}

/// "Show 10 more": one fetch of the next items of the same search.
#[tauri::command]
pub async fn my_listings_more(
    handle: AppHandle,
    search_id: String,
    ids: Vec<String>,
) -> Result<More, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let list_in = trade_settings(&handle).list_in;
        let ids: Vec<String> = ids.into_iter().take(PER_FETCH).collect();
        let items =
            fetch(&search_id, &ids).map_err(|reason| format!("Could not read them: {reason}."))?;
        let (items, rates) = priced(&handle, items, &list_in);
        Ok(More { items, rates })
    })
    .await
    .map_err(|error| error.to_string())?
}

/// Opens the same search on the trade site; the browser loads it, the app sends nothing.
#[tauri::command]
pub fn my_listings_open(handle: AppHandle, search_id: String) -> Result<(), String> {
    let league = trade_settings(&handle).league;
    links::open_in_browser(&trade::result_page(&league, &search_id))
}
