//! Reads trade whispers from lines of the game log (Client.txt), for the trading helper
//! (owner's decision, 2026-12-16; see docs/RULES.md). Only lines that are incoming
//! whispers asking to buy are used; everything else is ignored. Nothing here acts in the
//! game or sends anything anywhere.

use serde::Serialize;

/// Someone wants to buy something the player listed. Mirrors `Whisper` in
/// src/trade-helper.ts.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Whisper {
    /// The buyer's character name, shown only in the overlay.
    pub buyer: String,
    /// The item as the trade site wrote it, such as "Headhunter Leather Belt".
    pub item: String,
    /// How many, for "10 Divine Orb" style whispers; 1 otherwise.
    pub count: f64,
    /// The price offered for all of them, if the whisper has one.
    pub amount: Option<f64>,
    /// The currency of the price as written, such as "divine" or "Exalted Orb".
    pub currency: Option<String>,
    pub league: Option<String>,
    /// "Sell"; position: left 3, top 5 — kept as written, for finding the item.
    pub stash: Option<String>,
}

/// Reads one log line. `None` for anything that is not an incoming buy whisper.
pub fn parse(line: &str) -> Option<Whisper> {
    let line = line.trim_end_matches(['\r', '\n']);
    let from = line.find("@From ")?;
    let rest = &line[from + "@From ".len()..];
    let (who, message) = rest.split_once(": ")?;
    // A guild tag can come first: "<TAG> Name".
    let buyer = match who.trim().strip_prefix('<') {
        Some(tagged) => tagged.split_once('>')?.1.trim(),
        None => who.trim(),
    };
    if buyer.is_empty() || buyer.contains(' ') {
        return None;
    }
    let message = message.trim();
    let offer = after_any(
        message,
        &[
            "Hi, I would like to buy your ",
            "Hi, I'd like to buy your ",
            "Hello, I would like to buy your ",
        ],
    )?;
    let (mut whisper, rest) = parse_offer(offer)?;
    whisper.buyer = buyer.to_string();
    if let Some(stash) = rest
        .find("(stash tab ")
        .map(|at| &rest[at + "(stash tab ".len()..])
    {
        whisper.stash = Some(stash.trim_end_matches(')').trim().to_string());
    }
    Some(whisper)
}

fn after_any<'a>(text: &'a str, starts: &[&str]) -> Option<&'a str> {
    starts.iter().find_map(|start| text.strip_prefix(start))
}

/// "X listed for 5 divine in League (stash ...)" or "10 Divine Orb for my 2000 Exalted
/// Orb in League." Gives the whisper without buyer and stash, and the text after the
/// league.
fn parse_offer(text: &str) -> Option<(Whisper, &str)> {
    let blank = |item: &str| Whisper {
        buyer: String::new(),
        item: item.trim().to_string(),
        count: 1.0,
        amount: None,
        currency: None,
        league: None,
        stash: None,
    };
    if let Some((item, rest)) = text.split_once(" listed for ") {
        // "5 divine in Conquerors of Wraeclast (stash tab ...)"
        let (price, after) = rest.split_once(" in ")?;
        let (amount, currency) = price.trim().split_once(' ')?;
        let mut whisper = blank(item);
        whisper.amount = Some(number(amount)?);
        whisper.currency = Some(currency.trim().to_string());
        let (league, tail) = league_and_tail(after);
        whisper.league = league;
        return Some((whisper, tail));
    }
    if let Some((wanted, rest)) = text.split_once(" for my ") {
        // "10 Divine Orb for my 2000 Exalted Orb in League."
        let (count, item) = wanted.trim().split_once(' ')?;
        let (price, after) = rest.split_once(" in ")?;
        let (amount, currency) = price.trim().split_once(' ')?;
        let mut whisper = blank(item);
        whisper.count = number(count)?;
        whisper.amount = Some(number(amount)?);
        whisper.currency = Some(currency.trim().to_string());
        let (league, tail) = league_and_tail(after);
        whisper.league = league;
        return Some((whisper, tail));
    }
    // "X in League (stash tab ...)": no price given.
    let (item, after) = text.rsplit_once(" in ")?;
    let mut whisper = blank(item);
    let (league, tail) = league_and_tail(after);
    whisper.league = league;
    Some((whisper, tail))
}

/// "Conquerors of Wraeclast (stash tab ...)" → the league, and the rest.
fn league_and_tail(text: &str) -> (Option<String>, &str) {
    let end = text.find(" (").unwrap_or(text.len());
    let league = text[..end].trim().trim_end_matches('.').trim();
    (
        (!league.is_empty()).then(|| league.to_string()),
        &text[end..],
    )
}

fn number(text: &str) -> Option<f64> {
    text.trim()
        .replace(',', "")
        .parse::<f64>()
        .ok()
        .filter(|n| n.is_finite() && *n > 0.0)
}

#[cfg(test)]
mod tests {
    use super::*;

    const PREFIX: &str = "2026/12/16 12:34:56 123456789 cff94598 [INFO Client 12345] ";

    #[test]
    fn reads_a_trade_site_whisper() {
        let line = format!(
            "{PREFIX}@From Buyer_Name: Hi, I would like to buy your Headhunter Leather Belt listed for 5 divine in Conquerors of Wraeclast (stash tab \"Sell\"; position: left 3, top 5)\r\n"
        );
        let whisper = parse(&line).unwrap();
        assert_eq!(whisper.buyer, "Buyer_Name");
        assert_eq!(whisper.item, "Headhunter Leather Belt");
        assert_eq!(whisper.count, 1.0);
        assert_eq!(whisper.amount, Some(5.0));
        assert_eq!(whisper.currency.as_deref(), Some("divine"));
        assert_eq!(whisper.league.as_deref(), Some("Conquerors of Wraeclast"));
        assert_eq!(
            whisper.stash.as_deref(),
            Some("\"Sell\"; position: left 3, top 5")
        );
    }

    #[test]
    fn reads_a_guild_tag_decimals_and_no_stash() {
        let line = format!(
            "{PREFIX}@From <GUILD> Name: Hi, I would like to buy your Divine Orb listed for 1.5 exalted in Standard"
        );
        let whisper = parse(&line).unwrap();
        assert_eq!(whisper.buyer, "Name");
        assert_eq!(whisper.amount, Some(1.5));
        assert_eq!(whisper.league.as_deref(), Some("Standard"));
        assert_eq!(whisper.stash, None);
    }

    #[test]
    fn reads_a_bulk_currency_whisper() {
        let line = format!(
            "{PREFIX}@From Name: Hi, I'd like to buy your 10 Divine Orb for my 2,000 Exalted Orb in Conquerors of Wraeclast."
        );
        let whisper = parse(&line).unwrap();
        assert_eq!(whisper.item, "Divine Orb");
        assert_eq!(whisper.count, 10.0);
        assert_eq!(whisper.amount, Some(2000.0));
        assert_eq!(whisper.currency.as_deref(), Some("Exalted Orb"));
        assert_eq!(whisper.league.as_deref(), Some("Conquerors of Wraeclast"));
    }

    #[test]
    fn reads_a_whisper_without_a_price() {
        let line = format!(
            "{PREFIX}@From Name: Hi, I would like to buy your Gale Coil Sapphire Ring in Conquerors of Wraeclast (stash tab \"x\"; position: left 1, top 1)"
        );
        let whisper = parse(&line).unwrap();
        assert_eq!(whisper.item, "Gale Coil Sapphire Ring");
        assert_eq!(whisper.amount, None);
        assert_eq!(whisper.league.as_deref(), Some("Conquerors of Wraeclast"));
    }

    #[test]
    fn ignores_everything_else() {
        for line in [
            format!("{PREFIX}@To Name: Hi, I would like to buy your X listed for 5 divine in L"),
            format!("{PREFIX}@From Name: hello there"),
            format!("{PREFIX}: You have entered Clearfell."),
            format!("{PREFIX}#Name: Hi, I would like to buy your X listed for 5 divine in L"),
            format!(
                "{PREFIX}@From Name: Hi, I would like to buy your X listed for lots divine in L"
            ),
            String::new(),
        ] {
            assert_eq!(parse(&line), None, "{line}");
        }
    }
}
