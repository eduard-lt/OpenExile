//! Reading the **Temple Console** from one screenshot, to fill in the Temple planner
//! (owner, 2026-12-24): the rooms, tiers and Paths on the board, the Room Cards in hand and
//! the Medallions. Rooms and Medallions are named by comparing the picture with the game's
//! own icons (data/temple-*.png, made by scripts/build-temple-icons.mjs), Path shapes by
//! where the floor reaches the tile's edge, cards by their name or else their icon.
//! No Windows or Tauri code here, so it is tested anywhere.
//!
//! Anything not recognised is reported as such, never guessed.
//!
//! All measures are from the owner's 3838 by 2158 screenshot, as shares of its height: the
//! game scales this screen by height, keeps the board in the middle, the cards at the left
//! edge and the Medallions at the right edge.

use std::sync::OnceLock;

use serde::Serialize;

use crate::rewards::TextLine;
use crate::ritual::{self, Picture};

/// The board is 9 by 9 tiles, as in src/temple/rules.ts.
pub const SIZE: usize = 9;

const MEASURED: f64 = 2158.0;
/// Half a tile's width, and its height as a share of its width.
const HALF_TILE: f64 = 103.6 / MEASURED;
const SQUASH: f64 = 0.8602;
/// The board's middle, down from the top.
const BOARD_Y: f64 = 1042.0 / MEASURED;
/// The side of a room's icon.
const ICON: f64 = 80.0 / MEASURED;
/// Room Cards: the first one's middle, the step to the next, how many fit, and the size of
/// the Path drawn on a card against one on the board.
const CARD_X: f64 = 565.0 / MEASURED;
const CARD_Y: f64 = 507.0 / MEASURED;
const CARD_STEP: f64 = 216.0 / MEASURED;
const CARDS: usize = 6;
const CARD_TILE: f64 = 0.9;
/// Medallions: two columns, measured from the right edge, and three rows.
const MEDAL_X: [f64; 2] = [334.0 / MEASURED, 119.0 / MEASURED];
const MEDAL_Y: f64 = 1113.0 / MEASURED;
const MEDAL_STEP: f64 = 216.5 / MEASURED;
const MEDAL_ROWS: usize = 3;
const MEDAL: f64 = 188.0 / MEASURED;
/// The room on Uromoti's Medallion sits this far above the Medallion's middle.
const MEDAL_ROOM_UP: f64 = 17.0 / MEASURED;

/// How alike a picture and an icon must be (correlation, -1 to 1), and how far ahead of the
/// next icon the best one must be.
const MATCH_AT: f32 = 0.5;
const AHEAD_BY: f32 = 0.08;

/// Room ids as in src/temple/rules.ts, in the order of data/temple-rooms.png.
const ROOMS: [&str; 31] = [
    "garrison", "garrison", "garrison", "commander", "armoury", "generator", "synthflesh",
    "surgeon", "golem", "smithy", "alchemy", "thaumaturge", "corruption", "sacrificial",
    "spymaster", "royal", "currency", "lineage", "augments", "tablets", "uniques",
    "extraction", "terraforming", "terraforming", "terraforming", "terraforming",
    "terraforming", "terraforming", "other", "architect", "atziri",
];
/// Medallion names as in src/temple/medallions.ts, in the order of data/temple-medals.png.
const MEDALS: [&str; 9] = [
    "Quipolatl", "Juatalotli", "Uromoti", "Puhuarte", "Hayoxi", "Estazunti", "Zantipi",
    "Xopec", "Azcapa",
];

/// The name on a Room Card, and the card it is in the planner.
const CARD_NAMES: [(&str, &str); 23] = [
    ("Path", "path"),
    ("Sacrifice Room", "sacrifice"),
    ("Guardhouse", "garrison"),
    ("Commander's Chamber", "commander"),
    ("Depot", "armoury"),
    ("Dynamo", "generator"),
    ("Prosthetic Research", "synthflesh"),
    ("Surgeon's Ward", "surgeon"),
    ("Workshop", "golem"),
    ("Bronzeworks", "smithy"),
    ("Chamber of Souls", "alchemy"),
    ("Thaumaturge's Laboratory", "thaumaturge"),
    ("Crimson Hall", "corruption"),
    ("Altar of Sacrifice", "sacrificial"),
    ("Spymaster's Study", "spymaster"),
    ("Royal Access Chamber", "royal"),
    ("Kishara's Vault", "currency"),
    ("Vault of Reverence", "lineage"),
    ("Jiquani's Vault", "augments"),
    ("Tablet Research Vault", "tablets"),
    ("Ancient Reliquary Vault", "uniques"),
    ("Extraction Chamber", "extraction"),
    ("Terraforming Research", "terraforming"),
];

/// What a tile shows. Mirrors `SeenTile` in src/temple/import.ts.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(tag = "kind", rename_all = "lowercase")]
pub enum Tile {
    /// Which sides the Path is open on, as a `PathShape` in src/temple/board.ts.
    Path { shape: &'static str },
    /// `tier` is `None` when there is a number the app could not read.
    Room { room: &'static str, tier: Option<u8> },
    Architect,
    /// Something is there that the app did not recognise.
    Unknown,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Seen {
    pub index: usize,
    #[serde(flatten)]
    pub tile: Tile,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Board {
    /// Every tile that is not empty.
    pub tiles: Vec<Seen>,
    /// The edge tile in front of Atziri's door, when her picture was found in the wall.
    pub atziri: Option<usize>,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Medal {
    pub medal: &'static str,
    /// The room printed on Uromoti's Medallion.
    pub room: Option<&'static str>,
}

/// One reading of the Temple Console. `None` in a list is a card or Medallion that is there
/// but was not recognised. Mirrors `TempleReading` in src/temple/import.ts.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Reading {
    /// `None` when the board was not found on the picture.
    pub board: Option<Board>,
    pub cards: Vec<Option<String>>,
    pub medals: Vec<Option<Medal>>,
    /// The number in "Medallions (5/6)", when it was read.
    pub medal_count: Option<usize>,
}

/// Letters only, small.
fn letters(text: &str) -> String {
    text.chars().filter(|c| c.is_alphabetic()).flat_map(char::to_lowercase).collect()
}

/// How many letters to change, add or drop to turn one word into the other.
fn edits(a: &str, b: &str) -> usize {
    let b: Vec<char> = b.chars().collect();
    let mut row: Vec<usize> = (0..=b.len()).collect();
    for (i, x) in a.chars().enumerate() {
        let mut corner = row[0];
        row[0] = i + 1;
        for (j, y) in b.iter().enumerate() {
            let changed = corner + usize::from(x != *y);
            corner = row[j + 1];
            row[j + 1] = changed.min(corner + 1).min(row[j] + 1);
        }
    }
    row[b.len()]
}

/// Text recognition slips on the game's small capitals: a wrong letter in five is allowed.
fn says(text: &str, wanted: &str) -> bool {
    let (text, wanted) = (letters(text), letters(wanted));
    edits(&text, &wanted) <= wanted.chars().count() / 5
}

/// Whether the text is that of the Temple Console: its title, or two of its headings (the
/// title can be under another window).
pub fn is_console(lines: &[TextLine]) -> bool {
    let has = |wanted: &str| lines.iter().any(|line| says(&line.text, wanted));
    let headings = ["Room Cards", "Medallions", "Temple Mods", "Place a Room"];
    has("Temple Console") || headings.iter().filter(|heading| has(heading)).count() >= 2
}

/// The card a name belongs to.
fn card_named(text: &str) -> Option<&'static str> {
    let read = letters(text);
    if read.len() < 4 {
        return None;
    }
    CARD_NAMES
        .iter()
        .map(|(name, card)| (edits(&read, &letters(name)), name, *card))
        .min_by_key(|(edits, ..)| *edits)
        .filter(|(edits, name, _)| *edits <= letters(name).chars().count() / 5)
        .map(|(.., card)| card)
}

/// An icon as downloaded.
struct Icon {
    size: usize,
    rgba: Vec<u8>,
}

fn icons(bytes: &[u8]) -> Vec<Icon> {
    let sheet = ritual::decode(bytes).expect("the icon sheets are part of the app");
    let size = sheet.height;
    (0..sheet.width / size)
        .map(|k| Icon {
            size,
            rgba: (0..size)
                .flat_map(|y| {
                    let from = (y * sheet.width + k * size) * 4;
                    sheet.rgba[from..from + size * 4].iter().copied()
                })
                .collect(),
        })
        .collect()
}

fn room_icons() -> &'static [Icon] {
    static ICONS: OnceLock<Vec<Icon>> = OnceLock::new();
    ICONS.get_or_init(|| icons(include_bytes!("../data/temple-rooms.png")))
}

fn medal_icons() -> &'static [Icon] {
    static ICONS: OnceLock<Vec<Icon>> = OnceLock::new();
    ICONS.get_or_init(|| icons(include_bytes!("../data/temple-medals.png")))
}

/// An icon at the size it has on the picture: its solid pixels, from its middle.
struct Stamp {
    pixels: Vec<(i32, i32, [f32; 3])>,
}

/// Takes the mean away and makes the length 1, so comparing is one sum (correlation).
fn normalise(values: &mut [[f32; 3]]) {
    let mean = values.iter().flatten().sum::<f32>() / (values.len() * 3).max(1) as f32;
    values.iter_mut().flatten().for_each(|value| *value -= mean);
    let length = values.iter().flatten().map(|v| v * v).sum::<f32>().sqrt();
    if length > 1e-3 {
        values.iter_mut().flatten().for_each(|value| *value /= length);
    }
}

impl Stamp {
    fn new(icon: &Icon, side: f64, grey: bool) -> Self {
        let n = side.round().max(4.0) as i32;
        let step = icon.size as f64 / f64::from(n);
        let pixel = |x: usize, y: usize| {
            let at = (y.min(icon.size - 1) * icon.size + x.min(icon.size - 1)) * 4;
            &icon.rgba[at..at + 4]
        };
        let mut places = Vec::new();
        let mut colours = Vec::new();
        // Every other pixel says enough about a large icon.
        let every = if n >= 60 { 2 } else { 1 };
        for y in (0..n).step_by(every) {
            for x in (0..n).step_by(every) {
                // Nine points inside each pixel, each between the icon's four nearest.
                let mut sum = [0f32; 4];
                for part in 0..9 {
                    let along = |at: i32, part: i32| {
                        ((f64::from(at) + (f64::from(part) + 0.5) / 3.0) * step - 0.5).max(0.0)
                    };
                    let (u, v) = (along(x, part % 3), along(y, part / 3));
                    let (fu, fv) = (u.fract() as f32, v.fract() as f32);
                    for (dx, dy, weight) in [
                        (0, 0, (1.0 - fu) * (1.0 - fv)),
                        (1, 0, fu * (1.0 - fv)),
                        (0, 1, (1.0 - fu) * fv),
                        (1, 1, fu * fv),
                    ] {
                        let p = pixel(u as usize + dx, v as usize + dy);
                        let alpha = weight * f32::from(p[3]) / 255.0;
                        for c in 0..3 {
                            sum[c] += alpha * f32::from(p[c]);
                        }
                        sum[3] += alpha;
                    }
                }
                if sum[3] < 0.85 * 9.0 {
                    continue;
                }
                let mut rgb = [sum[0] / sum[3], sum[1] / sum[3], sum[2] / sum[3]];
                if grey {
                    rgb = [0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]; 3];
                }
                places.push((x - n / 2, y - n / 2));
                colours.push(rgb);
            }
        }
        normalise(&mut colours);
        let pixels = places.into_iter().zip(colours).map(|((x, y), rgb)| (x, y, rgb)).collect();
        Self { pixels }
    }

    /// How alike the picture is with this icon's middle at (`x`, `y`).
    fn at(&self, picture: &Picture, x: i32, y: i32) -> f32 {
        let (mut sum, mut squares, mut both, mut own) = (0f32, 0f32, 0f32, 0f32);
        for (dx, dy, icon) in &self.pixels {
            let Some(rgb) = rgb(picture, x + dx, y + dy) else {
                return -1.0;
            };
            for c in 0..3 {
                sum += rgb[c];
                squares += rgb[c] * rgb[c];
                both += rgb[c] * icon[c];
                own += icon[c];
            }
        }
        let count = (self.pixels.len() * 3).max(1) as f32;
        let spread = (squares - sum * sum / count).max(1e-3).sqrt();
        (both - own * sum / count) / spread
    }

    /// The best likeness with the middle within `reach` pixels of (`x`, `y`).
    fn near(&self, picture: &Picture, (x, y): (f64, f64), reach: i32) -> f32 {
        let (x, y) = (x.round() as i32, y.round() as i32);
        (-reach..=reach)
            .flat_map(|dy| (-reach..=reach).map(move |dx| (dx, dy)))
            .map(|(dx, dy)| self.at(picture, x + dx, y + dy))
            .fold(-1.0, f32::max)
    }
}

/// Icons at one size, each with its place in the list it came from.
struct Stamps(Vec<(usize, Stamp)>);

impl Stamps {
    fn rooms(side: f64) -> Self {
        let mut all = Vec::new();
        for (k, icon) in room_icons().iter().enumerate() {
            all.push((k, Stamp::new(icon, side, false)));
            // The Architect and Atziri are grey until the temple reaches them.
            if ROOMS[k] == "architect" || ROOMS[k] == "atziri" {
                all.push((k, Stamp::new(icon, side, true)));
            }
        }
        Self(all)
    }

    fn medals(side: f64) -> Self {
        Self(medal_icons().iter().map(|icon| Stamp::new(icon, side, false)).enumerate().collect())
    }

    /// The icon that looks most like the picture there, if one clearly does. `name` says
    /// which icons mean the same, so those do not compete.
    fn best(
        &self,
        picture: &Picture,
        at: (f64, f64),
        reach: i32,
        name: impl Fn(usize) -> &'static str,
    ) -> Option<&'static str> {
        let mut found: Vec<(f32, &'static str)> = self
            .0
            .iter()
            .map(|(k, stamp)| (stamp.near(picture, at, reach), name(*k)))
            .collect();
        found.sort_by(|a, b| b.0.total_cmp(&a.0));
        let (score, best) = *found.first()?;
        let next = found.iter().find(|(_, name)| *name != best).map_or(-1.0, |(s, _)| *s);
        (score >= MATCH_AT && score - next >= AHEAD_BY).then_some(best)
    }
}

fn rgb(picture: &Picture, x: i32, y: i32) -> Option<[f32; 3]> {
    if x < 0 || y < 0 || x as usize >= picture.width || y as usize >= picture.height {
        return None;
    }
    let at = (y as usize * picture.width + x as usize) * 4;
    let p = &picture.pixels[at..at + 4];
    Some([f32::from(p[2]), f32::from(p[1]), f32::from(p[0])])
}

/// Where the board is on the picture.
#[derive(Clone, Copy, Debug, PartialEq)]
struct Lattice {
    x: f64,
    y: f64,
    /// Half a tile's width.
    half: f64,
}

impl Lattice {
    /// A point of a tile: `across` and `down` from its middle, in tiles, along its columns
    /// (down-right on screen) and its rows (down-left on screen).
    fn point(&self, row: f64, column: f64, across: f64, down: f64) -> (f64, f64) {
        let (c, r) = (column + across, row + down);
        (
            self.x + (c - r) * self.half,
            self.y + (c + r - (SIZE - 1) as f64) * self.half * SQUASH,
        )
    }

    /// How warm (red over blue) the picture is around a point of a tile. Floors and frames
    /// are brown and gold, empty tiles and the wall are not.
    fn warmth(&self, picture: &Picture, tile: (f64, f64), across: f64, down: f64) -> f32 {
        let reach = 0.025;
        let mut sum = 0.0;
        for dy in -2..=2 {
            for dx in -2..=2 {
                let (x, y) = self.point(
                    tile.0,
                    tile.1,
                    across + f64::from(dx) * reach / 2.0,
                    down + f64::from(dy) * reach / 2.0,
                );
                let Some([r, _, b]) = rgb(picture, x.round() as i32, y.round() as i32) else {
                    return 0.0;
                };
                sum += r - b;
            }
        }
        sum / 25.0
    }
}

/// How far the faint lines around empty tiles are from the tile's middle, in tiles.
const LINE: f64 = 0.453;

/// How well the lines of all tiles fit: how much greener the picture is on the lines than
/// next to them.
fn fit(picture: &Picture, lattice: &Lattice) -> f32 {
    let green = |row: usize, column: usize, across: f64, down: f64| {
        let (x, y) = lattice.point(row as f64, column as f64, across, down);
        rgb(picture, x.round() as i32, y.round() as i32)
            .map_or(0.0, |[r, g, _]| (g - r).clamp(0.0, 30.0))
    };
    let mut total = 0.0;
    let mut count = 0.0;
    for row in 0..SIZE {
        for column in 0..SIZE {
            for along in [-0.33, -0.2, 0.2, 0.33] {
                for side in [-1.0, 1.0] {
                    let (on, off) = (side * LINE, side * (LINE - 0.05));
                    total += green(row, column, on, along) + green(row, column, along, on)
                        - green(row, column, off, along)
                        - green(row, column, along, off);
                    count += 2.0;
                }
            }
        }
    }
    total / count
}

/// The best fit there must be. The owner's picture gives about 3; one tile off gives 0.1.
const FIT_AT: f32 = 0.8;

fn find_board(picture: &Picture) -> Option<Lattice> {
    let height = picture.height as f64;
    let guess = Lattice {
        x: picture.width as f64 / 2.0,
        y: height * BOARD_Y,
        half: height * HALF_TILE,
    };
    let unit = height / MEASURED;
    let search = |from: Lattice, reach: i32, step: f64, sizes: i32, size_step: f64| {
        let mut best = (f32::MIN, from);
        for size in -sizes..=sizes {
            for dy in -reach..=reach {
                for dx in -reach..=reach {
                    let lattice = Lattice {
                        x: from.x + f64::from(dx) * step,
                        y: from.y + f64::from(dy) * step,
                        half: from.half * (1.0 + f64::from(size) * size_step),
                    };
                    let score = fit(picture, &lattice);
                    if score > best.0 {
                        best = (score, lattice);
                    }
                }
            }
        }
        best
    };
    // The lines are about four pixels wide on the measured picture.
    let (_, rough) = search(guess, 8, 3.0 * unit, 4, 0.004);
    let (score, exact) = search(rough, 3, unit, 3, 0.0015);
    (score >= FIT_AT).then_some(exact)
}

/// `PathShape` in src/temple/board.ts for the open sides up, right, down, left.
fn shape(open: [bool; 4]) -> Option<&'static str> {
    Some(match open {
        [true, true, true, true] => "cross",
        [true, false, true, false] => "ns",
        [false, true, false, true] => "ew",
        [true, true, false, false] => "ne",
        [false, true, true, false] => "se",
        [false, false, true, true] => "sw",
        [true, false, false, true] => "nw",
        [true, true, true, false] => "nes",
        [false, true, true, true] => "esw",
        [true, false, true, true] => "nsw",
        [true, true, false, true] => "new",
        // Dead ends and closed tiles do not exist as cards.
        _ => return None,
    })
}

/// How warm a floor is at least. The owner's dimmest floor is about 9, an empty tile 0.
const FLOOR: f32 = 4.0;

enum Floor {
    Empty,
    Path(Option<&'static str>),
    Room,
}

/// Whether a tile holds nothing, a Path or a room, from where its floor is.
fn floor(picture: &Picture, lattice: &Lattice, tile: (f64, f64)) -> Floor {
    let warm = |across: f64, down: f64| lattice.warmth(picture, tile, across, down);
    // A room's floor fills the tile. These corners are above and below, and left and right
    // of its icon on screen.
    let corners = [(0.33, 0.33), (-0.33, -0.33), (0.33, -0.33), (-0.33, 0.33)];
    if corners.iter().filter(|(a, d)| warm(*a, *d) >= FLOOR).count() >= 3 {
        return Floor::Room;
    }
    // A Path is a corridor through the middle, with arms to its open sides.
    let middle = warm(0.0, 0.1).max(warm(0.0, -0.1)).max(warm(0.1, 0.0));
    if middle < FLOOR {
        return Floor::Empty;
    }
    let sides = [(0.0, -1.0), (1.0, 0.0), (0.0, 1.0), (-1.0, 0.0)];
    let open = sides.map(|(across, down)| {
        let arm = [0.33, 0.37, 0.41].map(|at| warm(across * at, down * at));
        arm.iter().sum::<f32>() / 3.0 >= 0.4 * middle
    });
    Floor::Path(shape(open))
}

/// The smallest picture height tier numbers are read from; the owner's picture made
/// smaller reads right from 900 up.
const SMALLEST_NUMBERS: usize = 850;

/// The tier number at the lower right of a room's icon: strokes in pale yellow. A Tier 1
/// room has none. `None` when something is there that is not a number we know.
fn tier(picture: &Picture, (x, y): (f64, f64)) -> Option<u8> {
    // On a smaller picture the strokes run into each other.
    if picture.height < SMALLEST_NUMBERS {
        return None;
    }
    let unit = picture.height as f64 / MEASURED;
    let at = |offset: f64| offset * unit;
    let (left, right) = ((x + at(13.0)).round() as i32, (x + at(66.0)).round() as i32);
    let (top, bottom) = ((y + at(16.0)).round() as i32, (y + at(35.0)).round() as i32);
    let pale = |x: i32, y: i32| {
        rgb(picture, x, y).is_some_and(|[r, g, b]| {
            r >= 120.0 && g >= 0.93 * r && b >= 0.55 * r && b <= 0.95 * r
        })
    };
    // Each run of columns that are pale over most of the height is a stroke.
    let mut strokes = Vec::new();
    let mut from = None;
    for x in left..=right {
        let share = (top..bottom).filter(|y| pale(x, *y)).count() as f64
            / f64::from((bottom - top).max(1));
        match (share >= 0.6, from) {
            (true, None) => from = Some(x),
            (false, Some(start)) => {
                strokes.push((start, x));
                from = None;
            }
            _ => {}
        }
    }
    // The V of a IV slants, so no column of it is pale all the way: count its pale pixels.
    let after = strokes.last().map_or(left, |stroke| stroke.1 + at(3.0).round() as i32);
    let rest = (after..=right)
        .flat_map(|x| (top..bottom).map(move |y| (x, y)))
        .filter(|(x, y)| pale(*x, *y))
        .count() as f64
        / (unit * unit);
    match (strokes.len(), rest > 60.0) {
        (0, false) => Some(1),
        (2, false) => Some(2),
        (3, false) => Some(3),
        (1, true) => Some(4),
        _ => None,
    }
}

fn read_board(picture: &Picture, stamps: &Stamps) -> Option<Board> {
    let lattice = find_board(picture)?;
    let unit = picture.height as f64 / MEASURED;
    let reach = (4.0 * unit).round().max(2.0) as i32;
    let icon_at = |row: f64, column: f64| {
        let (x, y) = lattice.point(row, column, 0.0, 0.0);
        (x - unit, y - unit)
    };
    let mut tiles = Vec::new();
    for index in 0..SIZE * SIZE {
        let (row, column) = ((index / SIZE) as f64, (index % SIZE) as f64);
        let tile = match floor(picture, &lattice, (row, column)) {
            Floor::Empty => continue,
            Floor::Path(Some(shape)) => Tile::Path { shape },
            Floor::Path(None) => Tile::Unknown,
            Floor::Room => {
                let at = icon_at(row, column);
                match stamps.best(picture, at, reach, |k| ROOMS[k]) {
                    Some("architect") => Tile::Architect,
                    Some("atziri") | None => Tile::Unknown,
                    Some(room) => Tile::Room { room, tier: tier(picture, at) },
                }
            }
        };
        tiles.push(Seen { index, tile });
    }
    // Atziri's chamber is in the wall, one step outside the edge tile in front of it.
    let last = SIZE - 1;
    let atziri = (0..SIZE)
        .flat_map(|k| {
            let at = k as f64;
            [
                (k, (-1.0, at)),
                (last * SIZE + k, (SIZE as f64, at)),
                (k * SIZE, (at, -1.0)),
                (k * SIZE + last, (at, SIZE as f64)),
            ]
        })
        .find(|(_, tile)| {
            matches!(floor(picture, &lattice, *tile), Floor::Room)
                && stamps.best(picture, icon_at(tile.0, tile.1), reach, |k| ROOMS[k])
                    == Some("atziri")
        })
        .map(|(edge, _)| edge);
    Some(Board { tiles, atziri })
}

/// The Room Cards from the top. Stops at the first place without a card.
fn read_cards(picture: &Picture, lines: &[TextLine], stamps: &Stamps) -> Vec<Option<String>> {
    let height = picture.height as f64;
    let unit = height / MEASURED;
    let reach = (5.0 * unit).round().max(2.0) as i32;
    let mut cards = Vec::new();
    for k in 0..CARDS {
        let (x, y) = (height * CARD_X, height * (CARD_Y + k as f64 * CARD_STEP));
        let named = lines
            .iter()
            .filter(|line| {
                let middle = f64::from(line.y + line.height / 2.0);
                f64::from(line.x) < x && (middle - y).abs() < height * CARD_STEP / 4.0
            })
            .find_map(|line| card_named(&line.text));
        // A Path on a card is drawn like one on the board, only smaller.
        let card = Lattice {
            x,
            y: y + (SIZE - 1) as f64 * height * HALF_TILE * CARD_TILE * SQUASH,
            half: height * HALF_TILE * CARD_TILE,
        };
        let drawn = floor(picture, &card, (0.0, 0.0));
        let seen = match (named, drawn) {
            (Some("path") | None, Floor::Path(shape)) => shape.map(|shape| {
                if shape == "cross" { "path".to_string() } else { format!("path-{shape}") }
            }),
            (Some("path"), _) => None,
            (Some(card), _) => Some(card.to_string()),
            (None, Floor::Room) => stamps
                .best(picture, (x - unit, y), reach, |k| ROOMS[k])
                .filter(|room| !matches!(*room, "architect" | "atziri" | "other"))
                .map(str::to_string),
            (None, Floor::Empty) => break,
        };
        cards.push(seen);
    }
    cards
}

/// "Medallions (5/6)": the 5.
fn medal_count(lines: &[TextLine]) -> Option<usize> {
    lines.iter().filter(|line| says(&line.text, "Medallions")).find_map(|line| {
        let (_, count) = line.text.split_once('(')?;
        let (have, _) = count.split_once('/')?;
        have.trim().parse().ok().filter(|have| *have <= MEDAL_X.len() * MEDAL_ROWS)
    })
}

/// The Medallions, row by row. An empty place is almost black.
fn read_medals(picture: &Picture, rooms: &Stamps) -> Vec<Option<Medal>> {
    let height = picture.height as f64;
    let unit = height / MEASURED;
    let stamps = Stamps::medals(height * MEDAL);
    let reach = (4.0 * unit).round().max(2.0) as i32;
    let mut medals = Vec::new();
    for row in 0..MEDAL_ROWS {
        for from_right in MEDAL_X {
            let x = picture.width as f64 - height * from_right;
            let y = height * (MEDAL_Y + row as f64 * MEDAL_STEP);
            if !framed(picture, x, y) {
                continue;
            }
            let medal = stamps.best(picture, (x, y), reach, |k| MEDALS[k]);
            let room_at = (x, y - height * MEDAL_ROOM_UP);
            let room = rooms
                .best(picture, room_at, reach, |k| ROOMS[k])
                .filter(|room| !matches!(*room, "architect" | "atziri" | "other"));
            medals.push(match (medal, room) {
                // The room's icon covers the middle of Uromoti's Medallion.
                (Some("Uromoti") | None, Some(room)) => {
                    Some(Medal { medal: "Uromoti", room: Some(room) })
                }
                (Some(medal), _) => Some(Medal { medal, room: None }),
                (None, None) => None,
            });
        }
    }
    medals
}

/// Whether a Medallion is there: its stand and metal are lit, an empty place is dark.
fn framed(picture: &Picture, x: f64, y: f64) -> bool {
    let reach = (picture.height as f64 * MEDAL * 0.3) as i32;
    let (mut lit, mut all) = (0, 0);
    for dy in (-reach..=reach).step_by(3) {
        for dx in (-reach..=reach).step_by(3) {
            if let Some([r, g, b]) = rgb(picture, x as i32 + dx, y as i32 + dy) {
                all += 1;
                lit += usize::from(r + g + b >= 75.0);
            }
        }
    }
    lit * 3 >= all && all > 0
}

/// Reads the Temple Console. `lines` is the text on the same picture, in its pixels.
pub fn read(picture: &Picture, lines: &[TextLine]) -> Reading {
    let rooms = Stamps::rooms(picture.height as f64 * ICON);
    Reading {
        board: read_board(picture, &rooms),
        cards: read_cards(picture, lines, &rooms),
        medals: read_medals(picture, &rooms),
        medal_count: medal_count(lines),
    }
}

#[cfg(test)]
#[path = "temple_drawn.rs"]
pub(crate) mod drawn;

#[cfg(test)]
mod tests {
    use super::drawn::{self, Console, Draw};
    use super::*;

    fn line(text: &str, x: f32, y: f32) -> TextLine {
        TextLine { text: text.into(), x, y, width: 100.0, height: 16.0 }
    }

    fn room(index: usize, room: &'static str, tier: u8) -> Seen {
        Seen { index, tile: Tile::Room { room, tier: Some(tier) } }
    }

    fn path(index: usize, shape: &'static str) -> Seen {
        Seen { index, tile: Tile::Path { shape } }
    }

    fn medal(medal: &'static str, room: Option<&'static str>) -> Option<Medal> {
        Some(Medal { medal, room })
    }

    #[test]
    fn reads_a_whole_temple() {
        let reading = read(&drawn::temple().picture(), &[]);
        let board = reading.board.unwrap();
        assert_eq!(board.atziri, Some(4));
        assert_eq!(
            board.tiles,
            [
                room(13, "armoury", 1),
                room(22, "garrison", 3),
                Seen { index: 25, tile: Tile::Architect },
                room(30, "smithy", 2),
                room(34, "generator", 4),
                path(43, "esw"),
                path(51, "se"),
                path(52, "nsw"),
                path(58, "nes"),
                path(59, "ew"),
                path(60, "new"),
                path(61, "sw"),
                path(67, "ns"),
                path(70, "ne"),
                path(71, "nw"),
                path(76, "cross"),
            ]
        );
        let cards = ["path-nes", "garrison", "synthflesh", "path", "sacrificial"];
        assert_eq!(reading.cards, cards.map(|card| Some(card.to_string())));
        assert_eq!(
            reading.medals,
            [
                medal("Uromoti", Some("commander")),
                medal("Puhuarte", None),
                medal("Estazunti", None),
                medal("Hayoxi", None),
            ]
        );
    }

    #[test]
    fn an_empty_console_has_nothing_made_up() {
        let reading = read(&Console::empty().picture(), &[]);
        assert_eq!(reading.board, Some(Board { tiles: vec![], atziri: None }));
        assert!(reading.cards.is_empty() && reading.medals.is_empty());
    }

    /// The measures in this file come from the owner's console. The picture is private, so it
    /// is not in the repository; run this by hand after changing how the reader looks:
    /// `TEMPLE_PICTURE=path.png cargo test reads_the_owners_temple -- --ignored`.
    #[test]
    #[ignore = "needs the owner's private picture"]
    fn reads_the_owners_temple() {
        let file = std::env::var("TEMPLE_PICTURE").expect("TEMPLE_PICTURE names the picture");
        let shot = Console::load(&std::fs::read(file).unwrap());
        let reading = read(&shot.picture(), &[]);
        let board = reading.board.unwrap();
        assert_eq!(board.atziri, Some(4));
        assert_eq!(
            board.tiles,
            [
                room(13, "armoury", 1),
                room(21, "spymaster", 1),
                room(22, "garrison", 3),
                Seen { index: 25, tile: Tile::Architect },
                room(30, "garrison", 2),
                path(39, "new"),
                path(40, "cross"),
                path(48, "se"),
                path(49, "cross"),
                path(57, "cross"),
                path(66, "cross"),
                path(67, "cross"),
                path(76, "cross"),
            ]
        );
        let cards = ["path-nes", "garrison", "synthflesh", "path-ne", "sacrificial", "smithy"];
        assert_eq!(reading.cards, cards.map(|card| Some(card.to_string())));
        assert_eq!(
            reading.medals,
            [
                medal("Uromoti", Some("commander")),
                medal("Puhuarte", None),
                medal("Estazunti", None),
                medal("Uromoti", Some("commander")),
                medal("Hayoxi", None),
            ]
        );
    }

    #[test]
    fn a_card_goes_by_its_name_first() {
        let shot = drawn::temple();
        let lines = [
            line("PATH", 160.0, 246.0),
            line("Guardhousc", 95.0, 354.0),
            line("SACRIFICE ROOM", 60.0, 462.0),
            line("Medallions (5/6)", 1750.0, 474.0),
        ];
        let reading = read(&shot.picture(), &lines);
        assert_eq!(reading.cards[0].as_deref(), Some("path-nes"));
        assert_eq!(reading.cards[1].as_deref(), Some("garrison"));
        assert_eq!(reading.cards[2].as_deref(), Some("sacrifice"));
        assert_eq!(reading.medal_count, Some(5));
    }

    /// Every icon is named as itself.
    #[test]
    fn tells_every_room_and_medallion_apart() {
        let height = drawn::HEIGHT as f64;
        let at = drawn::tile_at(1.0, 4.0);
        let rooms = Stamps::rooms(height * ICON);
        for (k, name) in ROOMS.iter().enumerate() {
            let mut console = Console::empty();
            console.tile(13, Draw::Path([true; 4]));
            console.room_icon(k, at);
            let named = rooms.best(&console.picture(), at, 2, |k| ROOMS[k]);
            assert_eq!(named, Some(*name), "room icon {k}");
        }
        let at = Console::medal_at(0);
        let medals = Stamps::medals(height * MEDAL);
        for (k, name) in MEDALS.iter().enumerate() {
            let mut console = Console::empty();
            console.medal_icon(k, at);
            let named = medals.best(&console.picture(), at, 2, |k| MEDALS[k]);
            assert_eq!(named, Some(*name), "medallion {k}");
        }
    }

    #[test]
    fn a_covered_room_is_unknown_not_a_guess() {
        let mut console = drawn::temple();
        let (x, y) = drawn::tile_at(1.0, 4.0);
        for dy in -20..20 {
            for dx in -20..20 {
                let shade = (dx * 7 + dy * 13_i32).rem_euclid(90) as f32;
                console.set(x as i32 + dx, y as i32 + dy, [shade; 3]);
            }
        }
        let board = read(&console.picture(), &[]).board.unwrap();
        assert_eq!(board.tiles[0], Seen { index: 13, tile: Tile::Unknown });
    }

    #[test]
    fn another_window_has_no_board() {
        let favours = Console::load(include_bytes!("../testdata/favours-1080.png"));
        assert_eq!(read(&favours.picture(), &[]).board, None);
    }

    #[test]
    fn names_allow_a_misread_letter_but_not_another_name() {
        assert_eq!(card_named("Kishara's Vauit"), Some("currency"));
        assert_eq!(card_named("Jiquani's Vault"), Some("augments"));
        assert_eq!(card_named("PATH"), Some("path"));
        assert_eq!(card_named("Life"), None);
        assert_eq!(card_named("Life 2.076/2.076"), None);
        assert_eq!(medal_count(&[line("MEDALLIONS (0/6)", 0.0, 0.0)]), Some(0));
        assert_eq!(medal_count(&[line("MEDALLIONS (S/6)", 0.0, 0.0)]), None);
    }
}
