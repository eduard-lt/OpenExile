//! Item trade search: turns the text of a copied item into a search on the official
//! trade site (see "Item trade search" in docs/PLAN.md).
//!
//! Nothing here talks to the network. `trade_api.rs` sends the search, and the link
//! mode puts the same search in the link.

use std::collections::HashMap;
use std::sync::OnceLock;
use std::time::Duration;

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

pub const SITE: &str = "https://www.pathofexile.com";

/// The trade site's stats, base types and unique names (`npm run trade-data`).
#[derive(Deserialize)]
pub struct Data {
    /// (id, text) pairs such as ("explicit.stat_3299347043", "# to maximum Life").
    stats: Vec<(String, String)>,
    bases: Vec<String>,
    /// (name, base type) pairs.
    uniques: Vec<(String, String)>,
}

pub struct Index {
    stats: HashMap<String, String>,
    bases: Vec<String>,
    uniques: Vec<(String, String)>,
}

impl Index {
    pub fn new(data: Data) -> Self {
        let mut stats = HashMap::new();
        for (id, text) in data.stats {
            // Some texts appear twice; the first one is the common one.
            stats.entry(text).or_insert(id);
        }
        Self {
            stats,
            bases: data.bases,
            uniques: data.uniques,
        }
    }

    /// The longest known base type inside a name, such as "Chain Mail" in
    /// "Hale Chain Mail of the Whelpling".
    fn base_in(&self, name: &str) -> Option<String> {
        if self.bases.iter().any(|base| base == name) {
            return Some(name.to_string());
        }
        self.bases
            .iter()
            .filter(|base| contains_words(name, base))
            .max_by_key(|base| base.len())
            .cloned()
    }
}

/// Whether `part` appears in `text` as whole words.
fn contains_words(text: &str, part: &str) -> bool {
    text.match_indices(part).any(|(start, _)| {
        let end = start + part.len();
        (start == 0 || text[..start].ends_with(' '))
            && (end == text.len() || text[end..].starts_with(' '))
    })
}

/// The data shipped with the app.
pub fn index() -> &'static Index {
    static INDEX: OnceLock<Index> = OnceLock::new();
    INDEX.get_or_init(|| {
        let data: Data = serde_json::from_str(include_str!("../data/trade.json"))
            .expect("src-tauri/data/trade.json is valid");
        Index::new(data)
    })
}

#[derive(Clone, Debug, PartialEq)]
pub struct StatFilter {
    pub id: String,
    pub min: Option<f64>,
    pub max: Option<f64>,
}

#[derive(Clone, Debug, PartialEq)]
pub struct Search {
    /// Only for uniques.
    pub name: Option<String>,
    pub base: String,
    /// `Some(true)` for uniques, `Some(false)` for other gear, `None` for the rest
    /// (currency, gems and similar).
    pub unique: Option<bool>,
    pub stats: Vec<StatFilter>,
    /// Modifier lines that the trade site has no stat for, so they are left out.
    pub skipped: usize,
    /// The item says "Corrupted": it is searched among corrupted items only, and an
    /// item without it among uncorrupted ones.
    pub corrupted: bool,
}

/// A property line such as "Armour: 120", "Item Level: 45" or "Requirements:", which is
/// never a modifier. Judged line by line: a section can hold both (owner's report,
/// 2026-12-16: a magic coin's modifiers were skipped with its whole section).
fn is_property_line(line: &str) -> bool {
    line.ends_with(':') || line.contains(": ")
}

/// Mods with these marks are not explicit modifiers.
const OTHER_MODS: [&str; 8] = [
    "(implicit)",
    "(rune)",
    "(enchant)",
    "(augment)",
    "(desecrated)",
    "(fractured)",
    "(crafted)",
    "(scourge)",
];

/// Weapons and armour have their own defences or damage; their modifiers for those are
/// "local" on the trade site.
const LOCAL_PROPERTIES: [&str; 7] = [
    "Armour:",
    "Evasion Rating:",
    "Energy Shield:",
    "Physical Damage:",
    "Attacks per Second:",
    "Block chance:",
    "Critical Hit Chance:",
];

/// "+80 to maximum Life" becomes ("# to maximum Life", [80]). A sign in front of a
/// number is part of the number.
pub fn template(line: &str) -> (String, Vec<f64>) {
    let mut text = String::new();
    let mut values = Vec::new();
    let chars: Vec<char> = line.chars().collect();
    let mut i = 0;
    while i < chars.len() {
        let signed = (chars[i] == '+' || chars[i] == '-')
            && chars.get(i + 1).is_some_and(char::is_ascii_digit)
            && (i == 0 || chars[i - 1] == ' ' || chars[i - 1] == '(');
        if chars[i].is_ascii_digit() || signed {
            let start = i;
            i += 1;
            while i < chars.len()
                && (chars[i].is_ascii_digit()
                    || (chars[i] == '.' && chars.get(i + 1).is_some_and(char::is_ascii_digit)))
            {
                i += 1;
            }
            let number: String = chars[start..i].iter().collect();
            values.push(number.trim_start_matches('+').parse().unwrap_or(0.0));
            text.push('#');
        } else {
            text.push(chars[i]);
            i += 1;
        }
    }
    (text, values)
}

/// The trade site's stat for one modifier line, or None if it has none.
fn stat_for(index: &Index, line: &str, local: bool) -> Option<StatFilter> {
    let (text, values) = template(line);
    if values.is_empty() {
        // Lines without numbers (such as "Dazes on Hit") are searched as present.
        return index.stats.get(&text).map(|id| StatFilter {
            id: id.clone(),
            min: None,
            max: None,
        });
    }
    // Ranges such as "Adds 5 to 10" are searched by their average, like the site does.
    let value = values.iter().sum::<f64>() / values.len() as f64;
    let lookup = |text: &str| {
        let local_text = format!("{text} (Local)");
        local
            .then(|| index.stats.get(&local_text))
            .flatten()
            .or_else(|| index.stats.get(text))
            .cloned()
    };
    if let Some(id) = lookup(&text) {
        return Some(StatFilter {
            id,
            min: Some(value),
            max: None,
        });
    }
    // "10% reduced X" is listed as "#% increased X" with a negative value.
    for (from, to) in [(" reduced ", " increased "), (" less ", " more ")] {
        if text.contains(from) {
            if let Some(id) = lookup(&text.replacen(from, to, 1)) {
                return Some(StatFilter {
                    id,
                    min: None,
                    max: Some(-value),
                });
            }
        }
    }
    None
}

/// Reads an item as the game copies it (Ctrl+C) and makes a search for it.
pub fn parse(text: &str, index: &Index) -> Result<Search, String> {
    let text = text.replace('\r', "");
    let sections: Vec<Vec<&str>> = text
        .split("--------")
        .map(|section| {
            section
                .lines()
                .map(str::trim)
                .filter(|line| !line.is_empty())
                .collect()
        })
        .filter(|lines: &Vec<&str>| !lines.is_empty())
        .collect();
    let header = sections.first().ok_or("The clipboard has no item.")?;
    let rarity = header
        .iter()
        .find_map(|line| line.strip_prefix("Rarity: "))
        .ok_or("That does not look like a copied item.")?;
    let names: Vec<&str> = header
        .iter()
        .copied()
        .filter(|line| !line.starts_with("Item Class: ") && !line.starts_with("Rarity: "))
        .collect();
    let first = *names.first().ok_or("The item has no name.")?;
    let last = *names.last().unwrap();
    let identified = !sections
        .iter()
        .flatten()
        .any(|line| *line == "Unidentified");
    let local = sections.iter().flatten().any(|line| {
        LOCAL_PROPERTIES
            .iter()
            .any(|property| line.starts_with(property))
    });

    let (name, base, unique) = match rarity {
        "Unique" => {
            let base = if names.len() > 1 { last } else { first };
            let name = (names.len() > 1).then(|| first.to_string());
            // An unidentified unique only shows its base; search the base.
            let known = name
                .as_ref()
                .is_some_and(|name| index.uniques.iter().any(|(unique, _)| unique == name));
            (name.filter(|_| known), base.to_string(), Some(true))
        }
        "Rare" => (None, last.to_string(), Some(false)),
        "Magic" | "Normal" => {
            let base = index
                .base_in(first)
                .ok_or_else(|| format!("The trade site does not know the base type of {first}."))?;
            (None, base, Some(false))
        }
        // Currency, gems and the like are searched by what they are.
        _ => (None, last.to_string(), None),
    };
    if !index.bases.contains(&base) && !index.uniques.iter().any(|(_, b)| *b == base) {
        return Err(format!("The trade site does not know {base}."));
    }

    let corrupted = sections
        .iter()
        .skip(1)
        .flatten()
        .any(|line| *line == "Corrupted");
    let mut stats = Vec::new();
    let mut skipped = 0;
    // Uniques are found by name; their modifiers are always the same kind.
    if identified && unique == Some(false) {
        for section in sections.iter().skip(1) {
            for line in section {
                if is_property_line(line) || OTHER_MODS.iter().any(|mark| line.ends_with(mark)) {
                    continue;
                }
                match stat_for(index, line, local) {
                    Some(filter) => stats.push(filter),
                    // Flavour text, "Corrupted" and similar lines have numbers rarely;
                    // only lines with numbers count as skipped modifiers.
                    None if line.chars().any(|c| c.is_ascii_digit()) => skipped += 1,
                    None => {}
                }
            }
        }
    }
    Ok(Search {
        name,
        base,
        unique,
        stats,
        skipped,
        corrupted,
    })
}

fn number(value: f64) -> Value {
    if value.fract() == 0.0 && value.abs() < 1e15 {
        json!(value as i64)
    } else {
        json!((value * 100.0).round() / 100.0)
    }
}

/// The search as the trade site reads it: listed items that are online, cheapest first.
pub fn query(search: &Search) -> Value {
    let filters: Vec<Value> = search
        .stats
        .iter()
        .map(|stat| {
            let mut value = serde_json::Map::new();
            if let Some(min) = stat.min {
                value.insert("min".into(), number(min));
            }
            if let Some(max) = stat.max {
                value.insert("max".into(), number(max));
            }
            if value.is_empty() {
                json!({ "id": stat.id })
            } else {
                json!({ "id": stat.id, "value": value })
            }
        })
        .collect();
    let mut query = json!({
        "status": { "option": "online" },
        "type": search.base,
        "stats": [{ "type": "and", "filters": filters }],
    });
    if let Some(name) = &search.name {
        query["name"] = json!(name);
    }
    if let Some(unique) = search.unique {
        let option = if unique { "unique" } else { "nonunique" };
        let corrupted = if search.corrupted { "true" } else { "false" };
        query["filters"] = json!({
            "type_filters": { "filters": { "rarity": { "option": option } } },
            "misc_filters": { "filters": { "corrupted": { "option": corrupted } } },
        });
    }
    json!({ "query": query, "sort": { "price": "asc" } })
}

/// Percent-encodes everything but letters, digits and `-_.~`.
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

/// The trade page for a league.
pub fn search_page(league: &str) -> String {
    format!("{SITE}/trade2/search/poe2/{}", encode(league))
}

/// Link mode: the search goes inside the link, and the trade site runs it when the page
/// opens. The app itself sends nothing.
pub fn link(league: &str, query: &Value) -> String {
    format!("{}?q={}", search_page(league), encode(&query.to_string()))
}

/// The page of a search the API already made.
pub fn result_page(league: &str, id: &str) -> String {
    format!("{}/{}", search_page(league), encode(id))
}

/// The league most players are in: the first trade league that is not Standard,
/// Hardcore or a hardcore version. The trade site lists the current league first.
pub fn current_league(leagues: &[String]) -> Option<String> {
    leagues
        .iter()
        .find(|league| {
            let lower = league.to_ascii_lowercase();
            lower != "standard" && lower != "hardcore" && !lower.starts_with("hc ")
        })
        .cloned()
}

/// One listing from the trade site's fetch, as the price check shows it. Mirrors
/// `Listing` in src/price-check.ts. No account or character names: the overlay does not
/// need them.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Listing {
    pub amount: f64,
    /// The trade site's currency id, such as "exalted" or "divine".
    pub currency: String,
    /// When it was listed, as the site sends it ("2026-12-16T10:00:00Z").
    pub listed: Option<String>,
    /// Whether the seller is online in the league now.
    pub online: bool,
    /// How many are in the stack, for currency and other stackable items.
    pub stack: Option<u64>,
}

/// Reads the fetch answer: listings with a price, in the order sent (cheapest first).
pub fn listings(body: &str) -> Option<Vec<Listing>> {
    let value: Value = serde_json::from_str(body).ok()?;
    let results = value.get("result")?.as_array()?;
    Some(
        results
            .iter()
            .filter_map(|result| {
                let listing = result.get("listing")?;
                let price = listing.get("price")?;
                let amount = price.get("amount")?.as_f64()?;
                let currency = price.get("currency")?.as_str()?.to_string();
                let online = listing
                    .get("account")
                    .and_then(|account| account.get("online"))
                    .is_some_and(|online| !online.is_null());
                Some(Listing {
                    amount,
                    currency,
                    listed: listing
                        .get("indexed")
                        .and_then(Value::as_str)
                        .map(str::to_string),
                    online,
                    stack: result
                        .get("item")
                        .and_then(|item| item.get("stackSize"))
                        .and_then(Value::as_u64),
                })
            })
            .collect(),
    )
}

/// How long to send nothing after a response, from the trade site's rate-limit headers.
/// `header` gets a header by its lower-case name. Each rule lists "max:period:restricted"
/// and its state "count:period:penalty"; at the limit, wait one full period, and when
/// restricted, wait the penalty.
pub fn wait_after(status: u16, header: impl Fn(&str) -> Option<String>) -> Duration {
    let mut wait = 0u64;
    if status == 429 {
        let retry = header("retry-after").and_then(|value| value.trim().parse().ok());
        wait = wait.max(retry.unwrap_or(60));
    }
    let numbers = |text: &str| -> Vec<Vec<u64>> {
        text.split(',')
            .map(|part| {
                part.split(':')
                    .map(|n| n.trim().parse().unwrap_or(0))
                    .collect()
            })
            .collect()
    };
    for rule in header("x-rate-limit-rules").unwrap_or_default().split(',') {
        let rule = rule.trim().to_ascii_lowercase();
        if rule.is_empty() {
            continue;
        }
        let (Some(limits), Some(states)) = (
            header(&format!("x-rate-limit-{rule}")),
            header(&format!("x-rate-limit-{rule}-state")),
        ) else {
            continue;
        };
        for (limit, state) in numbers(&limits).iter().zip(numbers(&states).iter()) {
            let (Some(&max), Some(&period)) = (limit.first(), limit.get(1)) else {
                continue;
            };
            let count = state.first().copied().unwrap_or(0);
            let penalty = state.get(2).copied().unwrap_or(0);
            if penalty > 0 {
                wait = wait.max(penalty);
            }
            if count >= max {
                wait = wait.max(period);
            }
        }
    }
    Duration::from_secs(wait)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn test_index() -> Index {
        let stats = [
            ("explicit.life", "# to maximum Life"),
            ("explicit.fire", "#% to Fire Resistance"),
            ("explicit.cold", "#% to Cold Resistance"),
            ("explicit.armour_local", "#% increased Armour (Local)"),
            ("explicit.armour", "#% increased Armour"),
            ("explicit.phys", "Adds # to # Physical Damage"),
            ("explicit.speed", "#% increased Movement Speed"),
            ("explicit.daze", "Dazes on Hit"),
            ("explicit.life_again", "# to maximum Life"),
        ];
        Index::new(Data {
            stats: stats
                .iter()
                .map(|(id, text)| (id.to_string(), text.to_string()))
                .collect(),
            bases: [
                "Chain Mail",
                "Mail",
                "Leather Boots",
                "Divine Orb",
                "Gold Ring",
            ]
            .map(String::from)
            .to_vec(),
            uniques: vec![("Andvarius".into(), "Gold Ring".into())],
        })
    }

    const RARE: &str = "Item Class: Body Armours\r
Rarity: Rare\r
Doom Shell\r
Chain Mail\r
--------\r
Armour: 120\r
--------\r
Requirements:\r
Level: 33\r
--------\r
Item Level: 45\r
--------\r
+10% to Fire Resistance (rune)\r
--------\r
+60 to maximum Life\r
+20% to Cold Resistance\r
30% increased Armour\r
Some line the site does not have 5\r
";

    #[test]
    fn numbers_become_hashes_and_keep_their_values() {
        assert_eq!(
            template("+80 to maximum Life"),
            ("# to maximum Life".into(), vec![80.0])
        );
        assert_eq!(
            template("Adds 5 to 10 Physical Damage"),
            ("Adds # to # Physical Damage".into(), vec![5.0, 10.0])
        );
        assert_eq!(
            template("-12% to Fire Resistance"),
            ("#% to Fire Resistance".into(), vec![-12.0])
        );
        assert_eq!(template("1.5% of x"), ("#% of x".into(), vec![1.5]));
    }

    #[test]
    fn a_rare_is_searched_by_base_and_explicit_modifiers() {
        let search = parse(RARE, &test_index()).unwrap();
        assert_eq!(search.name, None);
        assert_eq!(search.base, "Chain Mail");
        assert_eq!(search.unique, Some(false));
        let ids: Vec<&str> = search.stats.iter().map(|s| s.id.as_str()).collect();
        // The rune line is left out; armour on armour is the local stat.
        assert_eq!(
            ids,
            ["explicit.life", "explicit.cold", "explicit.armour_local"]
        );
        assert_eq!(search.stats[0].min, Some(60.0));
        assert_eq!(search.skipped, 1);
    }

    #[test]
    fn jewellery_uses_the_global_stat() {
        let ring = "Item Class: Rings\nRarity: Rare\nGale Loop\nGold Ring\n--------\nItem Level: 70\n--------\n30% increased Armour\n";
        let search = parse(ring, &test_index()).unwrap();
        assert_eq!(search.stats[0].id, "explicit.armour");
    }

    #[test]
    fn a_magic_item_finds_its_base_inside_its_name() {
        let boots = "Item Class: Boots\nRarity: Magic\nHale Leather Boots of Speed\n--------\nItem Level: 10\n--------\n10% increased Movement Speed\n";
        let search = parse(boots, &test_index()).unwrap();
        assert_eq!(search.base, "Leather Boots");
        assert_eq!(search.stats.len(), 1);
    }

    #[test]
    fn modifiers_next_to_a_property_line_are_still_searched() {
        // A section can mix a property line with modifiers; only the property is skipped.
        let coin = "Item Class: Coins\nRarity: Magic\nHale Leather Boots - Mastery: Ruin\n--------\nItem Level: 68\n--------\nMastery: Ruin\n+60 to maximum Life\nDazes on Hit\n--------\nCorrupted\n";
        let search = parse(coin, &test_index()).unwrap();
        assert_eq!(search.base, "Leather Boots");
        let ids: Vec<&str> = search.stats.iter().map(|s| s.id.as_str()).collect();
        assert_eq!(ids, ["explicit.life", "explicit.daze"]);
        assert!(search.corrupted);
        let query = query(&search);
        assert_eq!(
            query["query"]["filters"]["misc_filters"]["filters"]["corrupted"]["option"],
            "true"
        );
    }

    #[test]
    fn the_longest_base_wins_and_only_whole_words_count() {
        let index = test_index();
        assert_eq!(
            index.base_in("Sturdy Chain Mail"),
            Some("Chain Mail".into())
        );
        assert_eq!(index.base_in("Mailbox"), None);
    }

    #[test]
    fn a_unique_is_searched_by_name_without_modifiers() {
        let ring = "Item Class: Rings\nRarity: Unique\nAndvarius\nGold Ring\n--------\nItem Level: 70\n--------\n+20% to Fire Resistance\n";
        let search = parse(ring, &test_index()).unwrap();
        assert_eq!(search.name.as_deref(), Some("Andvarius"));
        assert_eq!(search.unique, Some(true));
        assert!(search.stats.is_empty());
    }

    #[test]
    fn currency_is_searched_by_what_it_is() {
        let orb = "Item Class: Stackable Currency\nRarity: Currency\nDivine Orb\n--------\nStack Size: 1/20\n";
        let search = parse(orb, &test_index()).unwrap();
        assert_eq!((search.base.as_str(), search.unique), ("Divine Orb", None));
    }

    #[test]
    fn reduced_is_searched_as_negative_increased() {
        let index = test_index();
        let filter = stat_for(&index, "10% reduced Movement Speed", false).unwrap();
        assert_eq!(filter.id, "explicit.speed");
        assert_eq!((filter.min, filter.max), (None, Some(-10.0)));
    }

    #[test]
    fn ranges_use_their_average_and_lines_without_numbers_match_as_present() {
        let index = test_index();
        let phys = stat_for(&index, "Adds 5 to 10 Physical Damage", true).unwrap();
        assert_eq!(phys.min, Some(7.5));
        let daze = stat_for(&index, "Dazes on Hit", false).unwrap();
        assert_eq!((daze.min, daze.max), (None, None));
    }

    #[test]
    fn unidentified_items_and_unknown_items_are_handled() {
        let index = test_index();
        let unid = "Item Class: Body Armours\nRarity: Rare\nChain Mail\n--------\nUnidentified\n";
        let search = parse(unid, &index).unwrap();
        assert!(search.stats.is_empty());
        assert!(parse("hello", &index).is_err());
        assert!(parse("Rarity: Rare\nThing\nNot A Base\n", &index).is_err());
    }

    #[test]
    fn the_query_has_the_shape_the_trade_site_expects() {
        let search = parse(RARE, &test_index()).unwrap();
        let query = query(&search);
        assert_eq!(query["query"]["type"], "Chain Mail");
        assert_eq!(query["query"]["status"]["option"], "online");
        assert_eq!(
            query["query"]["filters"]["type_filters"]["filters"]["rarity"]["option"],
            "nonunique"
        );
        let first = &query["query"]["stats"][0]["filters"][0];
        assert_eq!(first["id"], "explicit.life");
        assert_eq!(first["value"]["min"].to_string(), "60");
        assert_eq!(query["sort"]["price"], "asc");
        assert!(query["query"].get("name").is_none());
        assert_eq!(
            query["query"]["filters"]["misc_filters"]["filters"]["corrupted"]["option"],
            "false"
        );
    }

    #[test]
    fn links_are_encoded() {
        assert_eq!(
            search_page("HC Conquerors of Wraeclast"),
            "https://www.pathofexile.com/trade2/search/poe2/HC%20Conquerors%20of%20Wraeclast"
        );
        let link = link("Standard", &json!({ "a": "b c" }));
        assert_eq!(
            link,
            "https://www.pathofexile.com/trade2/search/poe2/Standard?q=%7B%22a%22%3A%22b%20c%22%7D"
        );
        assert_eq!(
            result_page("Standard", "Ab12"),
            "https://www.pathofexile.com/trade2/search/poe2/Standard/Ab12"
        );
    }

    #[test]
    fn the_current_league_is_the_first_softcore_challenge_league() {
        let leagues = |names: &[&str]| names.iter().map(|n| n.to_string()).collect::<Vec<_>>();
        assert_eq!(
            current_league(&leagues(&[
                "Conquerors of Wraeclast",
                "HC Conquerors of Wraeclast",
                "Standard",
                "Hardcore"
            ])),
            Some("Conquerors of Wraeclast".into())
        );
        assert_eq!(
            current_league(&leagues(&["HC Foo", "Standard", "Bar"])),
            Some("Bar".into())
        );
        assert_eq!(current_league(&leagues(&["Standard", "Hardcore"])), None);
    }

    #[test]
    fn reads_listings_without_names_and_skips_unpriced_ones() {
        let body = r#"{"result":[
            {"id":"a","listing":{"indexed":"2026-12-16T10:00:00Z","account":{"name":"Someone",
              "online":{"league":"Conquerors of Wraeclast"},"lastCharacterName":"X"},
              "price":{"type":"~price","amount":12,"currency":"exalted"}},
             "item":{"name":"","typeLine":"Divine Orb","stackSize":3}},
            {"id":"b","listing":{"indexed":"2026-12-15T10:00:00Z","account":{"name":"Other","online":null},
              "price":{"type":"~b/o","amount":1.5,"currency":"divine"}},"item":{}},
            {"id":"c","listing":{"account":{"name":"NoPrice"}},"item":{}},
            null
        ]}"#;
        let found = listings(body).unwrap();
        assert_eq!(found.len(), 2);
        assert_eq!(found[0].amount, 12.0);
        assert_eq!(found[0].currency, "exalted");
        assert!(found[0].online);
        assert_eq!(found[0].stack, Some(3));
        assert_eq!(found[0].listed.as_deref(), Some("2026-12-16T10:00:00Z"));
        assert!(!found[1].online);
        assert_eq!(found[1].stack, None);
        assert_eq!(listings("nonsense"), None);
        assert_eq!(listings(r#"{"result":[]}"#), Some(vec![]));
    }

    #[test]
    fn rate_limit_headers_decide_how_long_to_wait() {
        let headers = |state: &'static str| {
            move |name: &str| match name {
                "x-rate-limit-rules" => Some("Ip".to_string()),
                "x-rate-limit-ip" => Some("5:10:60,15:60:300".to_string()),
                "x-rate-limit-ip-state" => Some(state.to_string()),
                _ => None,
            }
        };
        assert_eq!(wait_after(200, headers("1:10:0,2:60:0")), Duration::ZERO);
        assert_eq!(
            wait_after(200, headers("5:10:0,6:60:0")),
            Duration::from_secs(10)
        );
        assert_eq!(
            wait_after(200, headers("5:10:0,15:60:0")),
            Duration::from_secs(60)
        );
        assert_eq!(
            wait_after(200, headers("6:10:60,6:60:0")),
            Duration::from_secs(60)
        );
        assert_eq!(wait_after(429, |_| None), Duration::from_secs(60));
        assert_eq!(
            wait_after(429, |name| (name == "retry-after")
                .then(|| "120".to_string())),
            Duration::from_secs(120)
        );
    }

    #[test]
    fn the_shipped_data_loads() {
        let index = index();
        assert!(index.stats.contains_key("# to maximum Life"));
        assert!(index.bases.iter().any(|base| base == "Chain Mail"));
    }
}
