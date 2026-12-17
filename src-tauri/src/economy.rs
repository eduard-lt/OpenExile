//! Economy data: prices and price history for the current league, read from poe2scout's
//! public API and GGG's currency exchange history (owner's decision, 2026-12-16; see
//! docs/ROADMAP-ECONOMY-AI.md). This file holds what does not need the network: the
//! shapes of both APIs, what we turn them into, the cache rules and the request budget.
//! The requests themselves are in `economy_api.rs`.

use std::collections::{HashMap, VecDeque};
use std::fs;
use std::path::{Path, PathBuf};
use std::time::Duration;

use serde::{Deserialize, Serialize};
use serde_json::Value;

/// poe2scout's API for the PoE2 realm.
pub const SCOUT: &str = "https://api.poe2scout.com/poe2";
/// GGG's public currency exchange history for PoE2 (hourly, never the current hour).
pub const EXCHANGE: &str = "https://web.poecdn.com/api/currency-exchange/poe2";

/// How long an answer is used before it is asked again. Both sources change about once
/// an hour.
pub const LIST_FOR: Duration = Duration::from_secs(15 * 60);
pub const HISTORY_FOR: Duration = Duration::from_secs(60 * 60);

/// Our own cap on poe2scout requests: poe2scout allows 60 a minute per IP, and the
/// player's other tools may share that IP.
pub const BUDGET: usize = 30;
pub const BUDGET_WINDOW: Duration = Duration::from_secs(60);

/// The most list pages asked for one category (250 entries each).
pub const MAX_PAGES: u32 = 4;
pub const PER_PAGE: u32 = 250;

// ---------------------------------------------------------------------------------------
// poe2scout answers (field names as it sends them).

#[derive(Debug, Deserialize)]
#[serde(rename_all = "PascalCase")]
pub struct ScoutLeague {
    pub value: String,
    #[serde(default)]
    pub is_current: bool,
    #[serde(default)]
    pub divine_price: f64,
    #[serde(default)]
    pub base_currency_text: String,
    #[serde(default)]
    pub base_currency_base_item_type_id: Option<String>,
    #[serde(default)]
    pub base_currency_icon_url: Option<String>,
    #[serde(default)]
    pub divine_currency_icon_url: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "PascalCase")]
pub struct ScoutCategories {
    #[serde(default)]
    pub unique_categories: Vec<ScoutCategory>,
    #[serde(default)]
    pub currency_categories: Vec<ScoutCategory>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "PascalCase")]
pub struct ScoutCategory {
    pub api_id: String,
    pub label: String,
    #[serde(default)]
    pub icon: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "PascalCase")]
pub struct ScoutPage {
    #[serde(default)]
    pub pages: u32,
    #[serde(default)]
    pub items: Vec<ScoutItem>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "PascalCase")]
pub struct ScoutItem {
    pub item_id: u32,
    /// The game's base item id, as the currency exchange names it.
    #[serde(default)]
    pub base_item_type_id: Option<String>,
    /// Shown name. Uniques also carry `Name` and `Type`; `Text` joins them.
    #[serde(default)]
    pub text: String,
    #[serde(default)]
    pub name: Option<String>,
    #[serde(default, rename = "Type")]
    pub kind: Option<String>,
    #[serde(default)]
    pub category_api_id: String,
    #[serde(default)]
    pub icon_url: Option<String>,
    /// Holds an `icon` too, used when `IconUrl` is empty.
    #[serde(default)]
    pub item_metadata: Option<Value>,
    /// Newest first, one per day; missing days are null.
    #[serde(default)]
    pub price_logs: Vec<Option<ScoutLog>>,
    #[serde(default)]
    pub current_price: Option<f64>,
    #[serde(default)]
    pub current_quantity: Option<i64>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "PascalCase")]
pub struct ScoutLog {
    pub price: f64,
    pub time: String,
    #[serde(default)]
    pub quantity: i64,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "PascalCase")]
pub struct ScoutHistory {
    #[serde(default)]
    pub price_history: Vec<ScoutLog>,
}

/// One entry of poe2scout's list of every priced item (`/Items`).
#[derive(Debug, Deserialize)]
#[serde(rename_all = "PascalCase")]
pub struct ScoutAnyItem {
    pub item_id: u32,
    /// The category's id, such as "currency" or "accessory".
    #[serde(default)]
    pub category_api_id: String,
    #[serde(default)]
    pub text: String,
    #[serde(default)]
    pub name: Option<String>,
    /// The trade site's id for currency, such as "divine".
    #[serde(default)]
    pub api_id: Option<String>,
    #[serde(default)]
    pub current_price: f64,
    #[serde(default)]
    pub icon_url: Option<String>,
}

// ---------------------------------------------------------------------------------------
// GGG currency exchange answer.

#[derive(Debug, Deserialize)]
pub struct ExchangeHour {
    pub next_change_id: u64,
    #[serde(default)]
    pub markets: Vec<Market>,
}

#[derive(Debug, Deserialize)]
pub struct Market {
    pub league: String,
    #[serde(default)]
    pub market_pair: Vec<String>,
    #[serde(default)]
    pub volume_traded: HashMap<String, u64>,
    /// The lowest and highest ratio traded in the hour, as an amount of each side.
    #[serde(default)]
    pub lowest_ratio: HashMap<String, u64>,
    #[serde(default)]
    pub highest_ratio: HashMap<String, u64>,
}

// ---------------------------------------------------------------------------------------
// What the pages get. Mirrors src/economy/types.ts.

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct League {
    pub name: String,
    /// The currency prices are given in, such as "Exalted Orb".
    pub base: String,
    /// The game's base item id of that currency, to match the currency exchange.
    pub base_id: Option<String>,
    /// One Divine Orb in the base currency.
    pub divine: Option<f64>,
    /// Pictures of the base currency and of the Divine Orb, for prices.
    pub base_icon: Option<String>,
    pub divine_icon: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Category {
    /// "currency" or "unique".
    pub kind: String,
    pub id: String,
    pub label: String,
    pub icon: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Item {
    pub id: u32,
    pub name: String,
    /// Uniques: the base type, such as "Leather Belt".
    pub base: Option<String>,
    pub category: String,
    /// For matching the currency exchange.
    pub base_id: Option<String>,
    /// The item's picture on GGG's image server; the page gets it through `economy_icons`.
    pub icon: Option<String>,
    pub price: Option<f64>,
    /// How many were listed at the last count, where poe2scout gives it.
    pub listed: Option<i64>,
    /// Daily prices, oldest first, for the small trend line; gaps carry the day before,
    /// and days before the first price are left out.
    pub trend: Vec<f64>,
    /// Percent change over the last day and the last 7 days.
    pub change_day: Option<f64>,
    pub change_week: Option<f64>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Point {
    /// Unix seconds.
    pub time: i64,
    pub price: f64,
    pub listed: i64,
}

/// One currency's trades against the base currency in one finished hour, from GGG.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Traded {
    pub base_id: String,
    /// Base currency paid per one of this currency, averaged over the hour's trades.
    pub price: f64,
    /// How many of this currency changed hands.
    pub volume: u64,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Exchange {
    /// Start of the hour, unix seconds.
    pub hour: u64,
    pub traded: Vec<Traded>,
}

/// One pair of currencies traded on the exchange in one finished hour, from GGG. Mirrors
/// `Pair` in src/economy/types.ts.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Pair {
    pub a: String,
    pub b: String,
    /// How much of each side changed hands.
    pub volume_a: u64,
    pub volume_b: u64,
    /// The cheapest and dearest trades of the hour, as `b` per one `a`.
    pub low: Option<f64>,
    pub high: Option<f64>,
}

/// A currency the exchange check can name. Mirrors `Coin` in src/economy/types.ts.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Coin {
    /// The game's base item id, as the exchange names it.
    pub id: String,
    pub name: String,
    pub icon: Option<String>,
    /// One of it in the league's base currency, from poe2scout, to sort the list.
    pub price: Option<f64>,
}

/// Every named pair of one hour, for the exchange route check.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Pairs {
    /// Start of the hour, unix seconds.
    pub hour: u64,
    pub coins: Vec<Coin>,
    pub pairs: Vec<Pair>,
}

/// An answer and how old it is. `note` says when it is older than wanted and why.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Fetched<T> {
    pub data: T,
    /// Unix seconds.
    pub fetched_at: u64,
    pub note: Option<String>,
}

// ---------------------------------------------------------------------------------------
// Turning answers into what the pages get.

/// The league to show: the one poe2scout marks current, else the first that is not
/// Standard or hardcore. Only the current league for now (owner, 2026-12-16).
pub fn current_league(leagues: &[ScoutLeague]) -> Option<League> {
    let softcore = |name: &str| {
        let lower = name.to_ascii_lowercase();
        lower != "standard" && lower != "hardcore" && !lower.starts_with("hc ")
    };
    let league = leagues
        .iter()
        .find(|league| league.is_current && softcore(&league.value))
        .or_else(|| leagues.iter().find(|league| league.is_current))
        .or_else(|| leagues.iter().find(|league| softcore(&league.value)))?;
    Some(League {
        name: league.value.clone(),
        base: if league.base_currency_text.is_empty() {
            "Exalted Orb".into()
        } else {
            league.base_currency_text.clone()
        },
        base_id: league.base_currency_base_item_type_id.clone(),
        divine: (league.divine_price > 0.0).then_some(league.divine_price),
        base_icon: league
            .base_currency_icon_url
            .clone()
            .filter(|url| icon_allowed(url)),
        divine_icon: league
            .divine_currency_icon_url
            .clone()
            .filter(|url| icon_allowed(url)),
    })
}

pub fn categories(found: ScoutCategories) -> Vec<Category> {
    let category = |kind: &str, c: ScoutCategory| Category {
        kind: kind.into(),
        id: c.api_id,
        label: c.label,
        icon: c.icon.filter(|url| icon_allowed(url)),
    };
    let currency = found
        .currency_categories
        .into_iter()
        .map(|c| category("currency", c));
    let unique = found
        .unique_categories
        .into_iter()
        .map(|c| category("unique", c));
    currency.chain(unique).collect()
}

fn percent(new: f64, old: f64) -> Option<f64> {
    (old > 0.0).then(|| (new - old) / old * 100.0)
}

pub fn item(found: ScoutItem) -> Item {
    // Newest first, with gaps; we want oldest first with gaps filled.
    let logged: Vec<Option<f64>> = found
        .price_logs
        .iter()
        .map(|log| {
            log.as_ref()
                .map(|log| log.price)
                .filter(|price| *price > 0.0)
        })
        .collect();
    let newest = logged.first().copied().flatten();
    let day_before = logged.get(1).copied().flatten();
    let oldest = logged.iter().rev().find_map(|price| *price);
    let mut trend = Vec::new();
    // Days before the first price (a young league) are left out, not drawn flat.
    let mut last = None;
    for price in logged.iter().rev() {
        if price.is_some() {
            last = *price;
        }
        if let Some(price) = last {
            trend.push(price);
        }
    }
    if trend.len() < 2 {
        trend.clear();
    }
    let price = found.current_price.filter(|price| *price > 0.0).or(newest);
    let (name, base) = match (&found.name, &found.kind) {
        (Some(name), Some(kind)) if !name.is_empty() => (name.clone(), Some(kind.clone())),
        _ => (found.text.clone(), None),
    };
    let icon = found.icon_url.filter(|url| icon_allowed(url)).or_else(|| {
        let url = found.item_metadata.as_ref()?.get("icon")?.as_str()?;
        icon_allowed(url).then(|| url.to_string())
    });
    Item {
        id: found.item_id,
        name,
        base,
        category: found.category_api_id,
        base_id: found.base_item_type_id,
        icon,
        price,
        listed: found.current_quantity,
        change_day: newest
            .zip(day_before)
            .and_then(|(new, old)| percent(new, old)),
        change_week: if logged.len() >= 2 {
            newest.zip(oldest).and_then(|(new, old)| percent(new, old))
        } else {
            None
        },
        trend,
    }
}

/// Reads poe2scout's times ("2026-12-16T10:00:00Z", with or without fractions or zone)
/// as unix seconds, in UTC.
pub fn unix_time(text: &str) -> Option<i64> {
    let text = text.trim().trim_end_matches('Z');
    let text = text.split('+').next()?;
    let (date, time) = text.split_once('T').or_else(|| text.split_once(' '))?;
    let mut date = date.split('-').map(|n| n.parse::<i64>().ok());
    let (year, month, day) = (date.next()??, date.next()??, date.next()??);
    let mut time = time.split(':');
    let hour: i64 = time.next()?.parse().ok()?;
    let minute: i64 = time.next().unwrap_or("0").parse().ok()?;
    let second: f64 = time.next().unwrap_or("0").parse().ok()?;
    if !(1..=12).contains(&month) || !(1..=31).contains(&day) {
        return None;
    }
    // Days since 1970-01-01 (Howard Hinnant's civil calendar formula).
    let year = if month <= 2 { year - 1 } else { year };
    let era = year.div_euclid(400);
    let year_of_era = year - era * 400;
    let month_index = (month + 9) % 12;
    let day_of_year = (153 * month_index + 2) / 5 + day - 1;
    let day_of_era = year_of_era * 365 + year_of_era / 4 - year_of_era / 100 + day_of_year;
    let days = era * 146_097 + day_of_era - 719_468;
    Some(days * 86_400 + hour * 3_600 + minute * 60 + second as i64)
}

/// Price history, oldest first, without empty entries.
pub fn history(found: ScoutHistory) -> Vec<Point> {
    let mut points: Vec<Point> = found
        .price_history
        .into_iter()
        .filter(|log| log.price > 0.0)
        .filter_map(|log| {
            Some(Point {
                time: unix_time(&log.time)?,
                price: log.price,
                listed: log.quantity,
            })
        })
        .collect();
    points.sort_by_key(|point| point.time);
    points.dedup_by_key(|point| point.time);
    points
}

/// The hour GGG's history should have finished: the one before the current hour.
pub fn last_finished_hour(now: u64) -> u64 {
    (now / 3_600).saturating_sub(1) * 3_600
}

/// Each currency's price against the base currency in one hour of the exchange, for one
/// league. GGG gives how much of each side changed hands; their ratio is the average
/// price paid.
pub fn traded(hour: &ExchangeHour, league: &str, base_id: &str) -> Vec<Traded> {
    let mut traded: Vec<Traded> = hour
        .markets
        .iter()
        .filter(|market| market.league == league && market.market_pair.len() == 2)
        .filter_map(|market| {
            let other = market.market_pair.iter().find(|id| *id != base_id)?;
            if !market.market_pair.iter().any(|id| id == base_id) {
                return None;
            }
            let base = *market.volume_traded.get(base_id)?;
            let volume = *market.volume_traded.get(other)?;
            (base > 0 && volume > 0).then(|| Traded {
                base_id: other.clone(),
                price: base as f64 / volume as f64,
                volume,
            })
        })
        .collect();
    traded.sort_by_key(|entry| std::cmp::Reverse(entry.volume));
    traded
}

/// `b` per one `a` from one of GGG's ratio entries, which give an amount of each side.
fn ratio(entry: &HashMap<String, u64>, a: &str, b: &str) -> Option<f64> {
    let a = *entry.get(a)?;
    let b = *entry.get(b)?;
    (a > 0 && b > 0).then(|| b as f64 / a as f64)
}

/// Every pair traded in one hour of the exchange for one league, between two currencies
/// in `named`. GGG does not say which way round "lowest" is, so the two ratios are
/// sorted into low and high here.
pub fn pairs(hour: &ExchangeHour, league: &str, named: &dyn Fn(&str) -> bool) -> Vec<Pair> {
    hour.markets
        .iter()
        .filter(|market| market.league == league && market.market_pair.len() == 2)
        .filter_map(|market| {
            let (a, b) = (&market.market_pair[0], &market.market_pair[1]);
            if a == b || !named(a) || !named(b) {
                return None;
            }
            let volume_a = *market.volume_traded.get(a)?;
            let volume_b = *market.volume_traded.get(b)?;
            if volume_a == 0 || volume_b == 0 {
                return None;
            }
            let one = ratio(&market.lowest_ratio, a, b);
            let two = ratio(&market.highest_ratio, a, b);
            let (low, high) = match (one, two) {
                (Some(x), Some(y)) => (Some(x.min(y)), Some(x.max(y))),
                (x, y) => (x.or(y), x.or(y)),
            };
            Some(Pair {
                a: a.clone(),
                b: b.clone(),
                volume_a,
                volume_b,
                low,
                high,
            })
        })
        .collect()
}

/// The currencies of poe2scout's lists that the exchange can name, dearest first.
pub fn coins(items: &[Item]) -> Vec<Coin> {
    let mut coins: Vec<Coin> = items
        .iter()
        .filter_map(|item| {
            Some(Coin {
                id: item.base_id.clone().filter(|id| !id.is_empty())?,
                name: item.name.clone(),
                icon: item.icon.clone(),
                price: item.price,
            })
        })
        .collect();
    coins.sort_by(|x, y| {
        y.price
            .unwrap_or(0.0)
            .total_cmp(&x.price.unwrap_or(0.0))
            .then_with(|| x.name.cmp(&y.name))
    });
    coins.dedup_by(|x, y| x.id == y.id);
    coins
}

// ---------------------------------------------------------------------------------------
// Search across every category.

/// One search hit. Mirrors `Found` in src/economy/types.ts.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Found {
    pub id: u32,
    pub name: String,
    /// Uniques: the base type.
    pub base: Option<String>,
    pub category: String,
    pub price: Option<f64>,
    pub icon: Option<String>,
}

fn found(item: &ScoutAnyItem) -> Found {
    let (name, base) = match item.name.as_deref().filter(|name| !name.is_empty()) {
        Some(name) => {
            let base = item
                .text
                .strip_prefix(name)
                .map(str::trim)
                .filter(|base| !base.is_empty())
                .map(str::to_string);
            (name.to_string(), base)
        }
        None => (item.text.clone(), None),
    };
    Found {
        id: item.item_id,
        name,
        base,
        category: item.category_api_id.clone(),
        price: (item.current_price > 0.0).then_some(item.current_price),
        icon: item.icon_url.clone().filter(|url| icon_allowed(url)),
    }
}

/// Items whose name holds every word of the query, names that start with it first, then
/// the most valuable. At most `limit`.
pub fn search(items: &[ScoutAnyItem], query: &str, limit: usize) -> Vec<Found> {
    let wanted = fold(query);
    if wanted.is_empty() {
        return Vec::new();
    }
    let words: Vec<&str> = wanted.split(' ').collect();
    let mut hits: Vec<(bool, f64, Found)> = items
        .iter()
        .filter_map(|item| {
            // The name too, in case the text holds only the base type.
            let text = fold(&format!(
                "{} {}",
                item.name.as_deref().unwrap_or(""),
                item.text
            ));
            words.iter().all(|word| text.contains(word)).then(|| {
                (
                    !text.trim().starts_with(&wanted),
                    -item.current_price,
                    found(item),
                )
            })
        })
        .collect();
    hits.sort_by(|a, b| a.0.cmp(&b.0).then(a.1.total_cmp(&b.1)));
    hits.into_iter().take(limit).map(|hit| hit.2).collect()
}

// ---------------------------------------------------------------------------------------
// Market lookups for the trading helper.

fn fold(text: &str) -> String {
    text.split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .to_lowercase()
}

/// Every priced item by name, and currencies also by their trade site id.
pub struct MarketIndex {
    items: Vec<ScoutAnyItem>,
}

impl MarketIndex {
    pub fn new(items: Vec<ScoutAnyItem>) -> Self {
        Self { items }
    }

    /// The item a whisper or a copied item names: "Headhunter Leather Belt", "Headhunter"
    /// or "Divine Orb", case and spacing ignored.
    pub fn find(&self, name: &str) -> Option<&ScoutAnyItem> {
        let wanted = fold(name);
        self.items
            .iter()
            .find(|item| fold(&item.text) == wanted)
            .or_else(|| {
                self.items
                    .iter()
                    .find(|item| item.name.as_deref().is_some_and(|n| fold(n) == wanted))
            })
    }

    /// One of a currency in the base currency: by trade id ("divine") or by name
    /// ("Divine Orb", "divine orb").
    pub fn currency_price(&self, currency: &str) -> Option<f64> {
        let wanted = fold(currency);
        self.items
            .iter()
            .filter(|item| item.current_price > 0.0)
            .find(|item| {
                item.api_id.as_deref().is_some_and(|id| fold(id) == wanted)
                    || (item.name.is_none() && fold(&item.text) == wanted)
            })
            .map(|item| item.current_price)
    }
}

/// How a price compares with the market, in plain words. Mirrors `Verdict` in
/// src/trade-helper.ts.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Verdict {
    /// "under" (worth a look before selling), "fair" or "over".
    pub tone: String,
    pub text: String,
}

/// Compares one item's asking price with the market price, both in the base currency.
/// Within 10% counts as fair. The words describe; the player decides.
pub fn verdict(asked: f64, market: f64) -> Option<Verdict> {
    if asked <= 0.0 || market <= 0.0 {
        return None;
    }
    let percent = (asked - market) / market * 100.0;
    Some(if percent <= -10.0 {
        Verdict {
            tone: "under".into(),
            text: format!("{}% under today's market price.", percent.abs().round()),
        }
    } else if percent >= 10.0 {
        Verdict {
            tone: "over".into(),
            text: format!("{}% over today's market price.", percent.round()),
        }
    } else {
        Verdict {
            tone: "fair".into(),
            text: "Close to today's market price.".into(),
        }
    })
}

/// Short names players use for the common currencies, as on the economy page.
pub fn short_currency(name: &str) -> String {
    match name {
        "Exalted Orb" => "ex".into(),
        "Divine Orb" => "div".into(),
        "Chaos Orb" => "c".into(),
        other => other.into(),
    }
}

/// The trade site's id for a base currency, such as "exalted" for "Exalted Orb".
pub fn trade_currency_id(name: &str) -> Option<String> {
    match name {
        "Exalted Orb" => Some("exalted".into()),
        "Divine Orb" => Some("divine".into()),
        "Chaos Orb" => Some("chaos".into()),
        _ => None,
    }
}

/// Percent change from the price about `seconds` before the last point to the last one.
pub fn change_since(points: &[Point], seconds: i64) -> Option<f64> {
    let last = points.last()?;
    let target = last.time - seconds;
    let old = points
        .iter()
        .filter(|point| point.time <= target + 3_600)
        .min_by_key(|point| (point.time - target).abs())?;
    if old.time == last.time || last.time - old.time < seconds / 2 {
        return None;
    }
    percent(last.price, old.price)
}

// ---------------------------------------------------------------------------------------
// Item pictures.

/// Pictures come only from GGG's image server, over https.
pub fn icon_allowed(url: &str) -> bool {
    let Some(rest) = url.strip_prefix("https://") else {
        return false;
    };
    let host = rest.split(['/', '?', '#']).next().unwrap_or("");
    !host.contains(['@', ':']) && (host == "web.poecdn.com" || host.ends_with(".poecdn.com"))
}

/// The most bytes one picture may have.
pub const ICON_LIMIT: u64 = 512 * 1024;

/// What kind of picture the bytes are, from their first bytes; None if not a picture.
pub fn image_type(bytes: &[u8]) -> Option<&'static str> {
    if bytes.starts_with(b"\x89PNG\r\n\x1a\n") {
        Some("image/png")
    } else if bytes.len() > 12 && &bytes[..4] == b"RIFF" && &bytes[8..12] == b"WEBP" {
        Some("image/webp")
    } else if bytes.starts_with(&[0xff, 0xd8, 0xff]) {
        Some("image/jpeg")
    } else {
        None
    }
}

/// The picture as a data URL the page can show without reaching the internet.
pub fn data_url(bytes: &[u8]) -> Option<String> {
    Some(format!(
        "data:{};base64,{}",
        image_type(bytes)?,
        base64(bytes)
    ))
}

pub fn base64(bytes: &[u8]) -> String {
    const ABC: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(bytes.len().div_ceil(3) * 4);
    for chunk in bytes.chunks(3) {
        let n = (u32::from(chunk[0]) << 16)
            | (u32::from(*chunk.get(1).unwrap_or(&0)) << 8)
            | u32::from(*chunk.get(2).unwrap_or(&0));
        out.push(ABC[(n >> 18) as usize & 63] as char);
        out.push(ABC[(n >> 12) as usize & 63] as char);
        out.push(if chunk.len() > 1 {
            ABC[(n >> 6) as usize & 63] as char
        } else {
            '='
        });
        out.push(if chunk.len() > 2 {
            ABC[n as usize & 63] as char
        } else {
            '='
        });
    }
    out
}

/// Where a picture is kept on disk.
pub fn icon_file(url: &str) -> String {
    file_name(url).replace(".json", ".img")
}

// ---------------------------------------------------------------------------------------
// Request budget and waiting.

/// Our side of poe2scout's limit: at most `BUDGET` requests in any `BUDGET_WINDOW`, and
/// nothing while a 429 says to wait. Times are seconds from any fixed start.
#[derive(Debug, Default)]
pub struct Budget {
    sent: VecDeque<f64>,
    wait_until: f64,
}

impl Budget {
    /// Seconds to wait before the next request, or zero if one may go now.
    pub fn wait(&mut self, now: f64) -> f64 {
        let window = BUDGET_WINDOW.as_secs_f64();
        while self.sent.front().is_some_and(|sent| now - sent >= window) {
            self.sent.pop_front();
        }
        let mut wait = (self.wait_until - now).max(0.0);
        if self.sent.len() >= BUDGET {
            wait = wait.max(self.sent[0] + window - now);
        }
        wait
    }

    pub fn spend(&mut self, now: f64) {
        self.sent.push_back(now);
    }

    pub fn hold(&mut self, now: f64, seconds: f64) {
        self.wait_until = self.wait_until.max(now + seconds);
    }
}

/// How long a 429 asks us to wait: its Retry-After in seconds, else a minute.
pub fn retry_after(value: Option<&str>) -> f64 {
    value
        .and_then(|value| value.trim().parse::<f64>().ok())
        .filter(|seconds| *seconds > 0.0)
        .unwrap_or(60.0)
        .min(3_600.0)
}

/// Response headers worth showing the owner when checking the sources' limits.
pub fn limit_header(name: &str) -> bool {
    let name = name.to_ascii_lowercase();
    name.contains("rate") || name.contains("retry") || name == "age" || name == "cache-control"
}

// ---------------------------------------------------------------------------------------
// Cache on disk, so prices show offline and the sources are asked less.

#[derive(Serialize, Deserialize)]
struct Saved {
    url: String,
    fetched_at: u64,
    body: Value,
}

pub struct Cache {
    dir: PathBuf,
}

/// FNV-1a: a stable file name for a URL.
fn file_name(url: &str) -> String {
    let mut hash: u64 = 0xcbf2_9ce4_8422_2325;
    for byte in url.bytes() {
        hash ^= u64::from(byte);
        hash = hash.wrapping_mul(0x100_0000_01b3);
    }
    format!("{hash:016x}.json")
}

impl Cache {
    pub fn new(dir: impl Into<PathBuf>) -> Self {
        Self { dir: dir.into() }
    }

    pub fn dir(&self) -> &Path {
        &self.dir
    }

    /// The saved answer for a URL and when it was fetched.
    pub fn get(&self, url: &str) -> Option<(Value, u64)> {
        let text = fs::read_to_string(self.dir.join(file_name(url))).ok()?;
        let saved: Saved = serde_json::from_str(&text).ok()?;
        (saved.url == url).then_some((saved.body, saved.fetched_at))
    }

    pub fn put(&self, url: &str, body: &Value, fetched_at: u64) -> std::io::Result<()> {
        fs::create_dir_all(&self.dir)?;
        let saved = Saved {
            url: url.into(),
            fetched_at,
            body: body.clone(),
        };
        let path = self.dir.join(file_name(url));
        let temporary = path.with_extension("tmp");
        fs::write(&temporary, serde_json::to_vec(&saved)?)?;
        fs::rename(temporary, path)
    }
}

/// Whether a saved answer is still young enough to use without asking.
pub fn fresh(fetched_at: u64, now: u64, keep: Duration) -> bool {
    now >= fetched_at && now - fetched_at < keep.as_secs()
}

/// "14 minutes", "3 hours", for notes about old data.
pub fn age(seconds: u64) -> String {
    match seconds {
        0..=89 => "a minute".into(),
        90..=5_399 => format!("{} minutes", (seconds + 30) / 60),
        5_400..=129_599 => format!("{} hours", (seconds + 1_800) / 3_600),
        _ => format!("{} days", (seconds + 43_200) / 86_400),
    }
}

// ---------------------------------------------------------------------------------------
// URLs.

pub fn encode(text: &str) -> String {
    let mut out = String::new();
    for byte in text.bytes() {
        if byte.is_ascii_alphanumeric() || b"-_.~".contains(&byte) {
            out.push(byte as char);
        } else {
            out.push_str(&format!("%{byte:02X}"));
        }
    }
    out
}

/// Every priced unique and currency with its current price, in one answer.
pub fn all_items_url(league: &str) -> String {
    format!("{SCOUT}/Leagues/{}/Items", encode(league))
}

pub fn leagues_url() -> String {
    format!("{SCOUT}/Leagues")
}

pub fn categories_url(league: &str) -> String {
    format!("{SCOUT}/Leagues/{}/Items/Categories", encode(league))
}

/// One page of a category, with 8 daily prices for the trend and the 7-day change.
pub fn list_url(league: &str, kind: &str, category: &str, page: u32) -> String {
    let what = if kind == "unique" {
        "Uniques"
    } else {
        "Currencies"
    };
    format!(
        "{SCOUT}/Leagues/{}/{what}/ByCategory?category={}&page={page}&perPage={PER_PAGE}&dataPoints=8&frequencyHours=24",
        encode(league),
        encode(category)
    )
}

/// The last 168 logs: a week of hours for currency, six weeks of 6-hour logs for uniques.
pub fn history_url(league: &str, item: u32) -> String {
    format!(
        "{SCOUT}/Leagues/{}/Items/{item}/History?logCount=168",
        encode(league)
    )
}

pub fn exchange_url(hour: u64) -> String {
    format!("{EXCHANGE}/{hour}")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn base_currencies_have_trade_ids() {
        assert_eq!(trade_currency_id("Exalted Orb").as_deref(), Some("exalted"));
        assert_eq!(trade_currency_id("Divine Orb").as_deref(), Some("divine"));
        assert_eq!(trade_currency_id("Mirror of Kalandra"), None);
    }

    fn scout_item(json: &str) -> ScoutItem {
        serde_json::from_str(json).unwrap()
    }

    #[test]
    fn reads_poe2scout_leagues_and_picks_the_current_softcore_one() {
        let leagues: Vec<ScoutLeague> = serde_json::from_str(
            r#"[
              {"Value":"Standard","ShortName":"std","IsCurrent":false,"DivinePrice":300,"BaseCurrencyText":"Exalted Orb"},
              {"Value":"HC Conquerors of Wraeclast","IsCurrent":true,"DivinePrice":250,"BaseCurrencyText":"Exalted Orb"},
              {"Value":"Conquerors of Wraeclast","IsCurrent":true,"DivinePrice":412.5,
               "BaseCurrencyText":"Exalted Orb","BaseCurrencyApiId":"exalted",
               "BaseCurrencyBaseItemTypeId":"Metadata/Items/Currency/CurrencyAddModToRare",
               "BaseCurrencyIconUrl":"https://web.poecdn.com//gen/image/ex.png",
               "DivineCurrencyIconUrl":"https://web.poecdn.com//gen/image/div.png",
               "DefaultCurrency":{"Text":"Exalted Orb","RelativePrice":1}}
            ]"#,
        )
        .unwrap();
        let league = current_league(&leagues).unwrap();
        assert_eq!(league.name, "Conquerors of Wraeclast");
        assert_eq!(league.base, "Exalted Orb");
        assert_eq!(league.divine, Some(412.5));
        assert_eq!(
            league.base_id.as_deref(),
            Some("Metadata/Items/Currency/CurrencyAddModToRare")
        );
        assert_eq!(
            league.base_icon.as_deref(),
            Some("https://web.poecdn.com//gen/image/ex.png")
        );
        assert!(league.divine_icon.is_some());
        assert_eq!(current_league(&[]), None);
    }

    #[test]
    fn reads_categories_currency_first() {
        let found: ScoutCategories = serde_json::from_str(
            r#"{"UniqueCategories":[{"ItemCategoryId":1,"ApiId":"accessory","Label":"Accessories","Icon":""}],
                "CurrencyCategories":[{"CurrencyCategoryId":2,"ApiId":"currency","Label":"Currency","Icon":"x"}]}"#,
        )
        .unwrap();
        let list = categories(found);
        assert_eq!(list[0].kind, "currency");
        assert_eq!(list[0].id, "currency");
        assert_eq!(list[1].kind, "unique");
        assert_eq!(list[1].label, "Accessories");
        assert_eq!(list[0].icon, None);
    }

    #[test]
    fn a_currency_gets_its_trend_and_changes() {
        // Newest first, like poe2scout; one missing day.
        let found = scout_item(
            r#"{"CurrencyItemId":5,"ItemId":17,"CurrencyCategoryId":1,"ApiId":"divine",
                "BaseItemTypeId":"Metadata/Items/Currency/CurrencyModValues","Text":"Divine Orb",
                "CategoryApiId":"currency","IconUrl":null,"ItemMetadata":null,
                "PriceLogs":[
                  {"Price":440,"Time":"2026-12-16T00:00:00Z","Quantity":900},
                  {"Price":400,"Time":"2026-12-15T00:00:00Z","Quantity":800},
                  null,
                  {"Price":380,"Time":"2026-12-13T00:00:00Z","Quantity":700},
                  {"Price":0,"Time":"2026-12-12T00:00:00Z","Quantity":0},
                  {"Price":350,"Time":"2026-12-11T00:00:00Z","Quantity":600},
                  {"Price":360,"Time":"2026-12-10T00:00:00Z","Quantity":600},
                  {"Price":352,"Time":"2026-12-09T00:00:00Z","Quantity":600}],
                "CurrentPrice":445.5,"CurrentQuantity":1200}"#,
        );
        let item = item(found);
        assert_eq!(item.id, 17);
        assert_eq!(item.name, "Divine Orb");
        assert_eq!(item.base, None);
        assert_eq!(item.price, Some(445.5));
        assert_eq!(item.listed, Some(1200));
        assert_eq!(
            item.trend,
            vec![352.0, 360.0, 350.0, 350.0, 380.0, 380.0, 400.0, 440.0]
        );
        assert_eq!(item.change_day, Some(10.0));
        assert_eq!(item.change_week, Some(25.0));
    }

    #[test]
    fn a_unique_keeps_name_and_base_apart_and_survives_missing_prices() {
        let found = scout_item(
            r#"{"UniqueItemId":9,"ItemId":301,"IconUrl":null,"Text":"Headhunter Leather Belt",
                "Name":"Headhunter","Type":"Leather Belt","CategoryApiId":"accessory",
                "ItemMetadata":null,"PriceLogs":[null,null],"CurrentPrice":null,"IsChanceable":false}"#,
        );
        let item = item(found);
        assert_eq!(item.name, "Headhunter");
        assert_eq!(item.base.as_deref(), Some("Leather Belt"));
        assert_eq!(item.price, None);
        assert!(item.trend.is_empty());
        assert_eq!(item.change_day, None);
        assert_eq!(item.change_week, None);
    }

    #[test]
    fn a_young_league_has_a_shorter_trend() {
        // Live answer shape on 2026-12-16: the league is 5 days old, older days are null.
        let found = scout_item(
            r#"{"ItemId":295,"Text":"Mirror of Kalandra","CategoryApiId":"currency",
                "PriceLogs":[{"Price":200,"Time":"2026-12-16T00:00:00Z","Quantity":7},
                  {"Price":100,"Time":"2026-12-15T00:00:00Z","Quantity":7},null,null],
                "CurrentPrice":210,"CurrentQuantity":7}"#,
        );
        let item = item(found);
        assert_eq!(item.trend, vec![100.0, 200.0]);
        assert_eq!(item.change_day, Some(100.0));
    }

    #[test]
    fn pictures_come_only_from_ggg_and_become_data_urls() {
        assert!(icon_allowed(
            "https://web.poecdn.com/gen/image/abc/Divine.png"
        ));
        assert!(!icon_allowed("http://web.poecdn.com/a.png"));
        assert!(!icon_allowed("https://web.poecdn.com.evil.example/a.png"));
        assert!(!icon_allowed("https://evil.example/?web.poecdn.com"));
        assert!(!icon_allowed("https://user@web.poecdn.com/a.png"));
        assert_eq!(base64(b""), "");
        assert_eq!(base64(b"f"), "Zg==");
        assert_eq!(base64(b"fo"), "Zm8=");
        assert_eq!(base64(b"foobar"), "Zm9vYmFy");
        let png = b"\x89PNG\r\n\x1a\nrest";
        assert_eq!(image_type(png), Some("image/png"));
        assert!(data_url(png)
            .unwrap()
            .starts_with("data:image/png;base64,iVBORw0KGg"));
        assert_eq!(data_url(b"<html>"), None);
        assert_ne!(
            icon_file("https://web.poecdn.com/a.png"),
            icon_file("https://web.poecdn.com/b.png")
        );
    }

    #[test]
    fn an_item_takes_its_icon_from_the_url_or_the_metadata() {
        let found = scout_item(
            r#"{"ItemId":1,"Text":"Divine Orb","CategoryApiId":"currency",
                "IconUrl":"https://web.poecdn.com/gen/image/d.png"}"#,
        );
        assert_eq!(
            item(found).icon.as_deref(),
            Some("https://web.poecdn.com/gen/image/d.png")
        );
        let found = scout_item(
            r#"{"ItemId":2,"Text":"X","CategoryApiId":"currency","IconUrl":null,
                "ItemMetadata":{"icon":"https://web.poecdn.com/gen/image/x.png"}}"#,
        );
        assert_eq!(
            item(found).icon.as_deref(),
            Some("https://web.poecdn.com/gen/image/x.png")
        );
        let found = scout_item(
            r#"{"ItemId":3,"Text":"Y","CategoryApiId":"currency","IconUrl":"https://evil.example/y.png"}"#,
        );
        assert_eq!(item(found).icon, None);
    }

    fn index() -> MarketIndex {
        let items: Vec<ScoutAnyItem> = serde_json::from_str(
            r#"[
              {"ItemId":1,"CategoryApiId":"currency","Text":"Divine Orb","Name":null,"Type":null,"ApiId":"divine","CurrentPrice":200,"IconUrl":null},
              {"ItemId":2,"CategoryApiId":"currency","Text":"Exalted Orb","Name":null,"ApiId":"exalted","CurrentPrice":1},
              {"ItemId":3,"CategoryApiId":"currency","Text":"Chaos Orb","ApiId":"chaos","CurrentPrice":7.5},
              {"ItemId":4,"CategoryApiId":"accessory","Text":"Headhunter Leather Belt","Name":"Headhunter","Type":"Leather Belt","ApiId":null,"CurrentPrice":6000}
            ]"#,
        )
        .unwrap();
        MarketIndex::new(items)
    }

    #[test]
    fn the_market_index_finds_items_and_currency_prices() {
        let index = index();
        assert_eq!(index.find("Headhunter Leather Belt").unwrap().item_id, 4);
        assert_eq!(index.find("headhunter").unwrap().item_id, 4);
        assert_eq!(index.find("Divine  Orb").unwrap().item_id, 1);
        assert!(index.find("Gale Coil").is_none());
        assert_eq!(index.currency_price("divine"), Some(200.0));
        assert_eq!(index.currency_price("Exalted Orb"), Some(1.0));
        assert_eq!(index.currency_price("chaos"), Some(7.5));
        assert_eq!(index.currency_price("Headhunter"), None);
        assert_eq!(index.currency_price("mirror"), None);
    }

    #[test]
    fn search_finds_every_word_and_puts_name_starts_first() {
        let items: Vec<ScoutAnyItem> = serde_json::from_str(
            r#"[
                {"ItemId":1,"CategoryApiId":"currency","Text":"Divine Orb","ApiId":"divine","CurrentPrice":201.0,"IconUrl":"https://web.poecdn.com/d.png"},
                {"ItemId":2,"CategoryApiId":"currency","Text":"Perfect Exalted Orb","CurrentPrice":300.0},
                {"ItemId":3,"CategoryApiId":"currency","Text":"Exalted Orb","ApiId":"exalted","CurrentPrice":1.0},
                {"ItemId":4,"CategoryApiId":"accessory","Text":"Headhunter Leather Belt","Name":"Headhunter","CurrentPrice":9000.0}
            ]"#,
        )
        .unwrap();
        let names = |query| {
            search(&items, query, 10)
                .into_iter()
                .map(|hit| hit.name)
                .collect::<Vec<_>>()
        };
        assert_eq!(names("exalted"), ["Exalted Orb", "Perfect Exalted Orb"]);
        assert_eq!(
            names("orb"),
            ["Perfect Exalted Orb", "Divine Orb", "Exalted Orb"]
        );
        assert_eq!(names("  leather   head "), ["Headhunter"]);
        assert!(names("").is_empty());
        let hit = &search(&items, "headhunter", 1)[0];
        assert_eq!(hit.base.as_deref(), Some("Leather Belt"));
        assert_eq!(hit.category, "accessory");
        assert_eq!(hit.price, Some(9000.0));
        assert_eq!(search(&items, "orb", 1).len(), 1);
    }

    #[test]
    fn verdicts_name_the_difference() {
        let under = verdict(800.0, 1000.0).unwrap();
        assert_eq!(under.tone, "under");
        assert_eq!(under.text, "20% under today's market price.");
        assert_eq!(verdict(1050.0, 1000.0).unwrap().tone, "fair");
        let over = verdict(1500.0, 1000.0).unwrap();
        assert_eq!(over.text, "50% over today's market price.");
        assert_eq!(verdict(0.0, 1000.0), None);
    }

    #[test]
    fn change_since_compares_with_the_point_a_while_ago() {
        let day = 86_400;
        let points: Vec<Point> = (0..=8)
            .map(|d| Point {
                time: d * day,
                price: 100.0 + d as f64 * 10.0,
                listed: 1,
            })
            .collect();
        let day_change = change_since(&points, day).unwrap();
        assert!((day_change - (180.0 / 170.0 * 100.0 - 100.0)).abs() < 1e-9);
        let week_change = change_since(&points, 7 * day).unwrap();
        assert!((week_change - (180.0 / 110.0 * 100.0 - 100.0)).abs() < 1e-9);
        assert_eq!(change_since(&points[..2], 7 * day), None);
        assert_eq!(change_since(&[], day), None);
    }

    #[test]
    fn reads_times_as_utc_unix_seconds() {
        assert_eq!(unix_time("1970-01-01T00:00:00Z"), Some(0));
        assert_eq!(unix_time("2026-12-16T10:00:00Z"), Some(1_797_415_200));
        assert_eq!(
            unix_time("2026-12-16T10:00:00.1234567Z"),
            Some(1_797_415_200)
        );
        assert_eq!(unix_time("2024-02-29T12:30:15"), Some(1_709_209_815));
        assert_eq!(unix_time("2026-12-16T10:00:00+00:00"), Some(1_797_415_200));
        assert_eq!(unix_time("nonsense"), None);
    }

    #[test]
    fn history_is_sorted_oldest_first_without_empty_logs() {
        let found: ScoutHistory = serde_json::from_str(
            r#"{"PriceHistory":[
                {"Price":12,"Time":"2026-12-16T02:00:00Z","Quantity":5},
                {"Price":0,"Time":"2026-12-16T01:30:00Z","Quantity":0},
                {"Price":10,"Time":"2026-12-16T01:00:00Z","Quantity":4}],"HasMore":true}"#,
        )
        .unwrap();
        let points = history(found);
        assert_eq!(points.len(), 2);
        assert_eq!(points[0].price, 10.0);
        assert_eq!(points[1].listed, 5);
        assert!(points[0].time < points[1].time);
    }

    #[test]
    fn the_last_finished_hour_is_the_one_before_now() {
        assert_eq!(last_finished_hour(1_797_415_200), 1_797_411_600);
        assert_eq!(last_finished_hour(1_797_415_200 + 3_599), 1_797_411_600);
        assert_eq!(last_finished_hour(10), 0);
    }

    #[test]
    fn exchange_volumes_give_prices_in_the_base_currency_for_one_league() {
        let exalt = "Metadata/Items/Currency/CurrencyAddModToRare";
        let divine = "Metadata/Items/Currency/CurrencyModValues";
        let chaos = "Metadata/Items/Currency/CurrencyRerollRare";
        let hour: ExchangeHour = serde_json::from_str(&format!(
            r#"{{"next_change_id":1797415200,"markets":[
              {{"league":"Conquerors of Wraeclast","market_id":"a|b","market_pair":["{divine}","{exalt}"],
                "volume_traded":{{"{divine}":10,"{exalt}":4200}},"highest_stock":{{}},"lowest_ratio":{{}}}},
              {{"league":"Conquerors of Wraeclast","market_id":"c|d","market_pair":["{exalt}","{chaos}"],
                "volume_traded":{{"{exalt}":300,"{chaos}":40}}}},
              {{"league":"Standard","market_id":"e|f","market_pair":["{divine}","{exalt}"],
                "volume_traded":{{"{divine}":1,"{exalt}":100}}}},
              {{"league":"Conquerors of Wraeclast","market_id":"g|h","market_pair":["{divine}","{chaos}"],
                "volume_traded":{{"{divine}":1,"{chaos}":20}}}},
              {{"league":"Conquerors of Wraeclast","market_id":"i|j","market_pair":["x","{exalt}"],
                "volume_traded":{{"x":0,"{exalt}":0}}}}
            ]}}"#
        ))
        .unwrap();
        let traded = traded(&hour, "Conquerors of Wraeclast", exalt);
        assert_eq!(traded.len(), 2);
        assert_eq!(traded[0].base_id, chaos);
        assert_eq!(traded[0].price, 7.5);
        assert_eq!(traded[0].volume, 40);
        assert_eq!(traded[1].base_id, divine);
        assert_eq!(traded[1].price, 420.0);
    }

    #[test]
    fn exchange_pairs_keep_both_sides_and_the_hours_range() {
        let hour: ExchangeHour = serde_json::from_str(
            r#"{"next_change_id":1797415200,"markets":[
              {"league":"L","market_id":"d|e","market_pair":["d","e"],
                "volume_traded":{"d":10,"e":250},
                "lowest_ratio":{"d":1,"e":27},"highest_ratio":{"d":1,"e":22}},
              {"league":"L","market_id":"c|e","market_pair":["c","e"],
                "volume_traded":{"c":40,"e":280}},
              {"league":"L","market_id":"d|c","market_pair":["d","c"],
                "volume_traded":{"d":5,"c":0}},
              {"league":"L","market_id":"d|x","market_pair":["d","x"],
                "volume_traded":{"d":5,"x":9}},
              {"league":"Standard","market_id":"d|e","market_pair":["d","e"],
                "volume_traded":{"d":1,"e":1}}
            ]}"#,
        )
        .unwrap();
        let named = |id: &str| id != "x";
        let pairs = pairs(&hour, "L", &named);
        assert_eq!(pairs.len(), 2);
        assert_eq!(pairs[0].a, "d");
        assert_eq!(pairs[0].b, "e");
        assert_eq!(pairs[0].volume_a, 10);
        assert_eq!(pairs[0].volume_b, 250);
        assert_eq!(pairs[0].low, Some(22.0));
        assert_eq!(pairs[0].high, Some(27.0));
        assert_eq!(pairs[1].low, None);
        assert_eq!(pairs[1].high, None);
    }

    #[test]
    fn coins_need_an_exchange_id_and_go_dearest_first() {
        let item = |id: Option<&str>, name: &str, price: Option<f64>| Item {
            id: 0,
            name: name.into(),
            base: None,
            category: "currency".into(),
            base_id: id.map(str::to_string),
            icon: None,
            price,
            listed: None,
            trend: vec![],
            change_day: None,
            change_week: None,
        };
        let coins = coins(&[
            item(Some("c"), "Chaos Orb", Some(7.0)),
            item(None, "Nameless", Some(9.0)),
            item(Some("d"), "Divine Orb", Some(250.0)),
            item(Some("t"), "Transmutation", None),
            item(Some(""), "Empty", Some(1.0)),
        ]);
        let names: Vec<&str> = coins.iter().map(|c| c.name.as_str()).collect();
        assert_eq!(names, ["Divine Orb", "Chaos Orb", "Transmutation"]);
    }

    #[test]
    fn the_budget_caps_requests_per_minute_and_honours_waits() {
        let mut budget = Budget::default();
        for i in 0..BUDGET {
            assert_eq!(budget.wait(i as f64), 0.0);
            budget.spend(i as f64);
        }
        // Full: the next may go when the first leaves the window.
        let now = BUDGET as f64;
        assert_eq!(budget.wait(now), 60.0 - now);
        assert_eq!(budget.wait(60.0), 0.0);
        budget.hold(60.0, 30.0);
        assert_eq!(budget.wait(70.0), 20.0);
        assert_eq!(budget.wait(90.0), 0.0);
    }

    #[test]
    fn retry_after_defaults_to_a_minute() {
        assert_eq!(retry_after(Some("12")), 12.0);
        assert_eq!(retry_after(Some("soon")), 60.0);
        assert_eq!(retry_after(None), 60.0);
        assert_eq!(retry_after(Some("999999")), 3_600.0);
    }

    #[test]
    fn the_cache_keeps_answers_by_url() {
        let dir = std::env::temp_dir().join(format!("openexile-cache-test-{}", std::process::id()));
        let cache = Cache::new(&dir);
        let url = list_url("Conquerors of Wraeclast", "currency", "currency", 1);
        assert_eq!(cache.get(&url), None);
        cache
            .put(&url, &serde_json::json!({"Items": []}), 1_000)
            .unwrap();
        assert_eq!(
            cache.get(&url),
            Some((serde_json::json!({"Items": []}), 1_000))
        );
        assert_eq!(cache.get(&leagues_url()), None);
        assert!(fresh(1_000, 1_000 + 899, LIST_FOR));
        assert!(!fresh(1_000, 1_000 + 900, LIST_FOR));
        assert!(!fresh(1_000, 999, LIST_FOR));
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn urls_name_the_league_and_category() {
        assert_eq!(
            list_url("Conquerors of Wraeclast", "unique", "accessory", 2),
            "https://api.poe2scout.com/poe2/Leagues/Conquerors%20of%20Wraeclast/Uniques/ByCategory?category=accessory&page=2&perPage=250&dataPoints=8&frequencyHours=24"
        );
        assert_eq!(
            history_url("Conquerors of Wraeclast", 17),
            "https://api.poe2scout.com/poe2/Leagues/Conquerors%20of%20Wraeclast/Items/17/History?logCount=168"
        );
        assert_eq!(
            exchange_url(1_797_411_600),
            "https://web.poecdn.com/api/currency-exchange/poe2/1797411600"
        );
    }

    #[test]
    fn ages_read_naturally() {
        assert_eq!(age(30), "a minute");
        assert_eq!(age(14 * 60), "14 minutes");
        assert_eq!(age(3 * 3_600), "3 hours");
        assert_eq!(age(2 * 86_400), "2 days");
    }

    #[test]
    fn only_limit_headers_are_kept() {
        assert!(limit_header("X-RateLimit-Remaining"));
        assert!(limit_header("Retry-After"));
        assert!(limit_header("x-rate-limit-ip"));
        assert!(!limit_header("content-type"));
    }
}
