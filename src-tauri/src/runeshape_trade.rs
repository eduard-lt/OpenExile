//! One manual trade lookup for a named gem missing from the economy feed.
//! Only known catalogue names and an optional level leave the PC.

use std::collections::HashMap;
use std::sync::{LazyLock, Mutex};
use std::time::{Duration, Instant};

use serde_json::{json, Value};

use crate::{rewards::Reward, trade, trade_api};

type Quotes = HashMap<(String, String), (Instant, String)>;
static QUOTES: LazyLock<Mutex<Quotes>> = LazyLock::new(Default::default);
const TTL: Duration = Duration::from_secs(300);

fn query(gem: &str) -> Option<Value> {
    let (name, level) = match gem
        .strip_suffix(')')
        .and_then(|s| s.rsplit_once(" (Level "))
    {
        Some((base, level)) => (base, Some(level.parse::<u8>().ok()?)),
        None => (gem, None),
    };
    let base = trade::index()
        .bases
        .iter()
        .find(|b| b.eq_ignore_ascii_case(name))?;
    let mut filters = json!({});
    if let Some(level) = level {
        filters["misc_filters"] = json!({"filters":{"gem_level":{"min":level,"max":level}}});
    }
    Some(json!({
        "query":{"type":base,"status":{"option":"available"},"stats":[{"type":"and","filters":[]}],"filters":filters},
        "sort":{"price":"asc"}
    }))
}

fn lookup(league: &str, query: &Value) -> Result<String, String> {
    let found = trade_api::search(league, query)?;
    if found.total == 0 {
        return Ok("No listings".into());
    }
    let listings = trade_api::fetch(&found)?;
    let first = listings
        .iter()
        .find(|p| p.amount > 0.0)
        .ok_or("No priced listings returned")?;
    let unit = match first.currency.as_str() {
        "divine" => "div",
        "exalted" => "ex",
        other => other,
    };
    let scope = if query["query"]["filters"]["misc_filters"].is_null() {
        " · any level"
    } else {
        ""
    };
    Ok(format!("{} {unit}{scope}", first.amount))
}

// Pick the nearest unchecked row, or work from the top when the pointer is outside.
fn select(
    rewards: &mut [Reward],
    league: &str,
    pointer: Option<f32>,
    quotes: &Quotes,
) -> Option<(String, Value)> {
    let mut next = None;
    let mut nearest = f32::INFINITY;
    for reward in rewards {
        let Some((gem, y)) = &reward.gem else {
            continue;
        };
        if reward.total.is_some() {
            continue;
        }
        if let Some((_, price)) = quotes.get(&(league.to_owned(), gem.clone())) {
            reward.trade_label = Some(price.clone());
            continue;
        }
        let Some(q) = query(gem) else {
            reward.trade_label = Some("Unknown gem".into());
            continue;
        };
        reward.trade_label = Some("Unchecked".into());
        let distance = pointer.map_or(0.0, |p| (p - y).abs());
        if distance < nearest {
            nearest = distance;
            next = Some((gem.clone(), q));
        }
    }
    next
}

pub fn check(rewards: &mut [Reward], league: &str, pointer: Option<f32>, key: &str) -> String {
    let next = {
        let mut quotes = QUOTES.lock().unwrap();
        quotes.retain(|_, (time, _)| time.elapsed() < TTL);
        select(rewards, league, pointer, &quotes)
    };
    if let Some((name, q)) = next {
        let quote = lookup(league, &q);
        let label = match &quote {
            Ok(value) => {
                QUOTES.lock().unwrap().insert(
                    (league.to_owned(), name.clone()),
                    (Instant::now(), value.clone()),
                );
                value.clone()
            }
            Err(_) => "Check failed".into(),
        };
        for reward in rewards.iter_mut() {
            if reward.gem.as_ref().is_some_and(|(gem, _)| gem == &name) {
                reward.trade_label = Some(label.clone());
            }
        }
        if let Err(reason) = quote {
            return match trade_api::waiting() {
                Some(wait) => format!("Trade limit · wait {}s", wait.as_secs() + 1),
                None => format!("Trade · {reason}"),
            };
        }
    }
    if rewards
        .iter()
        .any(|r| r.trade_label.as_deref() == Some("Unchecked"))
    {
        format!("Trade · {key} for next gem")
    } else {
        "Trade · lowest asks · 5 min cache".into()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::rewards::{rewards, TextLine};

    #[test]
    fn exact_level_and_catalogue_only() {
        let q = query("Skyfall (Level 20)").unwrap();
        assert_eq!(q["query"]["type"], "Skyfall");
        assert_eq!(
            q["query"]["filters"]["misc_filters"]["filters"]["gem_level"],
            json!({"min":20,"max":20})
        );
        assert!(query("Skyfall").unwrap()["query"]["filters"]["misc_filters"].is_null());
        assert!(query("Healing Runes").is_some());
        assert!(query("arbitrary screenshot text").is_none());
    }

    #[test]
    fn selects_one_unchecked_gem_by_position_and_league() {
        let lines = [
            "Skill Level 20: Skyfall",
            "Support: Healing Runes",
            "Skill: Skyfall",
        ]
        .map(|s| TextLine {
            text: s.into(),
            ..Default::default()
        });
        let mut rows = rewards(&lines, &[]);
        for (i, row) in rows.iter_mut().enumerate() {
            row.gem.as_mut().unwrap().1 = i as f32 * 100.0;
        }
        let mut cache = Quotes::new();
        assert_eq!(
            select(&mut rows, "A", Some(105.0), &cache).unwrap().0,
            "Healing Runes"
        );
        cache.insert(
            ("A".into(), "Skyfall (Level 20)".into()),
            (Instant::now(), "2 div".into()),
        );
        assert_eq!(
            select(&mut rows, "A", None, &cache).unwrap().0,
            "Healing Runes"
        );
        assert_eq!(rows[0].trade_label.as_deref(), Some("2 div"));
        assert_eq!(rows[2].trade_label.as_deref(), Some("Unchecked"));
        assert_eq!(
            select(&mut rows, "B", None, &cache).unwrap().0,
            "Skyfall (Level 20)"
        );
    }
}
