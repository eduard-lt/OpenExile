//! When the price check's result closes by itself (owner, 2026-12-16, after Exiled
//! Exchange 2's behaviour; our own code). The result closes once the mouse moves well away
//! from where it was when the result showed, unless the player asked to keep it open.
//! Only the mouse position is asked from Windows; nothing is read from the screen.

/// How far the mouse may move before the result closes, in physical pixels: about two
/// inventory cells at 1080p.
pub const CLOSE_DISTANCE: f64 = 150.0;

/// Pressing the key again this close to where the result showed closes it instead of
/// checking again; farther away it checks the item under the mouse.
pub const SAME_SPOT: f64 = 24.0;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Watch {
    /// Where the mouse was when the result showed.
    pub from: (i32, i32),
    /// Opened with the keep-open key: stays until that key or show/hide is pressed.
    pub pinned: bool,
}

fn distance(a: (i32, i32), b: (i32, i32)) -> f64 {
    let dx = f64::from(a.0 - b.0);
    let dy = f64::from(a.1 - b.1);
    (dx * dx + dy * dy).sqrt()
}

/// Whether the result should close because the mouse moved away.
pub fn moved_away(watch: &Watch, mouse: (i32, i32)) -> bool {
    !watch.pinned && distance(watch.from, mouse) > CLOSE_DISTANCE
}

/// Whether a press of a price check key closes the shown result instead of checking.
/// `pinned_key` tells which of the two keys was pressed.
pub fn press_closes(watch: &Watch, mouse: (i32, i32), pinned_key: bool) -> bool {
    if watch.pinned {
        pinned_key
    } else {
        !pinned_key && distance(watch.from, mouse) <= SAME_SPOT
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const HERE: (i32, i32) = (1000, 500);

    #[test]
    fn closes_when_the_mouse_moves_away() {
        let watch = Watch {
            from: HERE,
            pinned: false,
        };
        assert!(!moved_away(&watch, (1100, 500)));
        assert!(!moved_away(&watch, (1100, 600)));
        assert!(moved_away(&watch, (1151, 500)));
        assert!(moved_away(&watch, (1000, 300)));
    }

    #[test]
    fn a_kept_result_never_closes_by_moving() {
        let watch = Watch {
            from: HERE,
            pinned: true,
        };
        assert!(!moved_away(&watch, (0, 0)));
    }

    #[test]
    fn pressing_again_on_the_same_spot_closes() {
        let watch = Watch {
            from: HERE,
            pinned: false,
        };
        assert!(press_closes(&watch, (1010, 510), false));
        // The next inventory cell: check that item instead.
        assert!(!press_closes(&watch, (1070, 500), false));
        // The keep-open key always opens a kept result.
        assert!(!press_closes(&watch, HERE, true));
    }

    #[test]
    fn a_kept_result_closes_with_its_own_key_only() {
        let watch = Watch {
            from: HERE,
            pinned: true,
        };
        assert!(press_closes(&watch, (0, 0), true));
        assert!(!press_closes(&watch, HERE, false));
    }
}
