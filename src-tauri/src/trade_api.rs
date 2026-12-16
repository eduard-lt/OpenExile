//! The only place the app talks to the trade site (owner's decision, 2026-12-15; see
//! docs/RULES.md). One search request per key press, never retried, and nothing at all
//! while the trade site's rate-limit headers say to wait.

use std::sync::Mutex;
use std::time::{Duration, Instant};

use serde::Deserialize;
use serde_json::Value;

use crate::trade::{self, SITE};

/// Names the app to the trade site, as GGG asks of tools.
pub const USER_AGENT: &str = concat!(
    "OpenExile/",
    env!("CARGO_PKG_VERSION"),
    " (+https://github.com/eduard-lt/OpenExile)"
);

/// The current league, asked once per run when the player has not picked one.
static CURRENT_LEAGUE: Mutex<Option<String>> = Mutex::new(None);

/// No request before this time, set from the rate-limit headers.
static WAIT_UNTIL: Mutex<Option<Instant>> = Mutex::new(None);

fn agent() -> ureq::Agent {
    ureq::Agent::config_builder()
        .http_status_as_error(false)
        .timeout_global(Some(Duration::from_secs(10)))
        .user_agent(USER_AGENT)
        .build()
        .into()
}

/// How long until the next request may go, if it must wait.
pub fn waiting() -> Option<Duration> {
    let until = (*WAIT_UNTIL.lock().unwrap())?;
    until.checked_duration_since(Instant::now())
}

fn remember_wait(status: u16, headers: &ureq::http::HeaderMap) {
    let wait = trade::wait_after(status, |name| {
        headers
            .get(name)
            .and_then(|value| value.to_str().ok())
            .map(str::to_string)
    });
    if !wait.is_zero() {
        *WAIT_UNTIL.lock().unwrap() = Some(Instant::now() + wait);
    }
}

/// A search the trade site ran: its id, how many items it found, and the ids of the
/// first ones in price order.
#[derive(Deserialize)]
pub struct Found {
    pub id: String,
    #[serde(default)]
    pub total: u64,
    #[serde(default)]
    pub result: Vec<String>,
}

#[derive(Deserialize)]
struct Failure {
    error: FailureText,
}

#[derive(Deserialize)]
struct FailureText {
    message: String,
}

/// Sends one search.
pub fn search(league: &str, query: &Value) -> Result<Found, String> {
    if let Some(wait) = waiting() {
        return Err(format!(
            "the trade site asked to wait {} more seconds",
            wait.as_secs() + 1
        ));
    }
    let url = format!("{SITE}/api/trade2/search/poe2/{}", trade::encode(league));
    let mut response = agent()
        .post(&url)
        .header("Accept", "application/json")
        .send_json(query)
        .map_err(|error| format!("could not reach the trade site ({error})"))?;
    let status = response.status().as_u16();
    remember_wait(status, response.headers());
    let body = response
        .body_mut()
        .read_to_string()
        .map_err(|error| format!("could not read the answer ({error})"))?;
    if status == 200 {
        return serde_json::from_str(&body)
            .map_err(|_| "the trade site answered in an unknown way".to_string());
    }
    let reason = serde_json::from_str::<Failure>(&body)
        .map(|failure| failure.error.message)
        .unwrap_or_else(|_| format!("HTTP {status}"));
    Err(format!("the trade site said: {reason}"))
}

/// Fetches the listings of the first items a search found (at most 10, the site's
/// limit). Sent once, right after the search of the same key press; never retried.
pub fn fetch(search: &Found) -> Result<Vec<trade::Listing>, String> {
    let ids: Vec<String> = search.result.iter().take(10).cloned().collect();
    if ids.is_empty() {
        return Ok(Vec::new());
    }
    let body = fetch_body(&search.id, &ids)?;
    trade::listings(&body).ok_or_else(|| "the listings came in an unknown way".to_string())
}

/// One fetch of up to 10 items of a search, by their ids; the answer as the site sent
/// it. Sent once per manual action, never retried.
pub fn fetch_body(search_id: &str, ids: &[String]) -> Result<String, String> {
    if let Some(wait) = waiting() {
        return Err(format!(
            "the trade site asked to wait {} more seconds",
            wait.as_secs() + 1
        ));
    }
    let url = format!(
        "{SITE}/api/trade2/fetch/{}?query={}&realm=poe2",
        ids.iter()
            .take(10)
            .map(|id| trade::encode(id))
            .collect::<Vec<_>>()
            .join(","),
        trade::encode(search_id)
    );
    let mut response = agent()
        .get(&url)
        .header("Accept", "application/json")
        .call()
        .map_err(|error| format!("could not reach the trade site ({error})"))?;
    let status = response.status().as_u16();
    remember_wait(status, response.headers());
    let body = response
        .body_mut()
        .with_config()
        .limit(8 * 1024 * 1024)
        .read_to_string()
        .map_err(|error| format!("could not read the listings ({error})"))?;
    if status != 200 {
        let reason = serde_json::from_str::<Failure>(&body)
            .map(|failure| failure.error.message)
            .unwrap_or_else(|_| format!("HTTP {status}"));
        return Err(format!("the trade site said: {reason}"));
    }
    Ok(body)
}

#[derive(Deserialize)]
struct Leagues {
    result: Vec<League>,
}

#[derive(Deserialize)]
struct League {
    id: String,
}

/// The league to search in: the player's choice, or else the current league, asked
/// from the trade site once per run (Standard if that fails).
pub fn league_for(chosen: &str) -> String {
    if !chosen.trim().is_empty() {
        return chosen.trim().to_string();
    }
    let mut current = CURRENT_LEAGUE.lock().unwrap();
    if current.is_none() {
        *current = leagues().ok().and_then(|list| trade::current_league(&list));
    }
    current.clone().unwrap_or_else(|| "Standard".into())
}

/// The trade site's current leagues: on the player's click of "Load leagues", or once
/// per run when no league is chosen and the API is on.
pub fn leagues() -> Result<Vec<String>, String> {
    let mut response = agent()
        .get(&format!("{SITE}/api/trade2/data/leagues"))
        .call()
        .map_err(|error| format!("Could not reach the trade site ({error})."))?;
    let status = response.status().as_u16();
    remember_wait(status, response.headers());
    if status != 200 {
        return Err(format!("The trade site answered HTTP {status}."));
    }
    let leagues: Leagues = response
        .body_mut()
        .read_json()
        .map_err(|_| "The trade site answered in an unknown way.".to_string())?;
    Ok(leagues.result.into_iter().map(|league| league.id).collect())
}
