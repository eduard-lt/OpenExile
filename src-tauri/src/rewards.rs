//! Reading reward lines such as "3x Regal Orb" from text that Windows' text recognition
//! found on one screenshot (screen.rs), and pricing them from poe2scout's item list.
//! No Windows or Tauri code here, so it is tested anywhere.
//!
//! `TextLine` is shared with the next screen helper (Ritual Favours highlight, roadmap
//! 4f): it keeps where each line sits, not only what it says.

use serde::Serialize;

use crate::economy::ScoutAnyItem;

/// One line of text found on the screenshot, with its box in screenshot pixels.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct TextLine {
    pub text: String,
    pub x: f32,
    pub y: f32,
    pub width: f32,
    pub height: f32,
}

/// One reward line and what it is worth. Mirrors `Reward` in src/rewards.ts.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Reward {
    /// Named gem and its row centre, used for one trade check per key press.
    #[serde(skip)]
    pub gem: Option<(String, f32)>,
    /// Trade quotes stay in the seller's currency, separate from Scout estimates.
    pub trade_label: Option<String>,
    /// The line as read, such as "3x Regal Orb".
    pub read: String,
    pub quantity: u32,
    /// The item it was matched to, as poe2scout names it; `None` if nothing matched.
    pub item: Option<String>,
    /// poe2scout's id for the item, for its picture.
    #[serde(skip)]
    pub item_id: Option<u32>,
    /// The item's picture on GGG's image server (turned into a data URL before showing).
    pub icon: Option<String>,
    /// Price of one, in the league's base currency.
    pub each: Option<f64>,
    /// `quantity` times `each`.
    pub total: Option<f64>,
    /// The most valuable line of the menu.
    pub best: bool,
}

/// Lowercase letters and digits only, words split by one space. Curly and straight
/// apostrophes, and any other mark the recognition adds or drops, count the same.
fn fold(text: &str) -> String {
    text.chars()
        .map(|c| {
            if c.is_alphanumeric() {
                c.to_ascii_lowercase()
            } else if c == '\'' || c == '\u{2019}' || c == '`' {
                '\0'
            } else {
                ' '
            }
        })
        .filter(|c| *c != '\0')
        .collect::<String>()
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
}

/// Characters text recognition reads instead of "1" in front of an "x".
fn digit(c: char) -> Option<char> {
    match c {
        '0'..='9' => Some(c),
        'l' | 'I' | 'i' | '|' | '!' => Some('1'),
        'O' | 'o' => Some('0'),
        _ => None,
    }
}

/// Skill and support recipes have no stack count. Keep the level in the lookup
/// name so a level 20 skill cannot inherit the price of an unlevelled gem.
fn gem_name(text: &str) -> Option<String> {
    let (label, name) = text.split_once(':')?;
    let name = name.trim();
    if !name.starts_with(char::is_alphabetic) || name.contains(':') {
        return None;
    }
    // Rune icons on the same row can add stray words before the label.
    let label = label.to_ascii_lowercase();
    let words: Vec<_> = label.split_whitespace().collect();
    match words.as_slice() {
        [.., "skill" | "support"] => Some(name.to_owned()),
        [.., "skill" | "support", "level", level] => {
            let level = level.parse::<u8>().ok().filter(|n| *n > 0)?;
            Some(format!("{name} (Level {level})"))
        }
        _ => None,
    }
}

/// "3x Greater Orb of Augmentation" gives (3, "Greater Orb of Augmentation"). The count
/// may be read as "lx" or "3 x", and stray marks before it (the rune pictures on the
/// same row) are skipped. Skill and support rows represent one gem each.
pub fn parse_line(text: &str) -> Option<(u32, String)> {
    gem_name(text).map(|name| (1, name)).or_else(|| stack(text))
}

fn stack(text: &str) -> Option<(u32, String)> {
    let chars: Vec<char> = text.chars().collect();
    for start in 0..chars.len() {
        // The count starts a word.
        if start > 0 && !chars[start - 1].is_whitespace() {
            continue;
        }
        let mut end = start;
        let mut count = String::new();
        while end < chars.len() && count.len() < 3 {
            match digit(chars[end]) {
                Some(d) => count.push(d),
                None => break,
            }
            end += 1;
        }
        if count.is_empty() {
            continue;
        }
        let mut at = end;
        while at < chars.len() && chars[at] == ' ' {
            at += 1;
        }
        if at >= chars.len() || !matches!(chars[at], 'x' | 'X' | '×') {
            continue;
        }
        at += 1;
        // A space after the x, then a name that starts with a letter.
        if at >= chars.len() || !chars[at].is_whitespace() {
            continue;
        }
        let name: String = chars[at..].iter().collect::<String>().trim().to_string();
        if !name.chars().next().is_some_and(char::is_alphabetic) {
            continue;
        }
        let quantity: u32 = count.parse().ok()?;
        if quantity == 0 {
            continue;
        }
        return Some((quantity, name));
    }
    None
}

/// How many single-letter changes turn `a` into `b`.
fn distance(a: &str, b: &str) -> usize {
    let a: Vec<char> = a.chars().collect();
    let b: Vec<char> = b.chars().collect();
    let mut row: Vec<usize> = (0..=b.len()).collect();
    for (i, ca) in a.iter().enumerate() {
        let mut previous = row[0];
        row[0] = i + 1;
        for (j, cb) in b.iter().enumerate() {
            let here = row[j + 1];
            row[j + 1] = if ca == cb {
                previous
            } else {
                1 + previous.min(row[j]).min(row[j + 1])
            };
            previous = here;
        }
    }
    row[b.len()]
}

/// The words that are numbers, such as a gem's level. A digit inside a word ("Leve1") is
/// a misread letter, not a number.
fn numbers(text: &str) -> Vec<&str> {
    text.split(' ')
        .filter(|word| !word.is_empty() && word.chars().all(|c| c.is_ascii_digit()))
        .collect()
}

/// The item a read name means: the same name, or else the closest one with at most one
/// wrong letter in eight. Numbers (a gem's level) must match exactly, so "Level 19" is
/// never priced as "Level 18".
pub fn find<'a>(name: &str, items: &'a [ScoutAnyItem]) -> Option<&'a ScoutAnyItem> {
    let wanted = fold(name);
    if wanted.is_empty() {
        return None;
    }
    let level = numbers(&wanted);
    let named = |item: &ScoutAnyItem| fold(item.name.as_deref().unwrap_or(&item.text));
    let text = |item: &ScoutAnyItem| fold(&item.text);
    if let Some(found) = items
        .iter()
        .find(|item| text(item) == wanted || named(item) == wanted)
    {
        return Some(found);
    }
    let allowed = wanted.chars().count() / 8;
    items
        .iter()
        .filter(|item| numbers(&text(item)) == level)
        .map(|item| (distance(&text(item), &wanted), item))
        .filter(|(miss, _)| *miss <= allowed)
        .min_by_key(|(miss, _)| *miss)
        .map(|(_, item)| item)
}

/// Every reward line found in the text, in screen order (top to bottom), priced. The most
/// valuable one is marked `best`. Unpriced rows still anchor a tag beside the menu.
pub fn rewards(lines: &[TextLine], items: &[ScoutAnyItem]) -> Vec<Reward> {
    let mut sorted: Vec<&TextLine> = lines.iter().collect();
    sorted.sort_by(|a, b| a.y.total_cmp(&b.y));
    let mut found: Vec<Reward> = sorted
        .into_iter()
        .filter_map(|line| {
            // Avoid fuzzy matches to unrelated currency or gear for named skills.
            let (quantity, name, item, gem) = if let Some(name) = gem_name(&line.text) {
                let wanted = fold(&name);
                let item = items.iter().find(|item| fold(&item.text) == wanted);
                let gem = Some((name.clone(), line.y + line.height / 2.0));
                (1, name, item, gem)
            } else {
                let (quantity, name) = stack(&line.text)?;
                let item = find(&name, items);
                (quantity, name, item, None)
            };
            let each = item.map(|item| item.current_price).filter(|p| *p > 0.0);
            Some(Reward {
                gem,
                trade_label: None,
                read: format!("{quantity}x {name}"),
                quantity,
                item: item.map(|item| item.text.clone()),
                item_id: item.map(|item| item.item_id),
                icon: item.and_then(|item| item.icon_url.clone()),
                each,
                total: each.map(|each| each * f64::from(quantity)),
                best: false,
            })
        })
        .collect();
    let best = found
        .iter()
        .enumerate()
        .filter_map(|(index, reward)| reward.total.map(|total| (index, total)))
        .max_by(|a, b| a.1.total_cmp(&b.1))
        .map(|(index, _)| index);
    if let Some(index) = best {
        found[index].best = true;
    }
    found
}

#[cfg(test)]
mod tests {
    use super::*;

    fn item(id: u32, text: &str, price: f64) -> ScoutAnyItem {
        ScoutAnyItem {
            item_id: id,
            category_api_id: "currency".into(),
            text: text.into(),
            name: None,
            api_id: None,
            current_price: price,
            icon_url: Some(format!("https://web.poecdn.com/{id}.png")),
        }
    }

    fn market() -> Vec<ScoutAnyItem> {
        // Prices from poe2scout on 2026-12-16 (Conquerors of Wraeclast), in exalted.
        vec![
            item(1, "Orb of Augmentation", 0.16),
            item(2, "Greater Orb of Augmentation", 0.64),
            item(3, "Regal Orb", 0.79),
            item(4, "Exalted Orb", 1.0),
            item(5, "Lesser Jeweller's Orb", 0.14),
            item(6, "Uncut Spirit Gem (Level 18)", 11.44),
            item(7, "Uncut Spirit Gem (Level 19)", 23.09),
            item(8, "Uncut Skill Gem (Level 19)", 28.64),
        ]
    }

    fn line(text: &str, y: f32) -> TextLine {
        TextLine {
            text: text.into(),
            y,
            ..TextLine::default()
        }
    }

    #[test]
    fn reads_the_count_and_name() {
        assert_eq!(parse_line("3x Regal Orb"), Some((3, "Regal Orb".into())));
        assert_eq!(parse_line("3 x Regal Orb"), Some((3, "Regal Orb".into())));
        assert_eq!(parse_line("lx Lesser Jeweller's Orb"), Some((1, "Lesser Jeweller's Orb".into())));
        assert_eq!(parse_line("Ix Exalted Orb"), Some((1, "Exalted Orb".into())));
        assert_eq!(parse_line("12× Exalted Orb"), Some((12, "Exalted Orb".into())));
        // Rune pictures on the same row come out as stray marks first.
        assert_eq!(
            parse_line("ft 1% 2x Exalted Orb"),
            Some((2, "Exalted Orb".into()))
        );
        assert_eq!(
            parse_line("1x Uncut Spirit Gem (Level 19)"),
            Some((1, "Uncut Spirit Gem (Level 19)".into()))
        );
    }

    #[test]
    fn reads_skill_and_support_rows_in_screen_order() {
        let lines = [
            line("Skill Level 20: Skyfall", 402.0),
            line("Skill Level 20: Triskelion Cascade", 564.0),
            line("Skill Level 20: Runic Reprieve", 726.0),
            line("Skill Level 20: Leylines", 888.0),
            line("Skill Level 20: Animus Exchange", 1050.0),
            line("Support: Healing Runes", 1138.0),
            line("Skill: Skyfall", 1233.0),
            line("Skill: Triskelion Cascade", 1328.0),
        ];
        let prices = [
            item(1, "Skyfall", 2.0),
            item(2, "Skyfall (Level 19)", 12.0),
            item(3, "Healing Runes", 3.0),
            item(4, "Leylines (Level 20)", 5.0),
        ];
        let found = rewards(&lines, &prices);
        assert_eq!(found.len(), 8);
        assert!(found.iter().all(|r| r.quantity == 1));
        assert_eq!(found[0].read, "1x Skyfall (Level 20)");
        assert_eq!(found[0].total, None);
        assert!(found[3].best);
        assert_eq!(found[5].total, Some(3.0));
        assert_eq!(found[6].total, Some(2.0));
        assert_eq!(found[7].read, "1x Triskelion Cascade");
        assert_eq!(parse_line("ft 1% SKILL : Skyfall"), Some((1, "Skyfall".into())));
        assert_eq!(parse_line("Skill Level: 20"), None);
        assert_eq!(parse_line("Skill Level 20:"), None);
        assert_eq!(parse_line("Level 20: Skyfall"), None);
    }

    #[test]
    fn other_text_is_not_a_reward() {
        assert_eq!(parse_line("Runeshape Combinations"), None);
        assert_eq!(parse_line("Doar un minstru LIVE"), None);
        assert_eq!(parse_line("box Regal"), None);
        assert_eq!(parse_line("0x Regal Orb"), None);
        assert_eq!(parse_line("3x"), None);
        assert_eq!(parse_line("3x 4"), None);
    }

    #[test]
    fn names_match_despite_small_misreads() {
        let items = market();
        let name = |text: &str| find(text, &items).map(|item| item.text.as_str());
        assert_eq!(name("Regal Orb"), Some("Regal Orb"));
        assert_eq!(name("Lesser Jeweller’s Orb"), Some("Lesser Jeweller's Orb"));
        assert_eq!(name("Lesser Jewellers Orb"), Some("Lesser Jeweller's Orb"));
        assert_eq!(name("Greater Orb of Augrnentation"), Some("Greater Orb of Augmentation"));
        assert_eq!(name("Uncut Spirit Gem (Level 19)"), Some("Uncut Spirit Gem (Level 19)"));
        assert_eq!(name("Uncut Spirit Gem (Leve1 19"), Some("Uncut Spirit Gem (Level 19)"));
        // A level that does not match is never priced as another level.
        assert_eq!(name("Uncut Spirit Gem (Level 17)"), None);
        assert_eq!(name("Mirror of Kalandra"), None);
    }

    #[test]
    fn prices_the_owners_menu_and_marks_the_best() {
        // The five lines of the owner's screenshot (2026-12-16), with the menu's title.
        let lines = vec![
            line("Runeshape Combinations", 200.0),
            line("2x Exalted Orb", 660.0),
            line("3x Greater Orb of Augmentation", 280.0),
            line("1x Uncut Spirit Gem (Level 19)", 375.0),
            line("1x Lesser Jeweller's Orb", 470.0),
            line("3x Regal Orb", 565.0),
        ];
        let found = rewards(&lines, &market());
        let read: Vec<&str> = found.iter().map(|r| r.read.as_str()).collect();
        assert_eq!(
            read,
            [
                "3x Greater Orb of Augmentation",
                "1x Uncut Spirit Gem (Level 19)",
                "1x Lesser Jeweller's Orb",
                "3x Regal Orb",
                "2x Exalted Orb"
            ]
        );
        let total = |index: usize| found[index].total.unwrap();
        assert!((total(0) - 1.92).abs() < 1e-9);
        assert!((total(3) - 2.37).abs() < 1e-9);
        assert!(found[1].best);
        assert_eq!(found.iter().filter(|r| r.best).count(), 1);
    }

    #[test]
    fn unknown_items_have_no_price_and_are_never_best() {
        let found = rewards(&[line("1x Something New", 0.0)], &market());
        assert_eq!(found.len(), 1);
        assert_eq!(found[0].item, None);
        assert_eq!(found[0].total, None);
        assert!(!found[0].best);
    }
}
