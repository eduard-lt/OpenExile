//! The only place the app asks poe2scout and GGG's currency exchange history for prices.
//! Requests go only while the economy page asks (never on a timer), each answer is kept on
//! disk (lists 15 minutes, history an hour), and poe2scout gets at most 30 requests a
//! minute from us. When a source cannot be reached, the last saved answer is shown with
//! its age.

use std::collections::{BTreeMap, HashMap};
use std::fs;
use std::io::Read;
use std::sync::Mutex;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use serde::Serialize;
use serde_json::Value;
use tauri::{AppHandle, Manager};

use crate::economy::{
    self, Budget, Cache, Category, Exchange, ExchangeHour, Fetched, Item, League, MarketIndex,
    Pairs, Point, ScoutAnyItem, ScoutCategories, ScoutHistory, ScoutLeague, ScoutPage, Verdict,
    HISTORY_FOR, LIST_FOR,
};
use crate::trade;
use crate::trade_api::USER_AGENT;

#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
enum Source {
    Scout,
    Exchange,
}

impl Source {
    fn name(self) -> &'static str {
        match self {
            Source::Scout => "poe2scout",
            Source::Exchange => "GGG currency exchange",
        }
    }
}

/// poe2scout's request budget, on our side.
static SCOUT_BUDGET: Mutex<Option<Budget>> = Mutex::new(None);
/// No request to GGG before this unix time, from its rate-limit headers.
static EXCHANGE_WAIT: Mutex<f64> = Mutex::new(0.0);
/// The last answer from each source, for the owner's check of their limits.
static LAST: Mutex<BTreeMap<Source, Check>> = Mutex::new(BTreeMap::new());

/// What the last answer from one source looked like. Mirrors `SourceCheck` in
/// src/economy/types.ts.
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Check {
    source: String,
    status: u16,
    /// Unix seconds.
    at: u64,
    /// Rate-limit and cache headers, as sent.
    headers: Vec<(String, String)>,
}

fn now() -> f64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|time| time.as_secs_f64())
        .unwrap_or(0.0)
}

fn agent() -> ureq::Agent {
    ureq::Agent::config_builder()
        .http_status_as_error(false)
        .timeout_global(Some(Duration::from_secs(15)))
        .user_agent(USER_AGENT)
        .build()
        .into()
}

fn cache(handle: &AppHandle) -> Result<Cache, String> {
    handle
        .path()
        .app_cache_dir()
        .map(|dir| Cache::new(dir.join("economy")))
        .map_err(|error| format!("No folder for the price cache ({error})."))
}

/// Seconds to wait before this source may be asked, or zero.
fn waiting(source: Source, at: f64) -> f64 {
    match source {
        Source::Scout => SCOUT_BUDGET
            .lock()
            .unwrap()
            .get_or_insert_with(Budget::default)
            .wait(at),
        Source::Exchange => (*EXCHANGE_WAIT.lock().unwrap() - at).max(0.0),
    }
}

/// One request, no retry. Records the answer's limit headers and any wait it asks for.
fn fetch(source: Source, url: &str) -> Result<Value, String> {
    let at = now();
    let wait = waiting(source, at);
    if wait > 0.0 {
        return Err(format!(
            "{} is resting for {} more seconds",
            source.name(),
            wait.ceil() as u64
        ));
    }
    if source == Source::Scout {
        SCOUT_BUDGET
            .lock()
            .unwrap()
            .get_or_insert_with(Budget::default)
            .spend(at);
    }
    let mut response = agent()
        .get(url)
        .header("Accept", "application/json")
        .call()
        .map_err(|error| format!("could not reach {} ({error})", source.name()))?;
    let status = response.status().as_u16();
    let headers = response.headers();
    let header = |name: &str| {
        headers
            .get(name)
            .and_then(|value| value.to_str().ok())
            .map(str::to_string)
    };
    // GGG's x-rate-limit headers, and a plain 429 from either source.
    let mut wait = trade::wait_after(status, header).as_secs_f64();
    if status == 429 {
        wait = wait.max(economy::retry_after(header("retry-after").as_deref()));
    }
    if wait > 0.0 {
        match source {
            Source::Scout => SCOUT_BUDGET
                .lock()
                .unwrap()
                .get_or_insert_with(Budget::default)
                .hold(at, wait),
            Source::Exchange => {
                let mut until = EXCHANGE_WAIT.lock().unwrap();
                *until = until.max(at + wait);
            }
        }
    }
    let seen = headers
        .iter()
        .filter(|(name, _)| economy::limit_header(name.as_str()))
        .map(|(name, value)| {
            (
                name.as_str().to_string(),
                value.to_str().unwrap_or("").to_string(),
            )
        })
        .collect();
    LAST.lock().unwrap().insert(
        source,
        Check {
            source: source.name().into(),
            status,
            at: at as u64,
            headers: seen,
        },
    );
    if status != 200 {
        return Err(format!("{} answered HTTP {status}", source.name()));
    }
    response
        .body_mut()
        .with_config()
        .limit(32 * 1024 * 1024)
        .read_json()
        .map_err(|_| format!("{} answered in an unknown way", source.name()))
}

/// A saved answer if it is young enough, else a new one; if asking fails, the saved one
/// with a note on its age.
fn get(
    handle: &AppHandle,
    source: Source,
    url: &str,
    keep: Duration,
) -> Result<Fetched<Value>, String> {
    let cache = cache(handle)?;
    let at = now() as u64;
    let saved = cache.get(url);
    if let Some((body, fetched_at)) = &saved {
        if economy::fresh(*fetched_at, at, keep) {
            return Ok(Fetched {
                data: body.clone(),
                fetched_at: *fetched_at,
                note: None,
            });
        }
    }
    match fetch(source, url) {
        Ok(body) => {
            if let Err(error) = cache.put(url, &body, at) {
                eprintln!(
                    "could not save prices to {}: {error}",
                    cache.dir().display()
                );
            }
            Ok(Fetched {
                data: body,
                fetched_at: at,
                note: None,
            })
        }
        Err(reason) => match saved {
            Some((body, fetched_at)) => Ok(Fetched {
                data: body,
                fetched_at,
                note: Some(format!(
                    "Showing prices from {} ago: {reason}.",
                    economy::age(at.saturating_sub(fetched_at))
                )),
            }),
            None => Err(format!("No prices yet: {reason}.")),
        },
    }
}

fn parse<T: serde::de::DeserializeOwned>(value: Value, source: Source) -> Result<T, String> {
    serde_json::from_value(value)
        .map_err(|_| format!("{} answered in an unknown way.", source.name()))
}

fn league(handle: &AppHandle) -> Result<Fetched<League>, String> {
    let fetched = get(handle, Source::Scout, &economy::leagues_url(), HISTORY_FOR)?;
    let leagues: Vec<ScoutLeague> = parse(fetched.data, Source::Scout)?;
    let league = economy::current_league(&leagues)
        .ok_or_else(|| "poe2scout lists no current league.".to_string())?;
    Ok(Fetched {
        data: league,
        fetched_at: fetched.fetched_at,
        note: fetched.note,
    })
}

fn categories(handle: &AppHandle) -> Result<Fetched<Vec<Category>>, String> {
    let league = league(handle)?.data;
    let fetched = get(
        handle,
        Source::Scout,
        &economy::categories_url(&league.name),
        HISTORY_FOR,
    )?;
    let found: ScoutCategories = parse(fetched.data, Source::Scout)?;
    Ok(Fetched {
        data: economy::categories(found),
        fetched_at: fetched.fetched_at,
        note: fetched.note,
    })
}

fn list(handle: &AppHandle, kind: &str, category: &str) -> Result<Fetched<Vec<Item>>, String> {
    if kind != "currency" && kind != "unique" {
        return Err(format!("Unknown kind of item: {kind}."));
    }
    let league = league(handle)?.data;
    let mut items = Vec::new();
    let mut oldest = u64::MAX;
    let mut note = None;
    let mut page = 1;
    loop {
        let fetched = get(
            handle,
            Source::Scout,
            &economy::list_url(&league.name, kind, category, page),
            LIST_FOR,
        )?;
        oldest = oldest.min(fetched.fetched_at);
        note = note.or(fetched.note);
        let found: ScoutPage = parse(fetched.data, Source::Scout)?;
        items.extend(found.items.into_iter().map(economy::item));
        if page >= found.pages || page >= economy::MAX_PAGES {
            break;
        }
        page += 1;
    }
    Ok(Fetched {
        data: items,
        fetched_at: oldest,
        note,
    })
}

fn history(handle: &AppHandle, item: u32) -> Result<Fetched<Vec<Point>>, String> {
    let league = league(handle)?.data;
    let fetched = get(
        handle,
        Source::Scout,
        &economy::history_url(&league.name, item),
        HISTORY_FOR,
    )?;
    let found: ScoutHistory = parse(fetched.data, Source::Scout)?;
    Ok(Fetched {
        data: economy::history(found),
        fetched_at: fetched.fetched_at,
        note: fetched.note,
    })
}

/// The last finished hour of GGG's currency exchange. If that hour is not out yet, the
/// hour before it (two requests at most).
fn exchange_hour(handle: &AppHandle) -> Result<(u64, Fetched<ExchangeHour>), String> {
    let mut hour = economy::last_finished_hour(now() as u64);
    for attempt in 0..2 {
        let fetched = get(
            handle,
            Source::Exchange,
            &economy::exchange_url(hour),
            HISTORY_FOR,
        )?;
        let found: ExchangeHour = parse(fetched.data, Source::Exchange)?;
        if found.next_change_id <= hour && attempt == 0 {
            hour -= 3_600;
            continue;
        }
        return Ok((
            hour,
            Fetched {
                data: found,
                fetched_at: fetched.fetched_at,
                note: fetched.note,
            },
        ));
    }
    Err("The currency exchange has no finished hour yet.".into())
}

/// Each currency's price against the base currency in the last finished hour.
fn exchange(handle: &AppHandle) -> Result<Fetched<Exchange>, String> {
    let league = league(handle)?.data;
    let base_id = league
        .base_id
        .clone()
        .ok_or_else(|| "poe2scout does not name the base currency's id.".to_string())?;
    let (hour, fetched) = exchange_hour(handle)?;
    Ok(Fetched {
        data: Exchange {
            hour,
            traded: economy::traded(&fetched.data, &league.name, &base_id),
        },
        fetched_at: fetched.fetched_at,
        note: fetched.note,
    })
}

/// poe2scout's group of general currency, which names the coins of the route check.
const ROUTE_CATEGORY: &str = "currency";

/// Every pair of general currency traded in the last finished hour, for the exchange
/// route check. Names and pictures come from poe2scout's Currency list (cached like the
/// economy page's lists), the trades from GGG.
fn exchange_pairs(handle: &AppHandle) -> Result<Fetched<Pairs>, String> {
    let league = league(handle)?.data;
    let items = list(handle, "currency", ROUTE_CATEGORY)?;
    let coins = economy::coins(&items.data);
    let (hour, fetched) = exchange_hour(handle)?;
    let named = |id: &str| coins.iter().any(|coin| coin.id == id);
    let pairs = economy::pairs(&fetched.data, &league.name, &named);
    // Only coins that trade at all.
    let coins = coins
        .into_iter()
        .filter(|coin| pairs.iter().any(|p| p.a == coin.id || p.b == coin.id))
        .collect();
    Ok(Fetched {
        data: Pairs { hour, coins, pairs },
        fetched_at: fetched.fetched_at.min(items.fetched_at),
        note: fetched.note.or(items.note),
    })
}

pub async fn blocking<T: Send + 'static>(
    work: impl FnOnce() -> Result<T, String> + Send + 'static,
) -> Result<T, String> {
    tauri::async_runtime::spawn_blocking(work)
        .await
        .map_err(|error| error.to_string())?
}

#[tauri::command]
pub async fn economy_league(handle: AppHandle) -> Result<Fetched<League>, String> {
    blocking(move || league(&handle)).await
}

#[tauri::command]
pub async fn economy_categories(handle: AppHandle) -> Result<Fetched<Vec<Category>>, String> {
    blocking(move || categories(&handle)).await
}

#[tauri::command]
pub async fn economy_list(
    handle: AppHandle,
    kind: String,
    category: String,
) -> Result<Fetched<Vec<Item>>, String> {
    blocking(move || list(&handle, &kind, &category)).await
}

#[tauri::command]
pub async fn economy_history(handle: AppHandle, item: u32) -> Result<Fetched<Vec<Point>>, String> {
    blocking(move || history(&handle, item)).await
}

#[tauri::command]
pub async fn economy_exchange(handle: AppHandle) -> Result<Fetched<Exchange>, String> {
    blocking(move || exchange(&handle)).await
}

#[tauri::command]
pub async fn economy_pairs(handle: AppHandle) -> Result<Fetched<Pairs>, String> {
    blocking(move || exchange_pairs(&handle)).await
}

/// poe2scout's list of every priced item, kept like the category lists.
fn all_items(handle: &AppHandle, league: &str) -> Result<Fetched<Vec<ScoutAnyItem>>, String> {
    let fetched = get(
        handle,
        Source::Scout,
        &economy::all_items_url(league),
        LIST_FOR,
    )?;
    Ok(Fetched {
        data: parse(fetched.data, Source::Scout)?,
        fetched_at: fetched.fetched_at,
        note: fetched.note,
    })
}

/// The most hits one search returns.
const SEARCH_LIMIT: usize = 30;

fn search(handle: &AppHandle, query: &str) -> Result<Fetched<Vec<economy::Found>>, String> {
    let league = league(handle)?.data;
    let all = all_items(handle, &league.name)?;
    Ok(Fetched {
        data: economy::search(&all.data, query, SEARCH_LIMIT),
        fetched_at: all.fetched_at,
        note: all.note,
    })
}

#[tauri::command]
pub async fn economy_search(
    handle: AppHandle,
    query: String,
) -> Result<Fetched<Vec<economy::Found>>, String> {
    blocking(move || search(&handle, &query)).await
}

/// The most names one `economy_saved` call looks up, and the hits kept for each.
const SAVED_NAMES: usize = 40;
const SAVED_HITS: usize = 5;

/// Prices already on this PC. Mirrors `SavedPrices` in src/ai/prices.ts.
#[derive(Clone, Debug, Serialize)]
pub struct SavedPrices {
    league: League,
    /// One list of hits for each name asked, in the same order.
    found: Vec<Vec<economy::Found>>,
}

/// Prices by item name from what is saved on this PC, whatever its age. For the AI
/// connection: it never asks a source, so an AI cannot cause requests (docs/RULES.md).
fn saved_prices(handle: &AppHandle, names: &[String]) -> Result<Fetched<SavedPrices>, String> {
    let cache = cache(handle)?;
    let read = |url: &str| {
        cache
            .get(url)
            .ok_or_else(|| "OpenExile has no saved prices yet.".to_string())
    };
    let leagues: Vec<ScoutLeague> = parse(read(&economy::leagues_url())?.0, Source::Scout)?;
    let league = economy::current_league(&leagues)
        .ok_or_else(|| "poe2scout lists no current league.".to_string())?;
    let (body, fetched_at) = read(&economy::all_items_url(&league.name))?;
    let items: Vec<ScoutAnyItem> = parse(body, Source::Scout)?;
    Ok(Fetched {
        data: SavedPrices {
            found: names
                .iter()
                .take(SAVED_NAMES)
                .map(|name| economy::search(&items, name, SAVED_HITS))
                .collect(),
            league,
        },
        fetched_at,
        note: None,
    })
}

#[tauri::command]
pub async fn economy_saved(
    handle: AppHandle,
    names: Vec<String>,
) -> Result<Fetched<SavedPrices>, String> {
    blocking(move || saved_prices(&handle, &names)).await
}

/// What the trading helper shows for one item. Mirrors `Help` in src/trade-helper.ts.
#[derive(Clone, Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Help {
    pub item: String,
    /// The item's picture as a data URL, when there is one.
    pub icon: Option<String>,
    /// Short name of the base currency, such as "ex".
    pub unit: String,
    /// Market price of one, in the base currency (poe2scout).
    pub market: Option<f64>,
    /// One Divine Orb in the base currency, to show large prices in divines.
    pub divine: Option<f64>,
    /// The asking price of one, in the base currency.
    pub asked: Option<f64>,
    pub change_day: Option<f64>,
    pub change_week: Option<f64>,
    /// How many were listed at the last count.
    pub listed: Option<i64>,
    pub verdict: Option<Verdict>,
    /// Why something is missing, in plain words.
    pub note: Option<String>,
    /// When the market price was fetched, unix seconds.
    pub fetched_at: Option<u64>,
}

/// Market price, trend and volume for one unique or currency, and how an asking price
/// (amount in a currency, for `count` of them) compares. At most three requests to
/// poe2scout, all cached: the item list, the leagues and the item's history.
pub fn help(handle: &AppHandle, item: &str, asking: Option<(f64, &str)>, count: f64) -> Help {
    let mut help = Help {
        item: item.to_string(),
        unit: "ex".into(),
        ..Help::default()
    };
    let league = match league(handle) {
        Ok(league) => league.data,
        Err(reason) => {
            help.note = Some(reason);
            return help;
        }
    };
    help.unit = economy::short_currency(&league.base);
    help.divine = league.divine.filter(|_| league.base != "Divine Orb");
    let fetched = match all_items(handle, &league.name) {
        Ok(fetched) => fetched,
        Err(reason) => {
            help.note = Some(reason);
            return help;
        }
    };
    help.fetched_at = Some(fetched.fetched_at);
    let items = fetched.data;
    let index = MarketIndex::new(items);
    let count = if count > 0.0 { count } else { 1.0 };
    if let Some((amount, currency)) = asking {
        help.asked = index
            .currency_price(currency)
            .map(|price| amount * price / count);
        if help.asked.is_none() {
            help.note = Some(format!("No price known for the currency \"{currency}\"."));
        }
    }
    let Some(found) = index.find(item) else {
        help.note = Some(
            "poe2scout has no market price for this item. Rares and magic items have none; \
             press the price check key over it instead."
                .into(),
        );
        return help;
    };
    help.market = (found.current_price > 0.0).then_some(found.current_price);
    if help.market.is_none() {
        // poe2scout lists some league items before it prices them (owner's report,
        // 2026-12-17: Incurable Hide at 0).
        help.note = Some("poe2scout has no price for this item yet (new league item).".into());
    }
    if let Some(url) = found
        .icon_url
        .as_deref()
        .filter(|url| economy::icon_allowed(url))
    {
        if let Ok(cache) = cache(handle) {
            help.icon = icon(&cache.dir().join("icons"), url);
        }
    }
    if let (Some(asked), Some(market)) = (help.asked, help.market) {
        help.verdict = economy::verdict(asked, market);
    }
    if let Ok(history) = history(handle, found.item_id) {
        let points = history.data;
        help.change_day = economy::change_since(&points, 86_400);
        help.change_week = economy::change_since(&points, 7 * 86_400);
        help.listed = points.last().map(|point| point.listed);
    }
    help
}

/// What the listing currencies of one price check are worth, for the "List at" line.
/// Mirrors `Rates` in src/list-at.ts.
#[derive(Clone, Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Rates {
    /// Short name of the base currency, such as "ex".
    pub unit: String,
    /// The base currency's trade id, such as "exalted".
    pub base: String,
    /// One of each currency (by trade id, such as "divine") in the base currency.
    pub prices: HashMap<String, f64>,
    /// The currency the player lists in: "auto", "exalted" or "divine" (setting
    /// `trade.listIn`).
    pub list_in: String,
}

/// Rates for the listing currencies of a price check, plus the Exalted and Divine Orb.
/// Uses poe2scout's item list, which is cached; nothing extra is sent to the trade site.
pub fn rates(handle: &AppHandle, currencies: &[&str], list_in: &str) -> Option<Rates> {
    let league = league(handle).ok()?.data;
    let items = all_items(handle, &league.name).ok()?.data;
    let index = MarketIndex::new(items);
    let base = economy::trade_currency_id(&league.base)?;
    let mut prices = HashMap::new();
    prices.insert(base.clone(), 1.0);
    if let Some(divine) = league.divine.filter(|divine| *divine > 0.0) {
        prices.insert("divine".to_string(), divine);
    }
    for currency in currencies.iter().copied().chain(["exalted", "divine"]) {
        if prices.contains_key(currency) {
            continue;
        }
        if let Some(price) = index.currency_price(currency) {
            prices.insert(currency.to_string(), price);
        }
    }
    Some(Rates {
        unit: economy::short_currency(&league.base),
        base,
        prices,
        list_in: list_in.to_string(),
    })
}

/// The current league and poe2scout's list of every priced item, from the cache when it
/// is fresh: at most two requests. For the Runeshape reward prices (runeshape.rs).
pub fn price_list(handle: &AppHandle) -> Result<(League, Fetched<Vec<ScoutAnyItem>>), String> {
    let league = league(handle)?.data;
    let items = all_items(handle, &league.name)?;
    Ok((league, items))
}

/// One item picture as a data URL, from the disk or GGG's image server.
pub fn picture(handle: &AppHandle, url: &str) -> Option<String> {
    if !economy::icon_allowed(url) {
        return None;
    }
    icon(&cache(handle).ok()?.dir().join("icons"), url)
}

/// One item picture's file (PNG), from the disk or GGG's image server. For comparing
/// with the Favours grid (favours.rs).
pub fn picture_file(handle: &AppHandle, url: &str) -> Option<Vec<u8>> {
    if !economy::icon_allowed(url) {
        return None;
    }
    icon_bytes(&cache(handle).ok()?.dir().join("icons"), url)
}

/// The most pictures fetched for one call; the page asks again for the rest.
const ICONS_PER_CALL: usize = 40;

fn icon(dir: &std::path::Path, url: &str) -> Option<String> {
    economy::data_url(&icon_bytes(dir, url)?)
}

/// An item picture's file, from the disk or else from GGG's image server (then kept).
fn icon_bytes(dir: &std::path::Path, url: &str) -> Option<Vec<u8>> {
    let path = dir.join(economy::icon_file(url));
    if let Ok(bytes) = fs::read(&path) {
        if economy::image_type(&bytes).is_some() {
            return Some(bytes);
        }
    }
    let mut response = agent().get(url).call().ok()?;
    if response.status().as_u16() != 200 {
        return None;
    }
    let mut bytes = Vec::new();
    response
        .body_mut()
        .as_reader()
        .take(economy::ICON_LIMIT + 1)
        .read_to_end(&mut bytes)
        .ok()?;
    if bytes.len() as u64 > economy::ICON_LIMIT {
        return None;
    }
    economy::image_type(&bytes)?;
    // Pictures do not change: kept for good.
    if fs::create_dir_all(dir).is_ok() {
        let _ = fs::write(path, &bytes);
    }
    Some(bytes)
}

/// Item pictures as data URLs, from the disk or else from GGG's image server, one at a
/// time. Only GGG's image server is asked; other addresses are skipped.
fn icons(handle: &AppHandle, urls: Vec<String>) -> Result<HashMap<String, String>, String> {
    let dir = cache(handle)?.dir().join("icons");
    Ok(urls
        .into_iter()
        .filter(|url| economy::icon_allowed(url))
        .take(ICONS_PER_CALL)
        .filter_map(|url| icon(&dir, &url).map(|data| (url, data)))
        .collect())
}

#[tauri::command]
pub async fn economy_icons(
    handle: AppHandle,
    urls: Vec<String>,
) -> Result<HashMap<String, String>, String> {
    blocking(move || icons(&handle, urls)).await
}

/// The last answer from each source this run, for checking their rate limits.
#[tauri::command]
pub fn economy_checks() -> Vec<Check> {
    LAST.lock().unwrap().values().cloned().collect()
}
