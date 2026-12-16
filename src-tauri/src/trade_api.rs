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

#[derive(Deserialize)]
struct Found {
    id: String,
    #[serde(default)]
    total: u64,
}

#[derive(Deserialize)]
struct Failure {
    error: FailureText,
}

#[derive(Deserialize)]
struct FailureText {
    message: String,
}

/// Sends one search. Gives the search's id and how many items it found.
pub fn search(league: &str, query: &Value) -> Result<(String, u64), String> {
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
        let found: Found = serde_json::from_str(&body)
            .map_err(|_| "the trade site answered in an unknown way".to_string())?;
        return Ok((found.id, found.total));
    }
    let reason = serde_json::from_str::<Failure>(&body)
        .map(|failure| failure.error.message)
        .unwrap_or_else(|_| format!("HTTP {status}"));
    Err(format!("the trade site said: {reason}"))
}

#[derive(Deserialize)]
struct Leagues {
    result: Vec<League>,
}

#[derive(Deserialize)]
struct League {
    id: String,
}

/// The trade site's current leagues. Only asked when the player clicks "Load leagues".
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
