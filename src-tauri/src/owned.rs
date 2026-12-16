//! "My listings" (roadmap Part 4c): the items the player has listed, found on the trade
//! site by their account name. This file only builds the search and reads the answer, so
//! it is tested without the app; my_listings.rs sends the requests.

use serde::Serialize;
use serde_json::{json, Value};

/// The search for every item one account has listed, in any status, most expensive
/// first, so the items that matter most come in the first fetch.
pub fn account_query(account: &str) -> Value {
    json!({
        "query": {
            "status": { "option": "any" },
            "stats": [{ "type": "and", "filters": [] }],
            "filters": {
                "trade_filters": {
                    "filters": { "account": { "input": account.trim() } }
                }
            }
        },
        "sort": { "price": "desc" }
    })
}

/// One of the player's listed items. Mirrors `Owned` in src/my-listings.ts.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Owned {
    /// The trade site's id of the listing.
    pub id: String,
    /// The unique or rare name; empty for other items.
    pub name: String,
    /// What the item is, such as "Chain Mail" or "Divine Orb".
    pub base: String,
    /// "Normal", "Magic", "Rare", "Unique", "Gem", "Currency" and the like.
    pub rarity: String,
    /// The item's picture on GGG's image server, as the site sends it.
    pub icon: Option<String>,
    pub item_level: Option<u64>,
    /// How many are in the stack; the price is for the whole stack.
    pub stack: Option<u64>,
    pub corrupted: bool,
    /// The asking price. Items without one have none.
    pub amount: Option<f64>,
    /// The trade site's currency id, such as "divine".
    pub currency: Option<String>,
    /// When it was listed (ISO time).
    pub listed: Option<String>,
    /// The item as the game copies it, rebuilt from the listing, for the price check.
    pub text: String,
}

/// Reads the fetch answer: every item, in the order sent.
pub fn read(body: &str) -> Option<Vec<Owned>> {
    let value: Value = serde_json::from_str(body).ok()?;
    let results = value.get("result")?.as_array()?;
    Some(
        results
            .iter()
            .filter(|result| !result.is_null())
            .filter_map(|result| {
                let item = result.get("item")?;
                let listing = result.get("listing");
                let price = listing.and_then(|listing| listing.get("price"));
                let string = |value: Option<&Value>| {
                    value.and_then(Value::as_str).map(plain).unwrap_or_default()
                };
                Some(Owned {
                    id: string(result.get("id")),
                    name: string(item.get("name")),
                    base: base_of(item),
                    rarity: rarity(item),
                    icon: item.get("icon").and_then(Value::as_str).map(str::to_string),
                    item_level: item.get("ilvl").and_then(Value::as_u64),
                    stack: item.get("stackSize").and_then(Value::as_u64),
                    corrupted: item
                        .get("corrupted")
                        .and_then(Value::as_bool)
                        .unwrap_or(false),
                    amount: price
                        .and_then(|price| price.get("amount"))
                        .and_then(Value::as_f64),
                    currency: price
                        .and_then(|price| price.get("currency"))
                        .and_then(Value::as_str)
                        .map(str::to_string),
                    listed: listing
                        .and_then(|listing| listing.get("indexed"))
                        .and_then(Value::as_str)
                        .map(str::to_string),
                    text: item_text(item),
                })
            })
            .collect(),
    )
}

/// The trade site writes some words as links, such as "[Strength|Strength]" or
/// "[Critical]". Keeps the words the game shows: after the bar, or the whole word.
pub fn plain(text: &str) -> String {
    let mut out = String::new();
    let mut rest = text;
    while let Some(start) = rest.find('[') {
        let Some(len) = rest[start..].find(']') else {
            break;
        };
        out.push_str(&rest[..start]);
        let inside = &rest[start + 1..start + len];
        out.push_str(inside.rsplit('|').next().unwrap_or(inside));
        rest = &rest[start + len + 1..];
    }
    out.push_str(rest);
    out
}

/// The rarity line as the game copies it.
fn rarity(item: &Value) -> String {
    if let Some(rarity) = item.get("rarity").and_then(Value::as_str) {
        return rarity.to_string();
    }
    match item.get("frameType").and_then(Value::as_u64) {
        Some(0) => "Normal",
        Some(1) => "Magic",
        Some(2) => "Rare",
        Some(3) => "Unique",
        Some(4) => "Gem",
        Some(6) => "Divination Card",
        _ => "Currency",
    }
    .to_string()
}

fn base_of(item: &Value) -> String {
    let type_line = item.get("typeLine").and_then(Value::as_str);
    let base = item.get("baseType").and_then(Value::as_str);
    plain(base.or(type_line).unwrap_or_default())
}

/// A property line: "Quality: +20%", or the name with its values put in where it says
/// "{0}", or the name alone.
fn property(property: &Value) -> Option<String> {
    let name = plain(property.get("name")?.as_str()?);
    let values: Vec<String> = property
        .get("values")
        .and_then(Value::as_array)
        .map(|values| {
            values
                .iter()
                .filter_map(|value| value.get(0).and_then(Value::as_str).map(plain))
                .collect()
        })
        .unwrap_or_default();
    if name.contains("{0}") {
        let mut line = name;
        for (i, value) in values.iter().enumerate() {
            line = line.replace(&format!("{{{i}}}"), value);
        }
        return Some(line);
    }
    if values.is_empty() {
        return (!name.is_empty()).then_some(name);
    }
    Some(format!("{name}: {}", values.join(", ")))
}

/// The modifier lists of a listing, with the mark the game puts after each kind.
const MODS: [(&str, &str); 6] = [
    ("enchantMods", " (enchant)"),
    ("runeMods", " (rune)"),
    ("implicitMods", " (implicit)"),
    ("fracturedMods", " (fractured)"),
    ("explicitMods", ""),
    ("desecratedMods", " (desecrated)"),
];

/// A modifier's words: PoE 2's trade site sends each one as an object with its
/// "description" (and its stat hash and tier); older answers send plain strings.
fn mod_text(entry: &Value) -> Option<&str> {
    entry
        .as_str()
        .or_else(|| entry.get("description").and_then(Value::as_str))
}

/// The item as the game would copy it, rebuilt from the listing, so the price check's
/// reader (trade::parse) can make a search from it. No item class: the fetch has none.
pub fn item_text(item: &Value) -> String {
    let str_of = |key: &str| item.get(key).and_then(Value::as_str).map(plain);
    let rarity = rarity(item);
    let mut header = vec![format!("Rarity: {rarity}")];
    let name = str_of("name").unwrap_or_default();
    let type_line = str_of("typeLine").unwrap_or_default();
    match rarity.as_str() {
        "Rare" | "Unique" => {
            if !name.is_empty() {
                header.push(name);
            }
            header.push(base_of(item));
        }
        // Magic items carry their affixes in the type line, as the game shows them.
        _ => header.push(type_line),
    }
    let mut sections = vec![header];

    let lines = |key: &str| -> Vec<String> {
        item.get(key)
            .and_then(Value::as_array)
            .map(|list| list.iter().filter_map(property).collect())
            .unwrap_or_default()
    };
    let properties = lines("properties");
    if !properties.is_empty() {
        sections.push(properties);
    }
    let sockets = item
        .get("sockets")
        .and_then(Value::as_array)
        .map_or(0, Vec::len);
    if sockets > 0 {
        sections.push(vec![format!("Sockets: {}", vec!["S"; sockets].join(" "))]);
    }
    if let Some(level) = item.get("ilvl").and_then(Value::as_u64).filter(|l| *l > 0) {
        sections.push(vec![format!("Item Level: {level}")]);
    }
    for (key, mark) in MODS {
        let mods: Vec<String> = item
            .get(key)
            .and_then(Value::as_array)
            .map(|list| {
                list.iter()
                    .filter_map(mod_text)
                    .flat_map(|line| plain(line).lines().map(str::to_string).collect::<Vec<_>>())
                    .map(|line| format!("{line}{mark}"))
                    .collect()
            })
            .unwrap_or_default();
        if !mods.is_empty() {
            sections.push(mods);
        }
    }
    if item.get("identified").and_then(Value::as_bool) == Some(false) {
        sections.push(vec!["Unidentified".into()]);
    }
    if item.get("corrupted").and_then(Value::as_bool) == Some(true) {
        sections.push(vec!["Corrupted".into()]);
    }
    sections
        .iter()
        .map(|lines| lines.join("\n"))
        .collect::<Vec<_>>()
        .join("\n--------\n")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_search_is_by_account_in_any_status() {
        let query = account_query(" Exile#1234 ");
        assert_eq!(query["query"]["status"]["option"], "any");
        assert_eq!(
            query["query"]["filters"]["trade_filters"]["filters"]["account"]["input"],
            "Exile#1234"
        );
        assert_eq!(query["sort"]["price"], "desc");
    }

    #[test]
    fn link_words_keep_what_the_game_shows() {
        assert_eq!(plain("+12 to [Strength|Strength]"), "+12 to Strength");
        assert_eq!(
            plain("[Critical|Critical Hit] Chance +[2]%"),
            "Critical Hit Chance +2%"
        );
        assert_eq!(plain("no links"), "no links");
        assert_eq!(plain("broken [link"), "broken [link");
    }

    fn fetched() -> String {
        json!({ "result": [
            {
                "id": "abc",
                "listing": {
                    "indexed": "2026-12-16T10:00:00Z",
                    "price": { "type": "~price", "amount": 3, "currency": "divine" },
                    "account": { "name": "Exile#1234" }
                },
                "item": {
                    "rarity": "Rare", "name": "Doom Shell", "typeLine": "Chain Mail",
                    "baseType": "Chain Mail", "ilvl": 80, "identified": true,
                    "icon": "https://web.poecdn.com/x.png",
                    "properties": [
                        { "name": "[Quality]", "values": [["+20%", 1]], "displayMode": 0 },
                        { "name": "[Armour]", "values": [["480", 1]], "displayMode": 0 }
                    ],
                    "sockets": [{ "type": "rune" }, { "type": "rune" }],
                    "implicitMods": ["+5% to [Resistances|Fire Resistance]"],
                    "explicitMods": [
                        {
                            "description": "+80 to maximum Life",
                            "domain": "explicit",
                            "hash": "stat.explicit.stat_3299347043",
                            "mods": [{ "name": "Hale", "tier": "P5" }]
                        },
                        "+30% to [Resistances|Cold Resistance]"
                    ],
                    "corrupted": true
                }
            },
            null,
            {
                "id": "def",
                "listing": { "price": { "amount": 150, "currency": "exalted" } },
                "item": { "frameType": 5, "typeLine": "Divine Orb", "stackSize": 2 }
            }
        ]})
        .to_string()
    }

    #[test]
    fn reads_items_and_prices() {
        let items = read(&fetched()).unwrap();
        assert_eq!(items.len(), 2);
        let rare = &items[0];
        assert_eq!(rare.name, "Doom Shell");
        assert_eq!(rare.base, "Chain Mail");
        assert_eq!(rare.rarity, "Rare");
        assert_eq!(rare.amount, Some(3.0));
        assert_eq!(rare.currency.as_deref(), Some("divine"));
        assert!(rare.corrupted);
        let orb = &items[1];
        assert_eq!(orb.rarity, "Currency");
        assert_eq!(orb.base, "Divine Orb");
        assert_eq!(orb.stack, Some(2));
        assert_eq!(orb.listed, None);
    }

    #[test]
    fn rebuilds_the_text_the_game_would_copy() {
        let items = read(&fetched()).unwrap();
        assert_eq!(
            items[0].text,
            "Rarity: Rare\nDoom Shell\nChain Mail\n--------\nQuality: +20%\nArmour: 480\n\
             --------\nSockets: S S\n--------\nItem Level: 80\n--------\n\
             +5% to Fire Resistance (implicit)\n--------\n+80 to maximum Life\n\
             +30% to Cold Resistance\n--------\nCorrupted"
        );
        assert_eq!(items[1].text, "Rarity: Currency\nDivine Orb");
    }

    #[test]
    fn properties_fill_in_their_values() {
        let line = property(&json!({
            "name": "Grants {0} of {1}", "values": [["3", 0], ["[Skill|Fireball]", 0]],
            "displayMode": 3
        }));
        assert_eq!(line.as_deref(), Some("Grants 3 of Fireball"));
        assert_eq!(
            property(&json!({ "name": "Two Hand Mace", "values": [] })).as_deref(),
            Some("Two Hand Mace")
        );
    }
}
