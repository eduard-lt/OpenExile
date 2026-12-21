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
    /// (kind, text) to id, where the kind is the id's group ("explicit", "implicit", ...).
    pub(crate) stats: HashMap<(String, String), String>,
    pub(crate) bases: Vec<String>,
    pub(crate) uniques: Vec<(String, String)>,
}

impl Index {
    pub fn new(data: Data) -> Self {
        let mut stats = HashMap::new();
        for (id, text) in data.stats {
            let kind = id.split_once('.').map_or("explicit", |(kind, _)| kind);
            // Some texts appear twice; the first one is the common one.
            stats.entry((kind.to_string(), text)).or_insert(id);
        }
        Self {
            stats,
            bases: data.bases,
            uniques: data.uniques,
        }
    }

    /// The trade site's stat id for a modifier text of one kind. Data made before
    /// implicit and rune stats were included has explicit stats only; the trade site
    /// uses the same number for every kind, so the explicit one is renamed then.
    fn stat(&self, kind: &str, text: &str) -> Option<String> {
        if let Some(id) = self.stats.get(&(kind.to_string(), text.to_string())) {
            return Some(id.clone());
        }
        if kind == "explicit" || self.stats.keys().any(|(known, _)| known == kind) {
            return None;
        }
        let explicit = self
            .stats
            .get(&("explicit".to_string(), text.to_string()))?;
        let number = explicit
            .split_once('.')
            .map_or(explicit.as_str(), |(_, n)| n);
        Some(format!("{kind}.{number}"))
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

/// One modifier of the item, which the price check can search for. Mirrors `StatFilter`
/// in src/price-check.ts.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StatFilter {
    /// The trade site's stat id; empty when the site has no stat for the line.
    pub id: String,
    /// The line as the item shows it, without its mark such as "(implicit)".
    pub text: String,
    /// "explicit", "implicit", "rune", "enchant", "fractured" or "desecrated".
    pub kind: String,
    /// The rolled value as the trade site counts it (ranges as their average, "reduced"
    /// as negative "increased"). None for lines without numbers.
    pub value: Option<f64>,
    pub min: Option<f64>,
    pub max: Option<f64>,
    /// Whether the search includes it. The player turns modifiers on and off.
    pub enabled: bool,
}

/// The item's own numbers, read from its text, for the filters next to them.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ItemInfo {
    pub item_class: Option<String>,
    /// The trade site's category for the item class, such as "armour.chest".
    pub category: Option<String>,
    pub item_level: Option<f64>,
    pub quality: Option<f64>,
    pub rune_sockets: Option<f64>,
    pub gem_level: Option<f64>,
    pub waystone_tier: Option<f64>,
}

/// Item filters of the search; a None leaves that filter out. Mirrors `ItemFilters` in
/// src/price-check.ts.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Filters {
    /// Any base of the item's category instead of its own base type.
    pub any_base: bool,
    pub item_level: Option<f64>,
    pub quality: Option<f64>,
    pub rune_sockets: Option<f64>,
    pub gem_level: Option<f64>,
    pub waystone_tier: Option<f64>,
    /// Some(true): corrupted only; Some(false): uncorrupted only; None: either.
    pub corrupted: Option<bool>,
    /// Which listings: "securable" (instant buyout), "available" (instant buyout or seller
    /// online), "online" or "any". Empty means "online", the price check's first choice.
    #[serde(default)]
    pub listing: String,
    /// Only listings from the last "1day", "3days", "1week", "2weeks", "1month" or
    /// "2months"; None for any time.
    #[serde(default)]
    pub listed: Option<String>,
    /// One listing per seller, so one seller's many copies do not fill the list.
    #[serde(default)]
    pub one_per_seller: bool,
}

/// The listing choices the trade site knows; anything else is searched as "online".
pub(crate) const LISTING: [&str; 4] = ["securable", "available", "online", "any"];
const LISTED: [&str; 6] = ["1day", "3days", "1week", "2weeks", "1month", "2months"];

/// Mirrors `Search` in src/price-check.ts.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Search {
    /// Only for uniques.
    pub name: Option<String>,
    pub base: String,
    /// `Some(true)` for uniques, `Some(false)` for other gear, `None` for the rest
    /// (currency, gems and similar).
    pub unique: Option<bool>,
    /// Every modifier line in the item's order, matched or not.
    pub stats: Vec<StatFilter>,
    /// Modifier lines that the trade site has no stat for, so they are left out.
    pub skipped: usize,
    /// The item says "Corrupted".
    pub corrupted: bool,
    pub info: ItemInfo,
    pub filters: Filters,
}

/// The trade site's category for a PoE 2 item class ("Item Class: Body Armours").
pub fn category_for(item_class: &str) -> Option<&'static str> {
    Some(match item_class {
        "Amulets" => "accessory.amulet",
        "Rings" => "accessory.ring",
        "Belts" => "accessory.belt",
        "Body Armours" => "armour.chest",
        "Helmets" => "armour.helmet",
        "Gloves" => "armour.gloves",
        "Boots" => "armour.boots",
        "Shields" => "armour.shield",
        "Bucklers" => "armour.buckler",
        "Foci" => "armour.focus",
        "Quivers" => "armour.quiver",
        "Bows" => "weapon.bow",
        "Crossbows" => "weapon.crossbow",
        "Quarterstaves" => "weapon.warstaff",
        "Staves" => "weapon.staff",
        "Wands" => "weapon.wand",
        "Sceptres" => "weapon.sceptre",
        "Spears" => "weapon.spear",
        "Flails" => "weapon.flail",
        "Claws" => "weapon.claw",
        "Daggers" => "weapon.dagger",
        "Talismans" => "weapon.talisman",
        "Traps" => "weapon.trap",
        "One Hand Maces" => "weapon.onemace",
        "Two Hand Maces" => "weapon.twomace",
        "One Hand Swords" => "weapon.onesword",
        "Two Hand Swords" => "weapon.twosword",
        "One Hand Axes" => "weapon.oneaxe",
        "Two Hand Axes" => "weapon.twoaxe",
        "Jewels" => "jewel",
        "Charms" => "flask.charm",
        "Life Flasks" => "flask.life",
        "Mana Flasks" => "flask.mana",
        "Waystones" => "map.waystone",
        "Tablet" | "Tablets" | "Precursor Tablets" => "map.tablet",
        "Relics" => "sanctum.relic",
        "Skill Gems" => "gem.activegem",
        "Support Gems" => "gem.supportgem",
        "Meta Gems" => "gem.metagem",
        _ => return None,
    })
}

/// A property line such as "Armour: 120", "Item Level: 45" or "Requirements:", which is
/// never a modifier. Judged line by line: a section can hold both (owner's report,
/// 2026-12-16: a magic coin's modifiers were skipped with its whole section).
fn is_property_line(line: &str) -> bool {
    line.ends_with(':') || line.contains(": ")
}

/// The marks the game puts after a modifier that is not a plain explicit one, and the
/// trade site's stat group for each. Fractured and desecrated modifiers are explicit
/// modifiers on the trade site. None: not searched (no such stats on PoE 2's site).
const MARKS: [(&str, Option<&str>); 8] = [
    ("(implicit)", Some("implicit")),
    ("(rune)", Some("rune")),
    ("(augment)", Some("rune")),
    ("(enchant)", Some("enchant")),
    ("(desecrated)", Some("explicit")),
    ("(fractured)", Some("explicit")),
    ("(crafted)", None),
    ("(scourge)", None),
];

/// A line's mark, its search group and the line without the mark.
fn split_mark(line: &str) -> (&'static str, Option<&'static str>, &str) {
    for (mark, group) in MARKS {
        if let Some(text) = line.strip_suffix(mark) {
            let label = &mark[1..mark.len() - 1];
            return (label, group, text.trim_end());
        }
    }
    ("explicit", Some("explicit"), line)
}

/// The first number in a property's value, such as 20 in "+20% (augmented)".
fn first_number(text: &str) -> Option<f64> {
    template(text).1.first().copied()
}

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

/// The trade site's stat for one modifier line of a stat group, or None if it has none.
/// The result is turned on; `parse` decides which ones stay on.
fn stat_for(index: &Index, line: &str, group: &str, local: bool) -> Option<StatFilter> {
    let (text, values) = template(line);
    let filter = |id: String, value: Option<f64>, min, max| StatFilter {
        id,
        text: line.to_string(),
        kind: group.to_string(),
        value,
        min,
        max,
        enabled: true,
    };
    if values.is_empty() {
        // Lines without numbers (such as "Dazes on Hit") are searched as present.
        return index
            .stat(group, &text)
            .map(|id| filter(id, None, None, None));
    }
    // Ranges such as "Adds 5 to 10" are searched by their average, like the site does.
    let value = values.iter().sum::<f64>() / values.len() as f64;
    let lookup = |text: &str| {
        let local_text = format!("{text} (Local)");
        local
            .then(|| index.stat(group, &local_text))
            .flatten()
            .or_else(|| index.stat(group, text))
    };
    if let Some(id) = lookup(&text) {
        return Some(filter(id, Some(value), Some(value), None));
    }
    // "10% reduced X" is listed as "#% increased X" with a negative value.
    for (from, to) in [(" reduced ", " increased "), (" less ", " more ")] {
        if text.contains(from) {
            if let Some(id) = lookup(&text.replacen(from, to, 1)) {
                return Some(filter(id, Some(-value), None, Some(-value)));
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
    if identified && unique.is_some() {
        for section in sections.iter().skip(1) {
            for line in section {
                if is_property_line(line) {
                    continue;
                }
                let (label, group, text) = split_mark(line);
                let Some(group) = group else { continue };
                match stat_for(index, text, group, local) {
                    Some(mut filter) => {
                        filter.kind = label.to_string();
                        // Uniques are found by name, so their modifiers start off; implicit
                        // and rune modifiers come with the base or are added by the
                        // player, so they start off too.
                        filter.enabled = unique == Some(false) && group == "explicit";
                        stats.push(filter);
                    }
                    // Flavour text, "Corrupted" and similar lines have numbers rarely;
                    // only lines with numbers count as unmatched modifiers.
                    None if text.chars().any(|c| c.is_ascii_digit()) => {
                        if unique == Some(false) && group == "explicit" {
                            skipped += 1;
                        }
                        stats.push(StatFilter {
                            id: String::new(),
                            text: text.to_string(),
                            kind: label.to_string(),
                            value: None,
                            min: None,
                            max: None,
                            enabled: false,
                        });
                    }
                    None => {}
                }
            }
        }
    }
    if unique == Some(false) {
        add_pseudo_totals(&mut stats);
    }
    let info = item_info(header, &sections);
    let filters = Filters {
        corrupted: unique.map(|_| corrupted),
        // A gem's level and a waystone's tier change its price the most.
        gem_level: info.gem_level,
        waystone_tier: info.waystone_tier,
        ..Filters::default()
    };
    Ok(Search {
        name,
        base,
        unique,
        stats,
        skipped,
        corrupted,
        info,
        filters,
    })
}

/// A total the trade site adds up over every modifier ("pseudo" stats), such as total
/// elemental resistance: which pseudo stat, its words, and what each line adds to it.
struct Total {
    id: &'static str,
    words: &'static str,
    parts: fn(&str) -> f64,
}

/// How much of each resistance a modifier text gives, per one of its value.
fn resistances(text: &str) -> [f64; 4] {
    let mut out = [0.0; 4];
    let Some(rest) = text.strip_prefix("#% to ") else {
        return out;
    };
    if rest == "all Elemental Resistances" {
        return [1.0, 1.0, 1.0, 0.0];
    }
    let Some(names) = rest
        .strip_suffix(" Resistances")
        .or_else(|| rest.strip_suffix(" Resistance"))
    else {
        return out;
    };
    for (i, element) in ["Fire", "Cold", "Lightning", "Chaos"].iter().enumerate() {
        if names.split(" and ").any(|name| name == *element) {
            out[i] = 1.0;
        }
    }
    out
}

/// How much of each attribute a modifier text gives, per one of its value.
fn attributes(text: &str) -> [f64; 3] {
    let Some(names) = text.strip_prefix("# to ") else {
        return [0.0; 3];
    };
    if names == "all Attributes" {
        return [1.0; 3];
    }
    let mut out = [0.0; 3];
    for (i, attribute) in ["Strength", "Dexterity", "Intelligence"].iter().enumerate() {
        if names.split(" and ").any(|name| name == *attribute) {
            out[i] = 1.0;
        }
    }
    out
}

const TOTALS: [Total; 9] = [
    Total {
        id: "pseudo.pseudo_total_elemental_resistance",
        words: "total Elemental Resistance",
        parts: |t| resistances(t)[..3].iter().sum(),
    },
    Total {
        id: "pseudo.pseudo_total_resistance",
        words: "total Resistance",
        parts: |t| resistances(t).iter().sum(),
    },
    Total {
        id: "pseudo.pseudo_total_life",
        words: "total maximum Life",
        parts: |t| f64::from(u8::from(t == "# to maximum Life")),
    },
    Total {
        id: "pseudo.pseudo_total_mana",
        words: "total maximum Mana",
        parts: |t| f64::from(u8::from(t == "# to maximum Mana")),
    },
    Total {
        id: "pseudo.pseudo_total_strength",
        words: "total Strength",
        parts: |t| attributes(t)[0],
    },
    Total {
        id: "pseudo.pseudo_total_dexterity",
        words: "total Dexterity",
        parts: |t| attributes(t)[1],
    },
    Total {
        id: "pseudo.pseudo_total_intelligence",
        words: "total Intelligence",
        parts: |t| attributes(t)[2],
    },
    Total {
        id: "pseudo.pseudo_total_attributes",
        words: "total Attributes",
        parts: |t| attributes(t).iter().sum(),
    },
    Total {
        id: "pseudo.pseudo_total_chaos_resistance",
        words: "total Chaos Resistance",
        parts: |t| resistances(t)[3],
    },
];

/// Adds the totals that two or more lines add to, as Awakened PoE Trade does: buyers
/// search "total resistance", not each resistance. A total starts on and the lines in
/// it start off, so an item with fire and cold resistance is found by its sum. A total
/// that only repeats a smaller one (all resistances are elemental) is left out.
fn add_pseudo_totals(stats: &mut Vec<StatFilter>) {
    let mut totals = Vec::new();
    let mut covered: Vec<usize> = Vec::new();
    let mut last_sum = None;
    for total in &TOTALS {
        let mut sum = 0.0;
        let mut lines = Vec::new();
        for (i, stat) in stats.iter().enumerate() {
            let (Some(value), false) = (stat.value, stat.id.is_empty()) else {
                continue;
            };
            let share = (total.parts)(&template(&stat.text).0);
            if share > 0.0 {
                sum += share * value;
                lines.push(i);
            }
        }
        // The same lines as the total before it (total resistance without chaos): skip.
        if lines.len() < 2 || last_sum == Some((lines.clone(), sum)) {
            continue;
        }
        last_sum = Some((lines.clone(), sum));
        covered.extend(lines);
        totals.push(StatFilter {
            id: total.id.to_string(),
            text: format!("+{} {}", number(sum), total.words),
            kind: "pseudo".into(),
            value: Some(sum),
            min: Some(sum),
            max: None,
            enabled: true,
        });
    }
    for i in covered {
        stats[i].enabled = false;
    }
    // Totals first: they are what the search is about.
    stats.splice(0..0, totals);
}

/// Reads the item class and the numbers the item filters use.
fn item_info(header: &[&str], sections: &[Vec<&str>]) -> ItemInfo {
    let item_class = header
        .iter()
        .find_map(|line| line.strip_prefix("Item Class: "))
        .map(str::to_string);
    let category = item_class
        .as_deref()
        .and_then(category_for)
        .map(str::to_string);
    let is_gem = item_class
        .as_deref()
        .is_some_and(|class| class.ends_with("Gems"));
    let mut info = ItemInfo {
        item_class,
        category,
        ..ItemInfo::default()
    };
    for section in sections.iter().skip(1) {
        // "Level: 33" under "Requirements:" is the level needed, not the gem's level.
        let requirements = section
            .iter()
            .any(|line| line.starts_with("Requirements") || line.starts_with("Requires"));
        for line in section {
            let Some((property, value)) = line.split_once(": ") else {
                continue;
            };
            let number = first_number(value);
            match property {
                "Item Level" => info.item_level = number,
                "Quality" => info.quality = number,
                "Waystone Tier" => info.waystone_tier = number,
                "Level" if is_gem && !requirements => info.gem_level = number,
                "Sockets" => {
                    let count = value.split_whitespace().count();
                    info.rune_sockets = (count > 0).then_some(count as f64);
                }
                _ => {}
            }
        }
    }
    info
}

fn number(value: f64) -> Value {
    if value.fract() == 0.0 && value.abs() < 1e15 {
        json!(value as i64)
    } else {
        json!((value * 100.0).round() / 100.0)
    }
}

fn min(value: f64) -> Value {
    json!({ "min": number(value) })
}

/// The search as the trade site reads it: listed items that are online, cheapest first.
/// Only the modifiers that are turned on and have a trade stat are searched.
pub fn query(search: &Search) -> Value {
    let filters: Vec<Value> = search
        .stats
        .iter()
        .filter(|stat| stat.enabled && !stat.id.is_empty())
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
    let chosen = &search.filters;
    let category = search
        .info
        .category
        .as_ref()
        .filter(|_| chosen.any_base && search.name.is_none());
    let status = if LISTING.contains(&chosen.listing.as_str()) {
        chosen.listing.as_str()
    } else {
        "online"
    };
    let mut query = json!({
        "status": { "option": status },
        "stats": [{ "type": "and", "filters": filters }],
    });
    if category.is_none() {
        query["type"] = json!(search.base);
    }
    if let Some(name) = &search.name {
        query["name"] = json!(name);
    }
    let mut groups = serde_json::Map::new();
    let mut put = |group: &str, name: &str, value: Value| {
        let entry = groups
            .entry(group.to_string())
            .or_insert_with(|| json!({ "filters": {} }));
        entry["filters"][name] = value;
    };
    if let Some(unique) = search.unique {
        let option = if unique { "unique" } else { "nonunique" };
        put("type_filters", "rarity", json!({ "option": option }));
    }
    if let Some(category) = category {
        put("type_filters", "category", json!({ "option": category }));
    }
    if let Some(level) = chosen.item_level {
        put("type_filters", "ilvl", min(level));
    }
    if let Some(quality) = chosen.quality {
        put("type_filters", "quality", min(quality));
    }
    if let Some(sockets) = chosen.rune_sockets {
        put("equipment_filters", "rune_sockets", min(sockets));
    }
    if let Some(tier) = chosen.waystone_tier {
        put("map_filters", "map_tier", min(tier));
    }
    if let Some(level) = chosen.gem_level {
        put("misc_filters", "gem_level", min(level));
    }
    if let Some(corrupted) = chosen.corrupted {
        let option = if corrupted { "true" } else { "false" };
        put("misc_filters", "corrupted", json!({ "option": option }));
    }
    if let Some(listed) = chosen.listed.as_deref().filter(|l| LISTED.contains(l)) {
        put("trade_filters", "indexed", json!({ "option": listed }));
    }
    if chosen.one_per_seller {
        put("trade_filters", "collapse", json!({ "option": "true" }));
    }
    if !groups.is_empty() {
        query["filters"] = Value::Object(groups);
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
/// `Listing` in src/price-check.ts. Only the account name, which the clickable price
/// check shows (the trade site shows it to everyone); no character names.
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
    /// The seller's account name.
    pub seller: Option<String>,
    /// Sold by the seller's merchant, without a whisper (the listing has a fee).
    pub instant: bool,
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
                let account = listing.get("account");
                let online = account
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
                    seller: account
                        .and_then(|account| account.get("name"))
                        .and_then(Value::as_str)
                        .map(str::to_string),
                    instant: listing.get("fee").is_some_and(|fee| !fee.is_null()),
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
        let on: Vec<&str> = search
            .stats
            .iter()
            .filter(|s| s.enabled)
            .map(|s| s.id.as_str())
            .collect();
        // The rune line starts off; armour on armour is the local stat. The rune's fire
        // and the cold resistance are searched as one total, which comes first.
        assert_eq!(
            on,
            [
                "pseudo.pseudo_total_elemental_resistance",
                "explicit.life",
                "explicit.armour_local"
            ]
        );
        assert_eq!(search.stats[0].text, "+30 total Elemental Resistance");
        let life = &search.stats[2];
        assert_eq!((life.min, life.value), (Some(60.0), Some(60.0)));
        assert_eq!(life.text, "+60 to maximum Life");
        assert_eq!(search.skipped, 1);
        // Every line is listed, in the item's order, so the player can turn it on.
        let rune = &search.stats[1];
        assert_eq!((rune.kind.as_str(), rune.enabled), ("rune", false));
        // Old data has no rune stats: the explicit stat's number is used.
        assert_eq!(rune.id, "rune.fire");
        assert_eq!(rune.text, "+10% to Fire Resistance");
        let unmatched = search.stats.last().unwrap();
        assert_eq!((unmatched.id.as_str(), unmatched.enabled), ("", false));
        assert_eq!(search.info.item_level, Some(45.0));
        assert_eq!(search.info.category.as_deref(), Some("armour.chest"));
        assert_eq!(search.filters.corrupted, Some(false));
        assert_eq!(search.filters.item_level, None);
    }

    #[test]
    fn turned_off_modifiers_and_item_filters_change_the_query() {
        let mut search = parse(RARE, &test_index()).unwrap();
        // 0 total resistance, 1 rune, 2 life, 3 cold, 4 armour, 5 unmatched.
        search.stats[0].enabled = false;
        search.stats[2].enabled = false;
        search.stats[1].enabled = true;
        search.stats[3].enabled = true;
        search.stats[3].min = Some(25.0);
        search.stats[3].max = Some(30.0);
        search.filters = Filters {
            any_base: true,
            item_level: Some(80.0),
            quality: Some(20.0),
            rune_sockets: Some(2.0),
            corrupted: None,
            ..Filters::default()
        };
        let query = query(&search);
        let ids: Vec<&str> = query["query"]["stats"][0]["filters"]
            .as_array()
            .unwrap()
            .iter()
            .map(|f| f["id"].as_str().unwrap())
            .collect();
        assert_eq!(ids, ["rune.fire", "explicit.cold", "explicit.armour_local"]);
        let cold = &query["query"]["stats"][0]["filters"][1]["value"];
        assert_eq!(
            (cold["min"].to_string(), cold["max"].to_string()),
            ("25".into(), "30".into())
        );
        let filters = &query["query"]["filters"];
        assert!(query["query"].get("type").is_none());
        assert_eq!(
            filters["type_filters"]["filters"]["category"]["option"],
            "armour.chest"
        );
        assert_eq!(filters["type_filters"]["filters"]["ilvl"]["min"], 80);
        assert_eq!(filters["type_filters"]["filters"]["quality"]["min"], 20);
        assert_eq!(
            filters["equipment_filters"]["filters"]["rune_sockets"]["min"],
            2
        );
        assert!(filters.get("misc_filters").is_none());
    }

    #[test]
    fn resistances_and_attributes_add_up_to_pseudo_totals() {
        let mut index = test_index();
        for (id, text) in [
            ("explicit.light", "#% to Lightning Resistance"),
            ("explicit.allres", "#% to all Elemental Resistances"),
            ("explicit.chaos", "#% to Chaos Resistance"),
            ("explicit.str", "# to Strength"),
            ("explicit.strdex", "# to Strength and Dexterity"),
        ] {
            index
                .stats
                .insert(("explicit".into(), text.into()), id.into());
        }
        let ring = "Item Class: Rings\nRarity: Rare\nGale Loop\nGold Ring\n--------\nItem Level: 80\n--------\n+60 to maximum Life\n+20% to Cold Resistance\n+30% to Lightning Resistance\n+10% to all Elemental Resistances\n+12 to Strength\n";
        let search = parse(ring, &index).unwrap();
        let totals: Vec<(&str, &str, bool)> = search
            .stats
            .iter()
            .filter(|s| s.kind == "pseudo")
            .map(|s| (s.id.as_str(), s.text.as_str(), s.enabled))
            .collect();
        // 20 + 30 + 3 x 10; no chaos, so total resistance would only repeat it.
        assert_eq!(
            totals,
            [(
                "pseudo.pseudo_total_elemental_resistance",
                "+80 total Elemental Resistance",
                true
            )]
        );
        assert_eq!(search.stats[0].min, Some(80.0));
        // The lines in the total are off; life and strength stay on.
        let on: Vec<&str> = search
            .stats
            .iter()
            .filter(|s| s.enabled)
            .map(|s| s.id.as_str())
            .collect();
        assert_eq!(
            on,
            [
                "pseudo.pseudo_total_elemental_resistance",
                "explicit.life",
                "explicit.str"
            ]
        );

        let with_chaos = "Item Class: Rings\nRarity: Rare\nGale Loop\nGold Ring\n--------\n+20% to Cold Resistance\n+13% to Chaos Resistance\n+12 to Strength\n+5 to Strength and Dexterity\n";
        let search = parse(with_chaos, &index).unwrap();
        let totals: Vec<&str> = search
            .stats
            .iter()
            .filter(|s| s.kind == "pseudo")
            .map(|s| s.text.as_str())
            .collect();
        assert_eq!(
            totals,
            [
                "+33 total Resistance",
                "+17 total Strength",
                "+22 total Attributes"
            ]
        );
    }

    #[test]
    fn uniques_get_no_totals() {
        let ring = "Item Class: Rings\nRarity: Unique\nAndvarius\nGold Ring\n--------\n+20% to Cold Resistance\n+20% to Fire Resistance\n";
        let search = parse(ring, &test_index()).unwrap();
        assert!(search.stats.iter().all(|s| s.kind != "pseudo"));
    }

    #[test]
    fn listing_filters_go_in_the_status_and_trade_filters() {
        let mut search = parse(RARE, &test_index()).unwrap();
        assert_eq!(query(&search)["query"]["status"]["option"], "online");
        search.filters.listing = "securable".into();
        search.filters.listed = Some("3days".into());
        search.filters.one_per_seller = true;
        let query_with = query(&search);
        assert_eq!(query_with["query"]["status"]["option"], "securable");
        let trade = &query_with["query"]["filters"]["trade_filters"]["filters"];
        assert_eq!(trade["indexed"]["option"], "3days");
        assert_eq!(trade["collapse"]["option"], "true");
        // Unknown choices fall back instead of reaching the trade site.
        search.filters.listing = "everything".into();
        search.filters.listed = Some("forever".into());
        search.filters.one_per_seller = false;
        let fallback = query(&search);
        assert_eq!(fallback["query"]["status"]["option"], "online");
        assert!(fallback["query"]["filters"].get("trade_filters").is_none());
    }

    #[test]
    fn implicit_modifiers_have_their_own_stats_when_the_data_has_them() {
        let mut index = test_index();
        index.stats.insert(
            ("implicit".into(), "#% to Cold Resistance".into()),
            "implicit.cold_own".into(),
        );
        assert_eq!(
            index.stat("implicit", "#% to Cold Resistance").as_deref(),
            Some("implicit.cold_own")
        );
        // Data with implicit stats is trusted: a text it lacks has no implicit stat.
        assert_eq!(index.stat("implicit", "# to maximum Life"), None);
        assert_eq!(
            index.stat("rune", "# to maximum Life").as_deref(),
            Some("rune.life")
        );
    }

    #[test]
    fn gems_and_waystones_keep_their_level_and_tier() {
        let gem = "Item Class: Skill Gems\nRarity: Gem\nFireball\n--------\nLevel: 18\nQuality: +12% (augmented)\n--------\nRequirements:\nLevel: 70\n";
        let mut index = test_index();
        index.bases.push("Fireball".into());
        index.bases.push("Waystone (Tier 15)".into());
        let search = parse(gem, &index).unwrap();
        assert_eq!(search.info.gem_level, Some(18.0));
        assert_eq!(search.info.quality, Some(12.0));
        assert_eq!(search.filters.gem_level, Some(18.0));
        let query = query(&search);
        assert_eq!(
            query["query"]["filters"]["misc_filters"]["filters"]["gem_level"]["min"],
            18
        );
        let waystone = "Item Class: Waystones\nRarity: Normal\nWaystone (Tier 15)\n--------\nWaystone Tier: 15\n--------\nItem Level: 79\n";
        let search = parse(waystone, &index).unwrap();
        assert_eq!(search.filters.waystone_tier, Some(15.0));
    }

    #[test]
    fn a_unique_lists_its_modifiers_turned_off() {
        let ring = "Item Class: Rings\nRarity: Unique\nAndvarius\nGold Ring\n--------\nSockets: S S\n--------\nItem Level: 70\n--------\n+60 to maximum Life\n";
        let search = parse(ring, &test_index()).unwrap();
        assert_eq!(search.stats.len(), 1);
        assert!(!search.stats[0].enabled);
        assert_eq!(search.info.rune_sockets, Some(2.0));
        assert_eq!(query(&search)["query"]["stats"][0]["filters"], json!([]));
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
        assert!(search.stats.iter().all(|s| s.enabled));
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
        assert!(search.stats.iter().all(|stat| !stat.enabled));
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
        let filter = stat_for(&index, "10% reduced Movement Speed", "explicit", false).unwrap();
        assert_eq!(filter.id, "explicit.speed");
        assert_eq!((filter.min, filter.max), (None, Some(-10.0)));
    }

    #[test]
    fn ranges_use_their_average_and_lines_without_numbers_match_as_present() {
        let index = test_index();
        let phys = stat_for(&index, "Adds 5 to 10 Physical Damage", "explicit", true).unwrap();
        assert_eq!(phys.min, Some(7.5));
        let daze = stat_for(&index, "Dazes on Hit", "explicit", false).unwrap();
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
        let first = &query["query"]["stats"][0]["filters"][1];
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
    fn reads_listings_with_the_account_name_and_skips_unpriced_ones() {
        let body = r#"{"result":[
            {"id":"a","listing":{"indexed":"2026-12-16T10:00:00Z","account":{"name":"Someone",
              "online":{"league":"Conquerors of Wraeclast"},"lastCharacterName":"X"},
              "price":{"type":"~price","amount":12,"currency":"exalted"},"fee":3},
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
        assert_eq!(found[0].seller.as_deref(), Some("Someone"));
        assert!(found[0].instant);
        assert!(!found[1].instant);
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
        assert!(index.stat("explicit", "# to maximum Life").is_some());
        assert!(index.bases.iter().any(|base| base == "Chain Mail"));
    }
}
