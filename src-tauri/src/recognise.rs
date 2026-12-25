//! Which game window the check key should help with, from the text on its one picture
//! (screen.rs). Pure, so it is tested anywhere. A new window gets a line in `Screen`, a
//! test for its own words in `screen`, and its reader in trade_search.rs `read_menu`.
//!
//! When in doubt this says `Unknown`: the player then gets the quick menu, never the help
//! for another window.

use crate::rewards::TextLine;
use crate::{ritual, runeshape, temple_read};

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Screen {
    /// Ritual's Favours window: it shows the player's Tribute.
    Favours,
    /// The Runeshape Combinations menu: it has reward rows ("3x Regal Orb").
    Runeshape,
    /// The Temple Console, by its title or headings.
    Temple,
    Unknown,
}

pub fn screen(lines: &[TextLine]) -> Screen {
    // First: a favour's own description can hold text that looks like a reward row.
    if ritual::tribute(lines).is_some() {
        Screen::Favours
    } else if temple_read::is_console(lines) {
        Screen::Temple
    } else if runeshape::has_rewards(lines) {
        Screen::Runeshape
    } else {
        Screen::Unknown
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn lines(texts: &[&str]) -> Vec<TextLine> {
        texts
            .iter()
            .enumerate()
            .map(|(row, text)| TextLine {
                text: text.to_string(),
                x: 10.0,
                y: 20.0 * row as f32,
                width: 100.0,
                height: 16.0,
            })
            .collect()
    }

    #[test]
    fn each_window_by_its_own_words() {
        assert_eq!(screen(&lines(&["FAVOURS", "1.067 TRIBUTE"])), Screen::Favours);
        assert_eq!(screen(&lines(&["3x Regal Orb", "2x Chaos Orb"])), Screen::Runeshape);
        assert_eq!(
            screen(&lines(&["1.067 TRIBUTE", "3x Regal Orb"])),
            Screen::Favours
        );
        assert_eq!(screen(&lines(&["TEMPLE CONSOLE", "PATH"])), Screen::Temple);
        assert_eq!(screen(&lines(&["Tempie Consoie"])), Screen::Temple);
        assert_eq!(screen(&lines(&["ROOM CARDS", "MEDALLIONS (5/6)"])), Screen::Temple);
    }

    #[test]
    fn anything_else_is_unknown() {
        assert_eq!(screen(&lines(&[])), Screen::Unknown);
        assert_eq!(screen(&lines(&["STASH", "Highlight Items"])), Screen::Unknown);
        // One heading alone could be anywhere, such as in a chat line.
        assert_eq!(screen(&lines(&["MEDALLIONS (5/6)"])), Screen::Unknown);
    }
}
