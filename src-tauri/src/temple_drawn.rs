//! A drawn Temple Console for the tests: tile lines, floors and tier strokes in plain colours,
//! with the app's own icons, at the size a 1920 by 1080 game has them. No screenshot is needed
//! in the repository. It is no proof that the real console is read right: for that, run the
//! ignored test in temple_read.rs with a real picture.

use super::{medal_icons, room_icons, Icon, MEDALS, ROOMS};
use crate::ritual::{self, Picture};

pub const WIDTH: usize = 1920;
pub const HEIGHT: usize = 1080;

/// Measured on a real console of this size, on purpose not taken from the reader.
const BOARD: (f64, f64) = (960.0, 521.5);
const HALF: f64 = 51.85;
const SQUASH: f64 = 0.86;
const CARD: (f64, f64) = (282.8, 253.7);
const CARD_STEP: f64 = 108.1;
const CARD_HALF: f64 = 46.7;
const MEDAL_X: [f64; 2] = [1752.8, 1860.4];
const MEDAL_Y: f64 = 557.0;
const MEDAL_STEP: f64 = 108.3;
const ROOM_ICON: f64 = 40.0;
pub const MEDAL_ICON: f64 = 94.0;

const WALL: [f32; 3] = [20.0, 20.0, 20.0];
const EMPTY: [f32; 3] = [15.0, 15.0, 15.0];
const LINE: [f32; 3] = [20.0, 34.0, 36.0];
const FLOOR: [f32; 3] = [56.0, 42.0, 24.0];
const NUMERAL: [f32; 3] = [205.0, 200.0, 160.0];

/// The middle of a board tile on the picture.
pub fn tile_at(row: f64, column: f64) -> (f64, f64) {
    (BOARD.0 + (column - row) * HALF, BOARD.1 + (column + row - 8.0) * HALF * SQUASH)
}

/// What a drawn tile or card is.
#[derive(Clone, Copy)]
pub enum Draw {
    /// Open sides: up, right, down, left.
    Path([bool; 4]),
    Room(&'static str, u8),
    /// A room in grey, as the Architect and Atziri are until the temple reaches them.
    Grey(&'static str),
}

pub struct Console {
    pub width: usize,
    pub height: usize,
    /// Blue, green, red, alpha, like the app's own picture of the game.
    pub pixels: Vec<u8>,
}

impl Console {
    pub fn load(png: &[u8]) -> Self {
        let shot = ritual::decode(png).unwrap();
        let mut pixels = shot.rgba;
        pixels.chunks_exact_mut(4).for_each(|p| p.swap(0, 2));
        Self { width: shot.width, height: shot.height, pixels }
    }

    /// An empty board: 81 tiles with their faint lines.
    pub fn empty() -> Self {
        let pixels = vec![255; WIDTH * HEIGHT * 4];
        let mut console = Self { width: WIDTH, height: HEIGHT, pixels };
        for y in 0..HEIGHT as i32 {
            for x in 0..WIDTH as i32 {
                console.set(x, y, WALL);
            }
        }
        for row in 0..9 {
            for column in 0..9 {
                console.diamond(tile_at(f64::from(row), f64::from(column)), HALF, |a, d| {
                    let edge = a.abs().max(d.abs());
                    Some(if (0.44..0.467).contains(&edge) { LINE } else { EMPTY })
                });
            }
        }
        console
    }

    pub fn picture(&self) -> Picture<'_> {
        Picture { width: self.width, height: self.height, pixels: &self.pixels }
    }

    /// Sets a pixel, a little lighter or darker from place to place, as in the game.
    pub fn set(&mut self, x: i32, y: i32, rgb: [f32; 3]) {
        let grain = ((x * 7 + y * 13 + x * y) % 5 - 2) as f32;
        let at = (y as usize * self.width + x as usize) * 4;
        for (c, value) in rgb.into_iter().enumerate() {
            self.pixels[at + 2 - c] = (value + grain).clamp(0.0, 255.0) as u8;
        }
    }

    /// Paints one tile. `colour` gets a point's place from the tile's middle, in tiles, along
    /// its columns and its rows.
    fn diamond(
        &mut self,
        (x, y): (f64, f64),
        half: f64,
        colour: impl Fn(f64, f64) -> Option<[f32; 3]>,
    ) {
        let reach = half.ceil() as i32;
        for dy in -reach..=reach {
            for dx in -reach..=reach {
                let (px, py) = (x.round() as i32 + dx, y.round() as i32 + dy);
                let u = (f64::from(px) - x) / half;
                let v = (f64::from(py) - y) / (half * SQUASH);
                let (across, down) = ((u + v) / 2.0, (v - u) / 2.0);
                if across.abs().max(down.abs()) <= 0.5 {
                    if let Some(rgb) = colour(across, down) {
                        self.set(px, py, rgb);
                    }
                }
            }
        }
    }

    /// Draws an icon over what is there, by its nearest pixels.
    fn icon(&mut self, icon: &Icon, (x, y): (f64, f64), side: f64, grey: bool) {
        let n = side.round() as i32;
        for dy in 0..n {
            for dx in 0..n {
                let from = |at: i32| (at as usize * icon.size + icon.size / 2) / n as usize;
                let p = &icon.rgba[(from(dy) * icon.size + from(dx)) * 4..][..4];
                let alpha = f32::from(p[3]) / 255.0;
                let mut rgb = [f32::from(p[0]), f32::from(p[1]), f32::from(p[2])];
                if grey {
                    rgb = [0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]; 3];
                }
                let (px, py) = (x.round() as i32 + dx - n / 2, y.round() as i32 + dy - n / 2);
                let at = (py as usize * self.width + px as usize) * 4;
                let under = [2, 1, 0].map(|c| f32::from(self.pixels[at + c]));
                self.set(px, py, [0, 1, 2].map(|c| rgb[c] * alpha + under[c] * (1.0 - alpha)));
            }
        }
    }

    pub fn room_icon(&mut self, k: usize, at: (f64, f64)) {
        self.icon(&room_icons()[k], at, ROOM_ICON, false);
    }

    pub fn medal_icon(&mut self, k: usize, at: (f64, f64)) {
        self.icon(&medal_icons()[k], at, MEDAL_ICON, false);
    }

    /// The tier number right of a room's icon: nothing for Tier 1.
    fn numeral(&mut self, (x, y): (f64, f64), tier: u8) {
        let (left, top) = (x.round() as i32 + 20, y.round() as i32 + 8);
        let strokes: &[i32] = match tier {
            2 => &[0, 4],
            3 => &[0, 4, 8],
            4 => &[0],
            _ => &[],
        };
        for dy in 0..10 {
            for stroke in strokes {
                self.set(left + stroke, top + dy, NUMERAL);
                self.set(left + stroke + 1, top + dy, NUMERAL);
            }
            if tier == 4 {
                // The V: two slanting strokes that meet at the bottom.
                for dx in 0..2 {
                    self.set(left + 4 + dy * 4 / 10 + dx, top + dy, NUMERAL);
                    self.set(left + 11 - dy * 4 / 10 + dx, top + dy, NUMERAL);
                }
            }
        }
    }

    fn draw(&mut self, at: (f64, f64), half: f64, what: Draw) {
        match what {
            Draw::Path(open) => self.diamond(at, half, |a, d| {
                const WIDE: f64 = 0.2;
                let arm = (d < 0.0 && open[0] && a.abs() < WIDE)
                    || (a > 0.0 && open[1] && d.abs() < WIDE)
                    || (d > 0.0 && open[2] && a.abs() < WIDE)
                    || (a < 0.0 && open[3] && d.abs() < WIDE);
                Some(if arm || a.abs().max(d.abs()) < WIDE { FLOOR } else { EMPTY })
            }),
            Draw::Room(room, _) | Draw::Grey(room) => {
                self.diamond(at, half, |_, _| Some(FLOOR));
                let k = ROOMS.iter().position(|name| *name == room).unwrap();
                self.icon(&room_icons()[k], at, ROOM_ICON, matches!(what, Draw::Grey(_)));
                if let Draw::Room(_, tier) = what {
                    self.numeral(at, tier);
                }
            }
        }
    }

    pub fn tile(&mut self, index: usize, what: Draw) {
        self.draw(tile_at((index / 9) as f64, (index % 9) as f64), HALF, what);
    }

    /// Atziri's chamber in the upper right wall.
    pub fn atziri(&mut self, column: usize) {
        self.draw(tile_at(-1.0, column as f64), HALF, Draw::Grey("atziri"));
    }

    pub fn card(&mut self, k: usize, what: Draw) {
        self.draw((CARD.0, CARD.1 + k as f64 * CARD_STEP), CARD_HALF, what);
    }

    /// Where a Medallion is, row by row.
    pub fn medal_at(k: usize) -> (f64, f64) {
        (MEDAL_X[k % 2], MEDAL_Y + (k / 2) as f64 * MEDAL_STEP)
    }

    pub fn medal(&mut self, k: usize, medal: &str, room: Option<&str>) {
        let (x, y) = Self::medal_at(k);
        self.medal_icon(MEDALS.iter().position(|name| *name == medal).unwrap(), (x, y));
        if let Some(room) = room {
            let icon = ROOMS.iter().position(|name| *name == room).unwrap();
            self.room_icon(icon, (x, y - 8.5));
        }
    }
}

const PATHS: [(usize, [bool; 4]); 11] = [
    (76, [true, true, true, true]),
    (67, [true, false, true, false]),
    (58, [true, true, true, false]),
    (59, [false, true, false, true]),
    (60, [true, true, false, true]),
    (61, [false, false, true, true]),
    (70, [true, true, false, false]),
    (71, [true, false, false, true]),
    (51, [false, true, true, false]),
    (52, [true, false, true, true]),
    (43, [false, true, true, true]),
];

/// A made-up temple with every Path shape and every tier.
pub fn temple() -> Console {
    let mut console = Console::empty();
    for (index, open) in PATHS {
        console.tile(index, Draw::Path(open));
    }
    console.tile(13, Draw::Room("armoury", 1));
    console.tile(22, Draw::Room("garrison", 3));
    console.tile(25, Draw::Grey("architect"));
    console.tile(30, Draw::Room("smithy", 2));
    console.tile(34, Draw::Room("generator", 4));
    console.atziri(4);
    console.card(0, Draw::Path([true, true, true, false]));
    console.card(1, Draw::Room("garrison", 1));
    console.card(2, Draw::Room("synthflesh", 1));
    console.card(3, Draw::Path([true, true, true, true]));
    console.card(4, Draw::Room("sacrificial", 1));
    console.medal(0, "Uromoti", Some("commander"));
    console.medal(1, "Puhuarte", None);
    console.medal(2, "Estazunti", None);
    // The fourth place is empty.
    console.medal(5, "Hayoxi", None);
    console
}
