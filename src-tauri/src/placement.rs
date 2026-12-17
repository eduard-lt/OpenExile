//! Where a panel goes over the game: next to the game panel the player is looking at, so
//! the eyes do not have to cross the screen (owner, 2026-12-17). Pure maths on rectangles
//! in physical screen pixels; nothing here reads the screen.
//!
//! The game's side panels (inventory on the right, stash and most vendor windows on the
//! left) are 986 pixels wide when the game is 1600 pixels tall, whatever its width, as
//! Exiled Exchange 2 also measures. Menus read by text recognition (Runeshape, Ritual
//! Favours) give their own box.

/// A rectangle in physical screen pixels.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Rect {
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
}

impl Rect {
    fn right(&self) -> i32 {
        self.x + self.width as i32
    }

    fn bottom(&self) -> i32 {
        self.y + self.height as i32
    }
}

/// What a panel should sit next to.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub enum Near {
    /// The game's top-left corner: messages that belong to no game panel.
    #[default]
    Corner,
    /// An item checked at this mouse position: in the inventory when on the right half of
    /// the game, in the stash (or another left panel) when on the left half.
    Item { mouse_x: i32 },
    /// A menu whose box was read from the screen.
    Beside(Rect),
}

/// Width of the game's side panels for a game this tall.
pub fn side_panel(height: u32) -> u32 {
    (u64::from(height) * 986 / 1600) as u32
}

/// Space between the panel and what it sits next to.
fn gap(game: &Rect) -> i32 {
    (game.height / 100).max(4) as i32
}

/// Where the top-left corner of a panel of `size` goes, inside `game`.
pub fn spot(game: Rect, size: (u32, u32), near: Near) -> (i32, i32) {
    let (width, height) = (size.0.min(game.width) as i32, size.1.min(game.height) as i32);
    let gap = gap(&game);
    // Keeps the panel inside the game.
    let fit_x = |x: i32| x.clamp(game.x, game.right() - width);
    let fit_y = |y: i32| y.clamp(game.y, game.bottom() - height);
    match near {
        Near::Corner => (game.x, game.y),
        Near::Item { mouse_x } => {
            let side = side_panel(game.height) as i32;
            // Panels start a little below the top, under the game's own top bar.
            let top = game.y + (game.height as i32 * 154 / 1600);
            let middle = game.x + game.width as i32 / 2;
            let x = if mouse_x >= middle {
                // Inventory on the right: just left of it.
                game.right() - side - gap - width
            } else {
                // Stash on the left: just right of it.
                game.x + side + gap
            };
            (fit_x(x), fit_y(top))
        }
        Near::Beside(menu) => {
            let y = fit_y(menu.y);
            if menu.right() + gap + width <= game.right() {
                (menu.right() + gap, y)
            } else if menu.x - gap - width >= game.x {
                (menu.x - gap - width, y)
            } else {
                // No room on either side: the corner, as before.
                (game.x, game.y)
            }
        }
    }
}

/// The game height (in unscaled pixels) at which panels are drawn at their designed size.
const DESIGN_HEIGHT: f64 = 1350.0;

/// How much to zoom a panel over a game this tall (physical pixels) on a screen with this
/// Windows scaling: smaller on a 1080p game, larger on 4K, within limits so text stays
/// readable and panels never cover the game.
pub fn zoom(game_height: u32, scale: f64) -> f64 {
    let unscaled = f64::from(game_height) / scale.max(0.5);
    (unscaled / DESIGN_HEIGHT).clamp(0.75, 1.6)
}

/// The box around several boxes, such as the reward lines read from a menu.
pub fn around(boxes: impl IntoIterator<Item = Rect>) -> Option<Rect> {
    let mut found: Option<(i32, i32, i32, i32)> = None;
    for one in boxes {
        let (left, top, right, bottom) = found.unwrap_or((one.x, one.y, one.right(), one.bottom()));
        found = Some((
            left.min(one.x),
            top.min(one.y),
            right.max(one.right()),
            bottom.max(one.bottom()),
        ));
    }
    found.map(|(left, top, right, bottom)| Rect {
        x: left,
        y: top,
        width: (right - left).max(0) as u32,
        height: (bottom - top).max(0) as u32,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    const GAME: Rect = Rect {
        x: 0,
        y: 0,
        width: 2560,
        height: 1440,
    };

    #[test]
    fn side_panels_scale_with_the_height() {
        assert_eq!(side_panel(1600), 986);
        assert_eq!(side_panel(1440), 887);
        assert_eq!(side_panel(1080), 665);
    }

    #[test]
    fn an_inventory_item_gets_the_panel_left_of_the_inventory() {
        let (x, y) = spot(GAME, (440, 600), Near::Item { mouse_x: 2300 });
        // The inventory starts at 2560 - 887 = 1673; the panel ends a gap before it.
        assert_eq!(x + 440, 1673 - 14);
        assert_eq!(y, 1440 * 154 / 1600);
    }

    #[test]
    fn a_stash_item_gets_the_panel_right_of_the_stash() {
        let (x, _) = spot(GAME, (440, 600), Near::Item { mouse_x: 300 });
        assert_eq!(x, 887 + 14);
    }

    #[test]
    fn a_tall_panel_stays_inside_the_game() {
        let (_, y) = spot(GAME, (440, 1400), Near::Item { mouse_x: 2300 });
        assert_eq!(y + 1400, 1440);
        // Taller than the game: from the top.
        let (_, y) = spot(GAME, (440, 2000), Near::Item { mouse_x: 2300 });
        assert_eq!(y, 0);
    }

    #[test]
    fn a_narrow_game_never_pushes_the_panel_off_screen() {
        let small = Rect {
            x: 100,
            y: 50,
            width: 1000,
            height: 1000,
        };
        let (x, _) = spot(small, (440, 300), Near::Item { mouse_x: 900 });
        assert!(x >= 100 && x + 440 <= 1100);
        let (x, _) = spot(small, (440, 300), Near::Item { mouse_x: 200 });
        assert!(x >= 100 && x + 440 <= 1100);
    }

    #[test]
    fn a_menu_gets_the_panel_on_its_right_when_there_is_room() {
        let menu = Rect {
            x: 600,
            y: 300,
            width: 500,
            height: 200,
        };
        assert_eq!(spot(GAME, (440, 400), Near::Beside(menu)), (1100 + 14, 300));
    }

    #[test]
    fn a_menu_near_the_right_edge_gets_the_panel_on_its_left() {
        let menu = Rect {
            x: 1800,
            y: 300,
            width: 600,
            height: 200,
        };
        assert_eq!(spot(GAME, (440, 400), Near::Beside(menu)), (1800 - 14 - 440, 300));
    }

    #[test]
    fn a_menu_as_wide_as_the_game_falls_back_to_the_corner() {
        let menu = Rect {
            x: 100,
            y: 300,
            width: 2400,
            height: 200,
        };
        assert_eq!(spot(GAME, (440, 400), Near::Beside(menu)), (0, 0));
    }

    #[test]
    fn panels_zoom_with_the_game() {
        assert!((zoom(1080, 1.0) - 0.8).abs() < 0.001);
        assert!((zoom(1350, 1.0) - 1.0).abs() < 0.001);
        // 4K at 150 % Windows scaling: 1440 unscaled pixels.
        assert!((zoom(2160, 1.5) - 1440.0 / 1350.0).abs() < 0.001);
        assert_eq!(zoom(600, 1.0), 0.75);
        assert_eq!(zoom(4320, 1.0), 1.6);
    }

    #[test]
    fn messages_stay_in_the_corner() {
        assert_eq!(spot(GAME, (440, 120), Near::Corner), (0, 0));
    }

    #[test]
    fn around_joins_boxes() {
        let a = Rect {
            x: 10,
            y: 20,
            width: 100,
            height: 10,
        };
        let b = Rect {
            x: 50,
            y: 60,
            width: 100,
            height: 10,
        };
        assert_eq!(
            around([a, b]),
            Some(Rect {
                x: 10,
                y: 20,
                width: 140,
                height: 50
            })
        );
        assert_eq!(around([]), None);
    }
}
