//! Reading the Ritual **Favours** window from one screenshot (roadmap Part 4f): where its
//! 12 by 10 grid is, which cells hold an item, which item each one is (by comparing the
//! picture with the item pictures poe2scout lists), and the Tribute numbers in the text.
//! No Windows or Tauri code here, so it is tested anywhere; the key press, the picture and
//! the prices are in favours.rs.
//!
//! Pictures are 4 bytes a pixel, blue, green, red, alpha, top row first (as screen.rs
//! takes them).

use std::collections::HashMap;
use std::io::Cursor;

use serde::Serialize;

use crate::economy::ScoutAnyItem;
use crate::rewards::TextLine;

/// The Favours grid: 12 columns, 10 rows.
pub const COLUMNS: usize = 12;
pub const ROWS: usize = 10;

/// One inventory cell is this much of the game's height (52.6 pixels at 1080, 105 at
/// 2160; measured on the owner's 2160-pixel screenshot, 2026-12-16).
pub const CELL_PER_HEIGHT: f64 = 0.04873;

/// The comparison picture's pixels per grid cell.
const SAMPLE: usize = 16;

/// How alike a picture on the grid and an item picture must be (correlation, -1 to 1).
pub const MATCH_AT: f32 = 0.72;
/// A second item this close to the best one makes the match unsure.
const UNSURE_WITHIN: f32 = 0.03;

/// A picture in memory, borrowed.
#[derive(Clone, Copy)]
pub struct Picture<'a> {
    pub width: usize,
    pub height: usize,
    /// Blue, green, red, alpha.
    pub pixels: &'a [u8],
}

impl Picture<'_> {
    fn rgb(&self, x: usize, y: usize) -> [f32; 3] {
        let at = (y * self.width + x) * 4;
        let p = &self.pixels[at..at + 4];
        [f32::from(p[2]), f32::from(p[1]), f32::from(p[0])]
    }

    fn luma(&self, x: usize, y: usize) -> f32 {
        let [r, g, b] = self.rgb(x, y);
        0.299 * r + 0.587 * g + 0.114 * b
    }
}

/// Where the grid is on the picture, in its pixels.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Grid {
    /// Top-left corner of the first cell.
    pub x: f64,
    pub y: f64,
    /// Width and height of one cell.
    pub cell: f64,
}

impl Grid {
    /// One cell's box: x, y, width, height.
    pub fn cell_box(&self, column: usize, row: usize) -> (f64, f64, f64, f64) {
        (
            self.x + column as f64 * self.cell,
            self.y + row as f64 * self.cell,
            self.cell,
            self.cell,
        )
    }
}

fn fold(text: &str) -> String {
    text.to_lowercase()
}

/// A whole number in the text with its thousands marks dropped: "1.067" and "1,067" are
/// 1067. `None` when there is no digit.
fn number(text: &str) -> Option<u32> {
    let digits: String = text.chars().filter(char::is_ascii_digit).collect();
    if digits.is_empty() || digits.len() > 7 {
        return None;
    }
    digits.parse().ok()
}

/// The line that shows the Tribute the player has ("1.067 TRIBUTE", under the title):
/// the topmost line that says Tribute with a number. Its index and the amount.
pub fn tribute(lines: &[TextLine]) -> Option<(usize, u32)> {
    lines
        .iter()
        .enumerate()
        .filter(|(_, line)| fold(&line.text).contains("tribute"))
        .filter_map(|(index, line)| {
            let before = fold(&line.text);
            let before = &before[..before.find("tribute")?];
            Some((index, line.y, number(before)?))
        })
        .min_by(|a, b| a.1.total_cmp(&b.1))
        .map(|(index, _, amount)| (index, amount))
}

/// The window's title line ("FAVOURS").
fn title(lines: &[TextLine]) -> Option<&TextLine> {
    lines.iter().find(|line| {
        let text = fold(&line.text);
        let text = text.trim();
        text == "favours"
            || text == "favors"
            || text.trim_matches(|c: char| !c.is_alphabetic()) == "favours"
    })
}

/// A Tribute price in an item's description (the hovered item's tooltip): any other line
/// with a number and "Tribute", below the header line.
pub fn hovered_cost(lines: &[TextLine], header: usize) -> Option<u32> {
    let top = lines.get(header)?.y;
    lines
        .iter()
        .enumerate()
        .filter(|(index, line)| *index != header && line.y > top)
        .filter(|(_, line)| fold(&line.text).contains("tribute"))
        .find_map(|(_, line)| number(&line.text))
}

/// Mean brightness of each column (or row) of the box, for finding grid lines.
fn profile(picture: &Picture, from: (usize, usize), to: (usize, usize), columns: bool) -> Vec<f32> {
    let (x0, y0) = from;
    let (x1, y1) = (to.0.min(picture.width), to.1.min(picture.height));
    if x1 <= x0 || y1 <= y0 {
        return Vec::new();
    }
    if columns {
        (x0..x1)
            .map(|x| {
                (y0..y1).step_by(2).map(|y| picture.luma(x, y)).sum::<f32>()
                    / ((y1 - y0).div_ceil(2)) as f32
            })
            .collect()
    } else {
        (y0..y1)
            .map(|y| {
                (x0..x1).step_by(2).map(|x| picture.luma(x, y)).sum::<f32>()
                    / ((x1 - x0).div_ceil(2)) as f32
            })
            .collect()
    }
}

/// How well `lines` + 1 grid lines, `cell` apart from `start` (both in profile pixels),
/// fit the profile: bright lines, darker cell middles, and no such line just outside.
fn lattice(profile: &[f32], start: f64, cell: f64, lines: usize) -> Option<f32> {
    let at = |position: f64| -> Option<f32> {
        let index = position.round() as isize;
        if index < 1 || index as usize + 1 >= profile.len() {
            return None;
        }
        let index = index as usize;
        Some(
            profile[index - 1]
                .max(profile[index])
                .max(profile[index + 1]),
        )
    };
    let mut bright = 0.0;
    let mut dark = 0.0;
    for k in 0..=lines {
        bright += at(start + k as f64 * cell)?;
        if k < lines {
            dark += at(start + (k as f64 + 0.5) * cell)?;
        }
    }
    let bright = bright / (lines + 1) as f32;
    let dark = dark / lines as f32;
    // A line one cell outside means the lattice is shifted by a cell.
    let outside = [start - cell, start + (lines + 1) as f64 * cell]
        .iter()
        .filter_map(|p| at(*p))
        .map(|value| (value - dark).max(0.0))
        .sum::<f32>();
    Some(bright - dark - 0.5 * outside)
}

/// Finds the Favours grid. `lines` is the text read on the same picture, in its pixels;
/// `cell_guess` the cell size the game's height gives. `None` when the window is not
/// open (no Tribute line) or no grid shows.
pub fn find_grid(picture: &Picture, lines: &[TextLine], cell_guess: f64) -> Option<Grid> {
    let (header, _) = tribute(lines)?;
    let header = &lines[header];
    let header_middle = (
        f64::from(header.y) + f64::from(header.height) / 2.0,
        f64::from(header.x) + f64::from(header.width) / 2.0,
    );
    // Where the grid should be: centred under the title, just below the Tribute bar.
    let centre_x = match title(lines) {
        Some(title) => f64::from(title.x) + f64::from(title.width) / 2.0,
        None => header_middle.1 - 0.6 * cell_guess,
    };
    let top_guess = header_middle.0 + 0.70 * cell_guess;
    let left_guess = centre_x - COLUMNS as f64 / 2.0 * cell_guess;

    let mut best: Option<(f32, Grid)> = None;
    let clamp = |value: f64| value.max(0.0) as usize;
    // Sizes from 80% to 120% of the guess, a quarter pixel apart.
    let steps = (cell_guess * 0.4 / 0.25).ceil() as usize;
    // The profiles cover the widest grid searched, with room for the line outside.
    let reach = cell_guess * 1.2;
    let box_from = (
        clamp(left_guess - 2.0 * reach),
        clamp(top_guess - 2.0 * reach),
    );
    let box_to = (
        clamp(left_guess + (COLUMNS as f64 + 2.0) * reach),
        clamp(top_guess + (ROWS as f64 + 2.0) * reach),
    );
    // Columns are measured over the rows the grid can be in, and rows over its columns.
    let column_profile = profile(
        picture,
        (box_from.0, clamp(top_guess)),
        (box_to.0, clamp(top_guess + ROWS as f64 * cell_guess * 0.8)),
        true,
    );
    let row_profile = profile(
        picture,
        (clamp(left_guess), box_from.1),
        (
            clamp(left_guess + COLUMNS as f64 * cell_guess * 0.8),
            box_to.1,
        ),
        false,
    );
    for step in 0..=steps {
        let cell = cell_guess * 0.8 + step as f64 * 0.25;
        let search =
            |profile: &[f32], guess: f64, origin: usize, lines: usize| -> Option<(f32, f64)> {
                let from = (guess - 0.6 * cell - origin as f64).floor() as isize;
                let to = (guess + 0.6 * cell - origin as f64).ceil() as isize;
                (from..=to)
                    .filter_map(|start| {
                        let score = lattice(profile, start as f64, cell, lines)?;
                        Some((score, start as f64 + origin as f64))
                    })
                    .max_by(|a, b| a.0.total_cmp(&b.0))
            };
        let Some((across, x)) = search(&column_profile, left_guess, box_from.0, COLUMNS) else {
            continue;
        };
        let Some((down, y)) = search(&row_profile, top_guess, box_from.1, ROWS) else {
            continue;
        };
        let score = across + down;
        if best.is_none_or(|(old, _)| score > old) {
            best = Some((score, Grid { x, y, cell }));
        }
    }
    // Lines must stand out from the cells (the grid's lines are clearly brighter).
    let (_, coarse) = best.filter(|(score, _)| *score > 12.0)?;
    // Then the exact place of each line, and the straight line through them.
    let across = refine(
        &column_profile,
        coarse.x - box_from.0 as f64,
        coarse.cell,
        COLUMNS,
    );
    let down = refine(
        &row_profile,
        coarse.y - box_from.1 as f64,
        coarse.cell,
        ROWS,
    );
    Some(match (across, down) {
        (Some((x, w)), Some((y, h))) => Grid {
            x: x + box_from.0 as f64,
            y: y + box_from.1 as f64,
            cell: (w + h) / 2.0,
        },
        _ => coarse,
    })
}

/// The brightest pixel near each line the rough lattice gives, and the best straight fit
/// through them: start and cell size. `None` if too few lines stand out.
fn refine(profile: &[f32], start: f64, cell: f64, lines: usize) -> Option<(f64, f64)> {
    let near = (cell * 0.12).max(1.0);
    let mut points: Vec<(f64, f64)> = Vec::new();
    for k in 0..=lines {
        let guess = start + k as f64 * cell;
        let from = (guess - near).floor().max(0.0) as usize;
        let to = ((guess + near).ceil() as usize).min(profile.len().saturating_sub(1));
        if from >= to {
            continue;
        }
        let peak = (from..=to).max_by(|a, b| profile[*a].total_cmp(&profile[*b]))?;
        // Centre of the peak, weighted by its neighbours.
        let value = |i: usize| f64::from(profile[i]);
        let (left, right) = (
            value(peak.saturating_sub(1)),
            value((peak + 1).min(profile.len() - 1)),
        );
        let middle = value(peak);
        let bottom = left.min(right).min(middle);
        let weights = (left - bottom, middle - bottom, right - bottom);
        let total = weights.0 + weights.1 + weights.2;
        let at = if total > 0.0 {
            peak as f64 + (weights.2 - weights.0) / total
        } else {
            peak as f64
        };
        points.push((k as f64, at));
    }
    let fit = |points: &[(f64, f64)]| -> Option<(f64, f64)> {
        if points.len() < lines / 2 + 2 {
            return None;
        }
        let n = points.len() as f64;
        let mean_k = points.iter().map(|p| p.0).sum::<f64>() / n;
        let mean_x = points.iter().map(|p| p.1).sum::<f64>() / n;
        let spread = points.iter().map(|p| (p.0 - mean_k).powi(2)).sum::<f64>();
        let slope = points
            .iter()
            .map(|p| (p.0 - mean_k) * (p.1 - mean_x))
            .sum::<f64>()
            / spread;
        Some((mean_x - slope * mean_k, slope))
    };
    // Fit, drop the lines that sit off the fit (a bright frame edge next to the first
    // line, art over a line), and fit again.
    let (start, slope) = fit(&points)?;
    let kept: Vec<(f64, f64)> = points
        .iter()
        .copied()
        .filter(|(k, at)| (at - (start + k * slope)).abs() <= (cell * 0.03).max(1.0))
        .collect();
    let (start, slope) = fit(&kept)?;
    // A fit far from the rough lattice means stray bright pixels won.
    if (slope - cell).abs() > cell * 0.05 {
        return None;
    }
    Some((start, slope))
}

/// An item's dark blue cell background.
fn navy(rgb: [f32; 3]) -> bool {
    let [r, g, b] = rgb;
    b >= 18.0 && b - r.max(g) >= 8.0
}

/// Which cells hold an item: a quarter or more of the cell's inside is the dark blue an
/// item sits on. `[row][column]`.
pub fn occupied(picture: &Picture, grid: &Grid) -> [[bool; COLUMNS]; ROWS] {
    let mut found = [[false; COLUMNS]; ROWS];
    for (row, cells) in found.iter_mut().enumerate() {
        for (column, cell) in cells.iter_mut().enumerate() {
            let (x, y, w, h) = grid.cell_box(column, row);
            let margin = w * 0.12;
            let (x0, y0) = ((x + margin) as usize, (y + margin) as usize);
            let (x1, y1) = (
                ((x + w - margin) as usize).min(picture.width),
                ((y + h - margin) as usize).min(picture.height),
            );
            let mut blue = 0usize;
            let mut all = 0usize;
            for py in (y0..y1).step_by(2) {
                for px in (x0..x1).step_by(2) {
                    all += 1;
                    if navy(picture.rgb(px, py)) {
                        blue += 1;
                    }
                }
            }
            *cell = all > 0 && blue * 4 >= all;
        }
    }
    found
}

/// The background colour an item picture is drawn on in the Favours grid.
const BACKGROUND: [f32; 3] = [6.0, 6.0, 30.0];

/// An item picture made ready for comparing.
#[derive(Clone, Debug)]
pub struct Icon {
    pub columns: usize,
    pub rows: usize,
    sample: Vec<f32>,
}

/// An item picture decoded: width, height, and red, green, blue, alpha per pixel.
pub struct Decoded {
    pub width: usize,
    pub height: usize,
    pub rgba: Vec<u8>,
}

/// Decodes a PNG item picture. `None` for anything else.
pub fn decode(bytes: &[u8]) -> Option<Decoded> {
    let mut decoder = png::Decoder::new(Cursor::new(bytes));
    decoder.set_transformations(png::Transformations::EXPAND | png::Transformations::STRIP_16);
    let mut reader = decoder.read_info().ok()?;
    let mut buffer = vec![0; reader.output_buffer_size()];
    let frame = reader.next_frame(&mut buffer).ok()?;
    let (width, height) = (frame.width as usize, frame.height as usize);
    let data = &buffer[..frame.buffer_size()];
    let rgba: Vec<u8> = match frame.color_type {
        png::ColorType::Rgba => data.to_vec(),
        png::ColorType::Rgb => data
            .chunks_exact(3)
            .flat_map(|p| [p[0], p[1], p[2], 255])
            .collect(),
        png::ColorType::GrayscaleAlpha => data
            .chunks_exact(2)
            .flat_map(|p| [p[0], p[0], p[0], p[1]])
            .collect(),
        png::ColorType::Grayscale => data.iter().flat_map(|&v| [v, v, v, 255]).collect(),
        png::ColorType::Indexed => return None,
    };
    (rgba.len() == width * height * 4).then_some(Decoded {
        width,
        height,
        rgba,
    })
}

/// Zero mean, unit length, so comparing is one sum (correlation).
fn normalise(mut sample: Vec<f32>) -> Vec<f32> {
    let mean = sample.iter().sum::<f32>() / sample.len().max(1) as f32;
    for value in &mut sample {
        *value -= mean;
    }
    let length = sample.iter().map(|v| v * v).sum::<f32>().sqrt();
    if length > 1e-3 {
        for value in &mut sample {
            *value /= length;
        }
    }
    sample
}

/// `unit` is the width of a one-cell picture (an Omen's), which sets how many cells an
/// item covers.
pub fn icon(decoded: &Decoded, unit: f64) -> Option<Icon> {
    if decoded.width == 0 || decoded.height == 0 || unit <= 0.0 {
        return None;
    }
    let columns = ((decoded.width as f64 / unit).round() as usize).clamp(1, 2);
    let rows = ((decoded.height as f64 / unit).round() as usize).clamp(1, 4);
    let (w, h) = (columns * SAMPLE, rows * SAMPLE);
    let mut sample = Vec::with_capacity(w * h * 3);
    for sy in 0..h {
        let y0 = sy * decoded.height / h;
        let y1 = ((sy + 1) * decoded.height / h).max(y0 + 1);
        for sx in 0..w {
            let x0 = sx * decoded.width / w;
            let x1 = ((sx + 1) * decoded.width / w).max(x0 + 1);
            let mut sum = [0f32; 3];
            let mut count = 0f32;
            for y in y0..y1 {
                for x in x0..x1 {
                    let p = &decoded.rgba[(y * decoded.width + x) * 4..][..4];
                    let alpha = f32::from(p[3]) / 255.0;
                    for (c, total) in sum.iter_mut().enumerate() {
                        *total += f32::from(p[c]) * alpha + BACKGROUND[c] * (1.0 - alpha);
                    }
                    count += 1.0;
                }
            }
            sample.extend(sum.iter().map(|total| total / count));
        }
    }
    Some(Icon {
        columns,
        rows,
        sample: normalise(sample),
    })
}

/// The grid picture under `columns` by `rows` cells from (`column`, `row`), made the same
/// size as an icon's sample.
fn grid_sample(
    picture: &Picture,
    grid: &Grid,
    column: usize,
    row: usize,
    columns: usize,
    rows: usize,
) -> Vec<f32> {
    let (x, y, _, _) = grid.cell_box(column, row);
    let (w, h) = (columns * SAMPLE, rows * SAMPLE);
    let step = grid.cell / SAMPLE as f64;
    let mut sample = Vec::with_capacity(w * h * 3);
    for sy in 0..h {
        let y0 = (y + sy as f64 * step) as usize;
        let y1 = ((y + (sy + 1) as f64 * step) as usize)
            .max(y0 + 1)
            .min(picture.height);
        for sx in 0..w {
            let x0 = (x + sx as f64 * step) as usize;
            let x1 = ((x + (sx + 1) as f64 * step) as usize)
                .max(x0 + 1)
                .min(picture.width);
            let mut sum = [0f32; 3];
            let mut count = 0f32;
            for py in y0..y1 {
                for px in x0..x1 {
                    let rgb = picture.rgb(px, py);
                    for c in 0..3 {
                        sum[c] += rgb[c];
                    }
                    count += 1.0;
                }
            }
            sample.extend(sum.iter().map(|total| total / count.max(1.0)));
        }
    }
    normalise(sample)
}

/// One item found on the grid.
#[derive(Clone, Debug, PartialEq)]
pub struct Found {
    /// Index into the icons given to `identify`.
    pub item: usize,
    pub column: usize,
    pub row: usize,
    pub columns: usize,
    pub rows: usize,
    pub score: f32,
    /// Another item looked almost as alike (for example the mirrored Dextral and Sinistral
    /// Omens).
    pub unsure: bool,
}

/// Which items are on the grid. Each icon is tried wherever it fits on cells that hold
/// an item; the best matches are taken first and no cell is used twice. Items with no
/// icon are skipped. Cells left over hold items we could not name.
pub fn identify(
    picture: &Picture,
    grid: &Grid,
    full: &[[bool; COLUMNS]; ROWS],
    icons: &[Option<Icon>],
) -> Vec<Found> {
    let mut tries: Vec<Found> = Vec::new();
    // The grid's picture per place and size, made once.
    let mut samples: HashMap<(usize, usize, usize, usize), Vec<f32>> = HashMap::new();
    for (item, icon) in icons.iter().enumerate() {
        let Some(icon) = icon else { continue };
        for row in 0..=ROWS.saturating_sub(icon.rows) {
            for column in 0..=COLUMNS.saturating_sub(icon.columns) {
                let fits = (row..row + icon.rows)
                    .all(|r| (column..column + icon.columns).all(|c| full[r][c]));
                if !fits {
                    continue;
                }
                let here = samples
                    .entry((column, row, icon.columns, icon.rows))
                    .or_insert_with(|| {
                        grid_sample(picture, grid, column, row, icon.columns, icon.rows)
                    });
                let score: f32 = here.iter().zip(&icon.sample).map(|(a, b)| a * b).sum();
                if score >= MATCH_AT - UNSURE_WITHIN {
                    tries.push(Found {
                        item,
                        column,
                        row,
                        columns: icon.columns,
                        rows: icon.rows,
                        score,
                        unsure: false,
                    });
                }
            }
        }
    }
    tries.sort_by(|a, b| b.score.total_cmp(&a.score));
    let mut taken = [[false; COLUMNS]; ROWS];
    let mut found: Vec<Found> = Vec::new();
    for attempt in &tries {
        if attempt.score < MATCH_AT {
            break;
        }
        let cells = || {
            (attempt.row..attempt.row + attempt.rows).flat_map(|r| {
                (attempt.column..attempt.column + attempt.columns).map(move |c| (r, c))
            })
        };
        if cells().any(|(r, c)| taken[r][c]) {
            continue;
        }
        for (r, c) in cells() {
            taken[r][c] = true;
        }
        // Another item at the same place nearly as alike.
        let unsure = tries.iter().any(|other| {
            other.item != attempt.item
                && other.column == attempt.column
                && other.row == attempt.row
                && attempt.score - other.score < UNSURE_WITHIN
        });
        found.push(Found {
            unsure,
            ..attempt.clone()
        });
    }
    found
}

/// Items on the grid that were not named: groups of touching full cells with no match.
pub fn unnamed(full: &[[bool; COLUMNS]; ROWS], found: &[Found]) -> usize {
    let mut left = *full;
    for item in found {
        for row in &mut left[item.row..item.row + item.rows] {
            for cell in &mut row[item.column..item.column + item.columns] {
                *cell = false;
            }
        }
    }
    let mut groups = 0;
    for row in 0..ROWS {
        for column in 0..COLUMNS {
            if !left[row][column] {
                continue;
            }
            groups += 1;
            let mut stack = vec![(row, column)];
            while let Some((r, c)) = stack.pop() {
                if !left[r][c] {
                    continue;
                }
                left[r][c] = false;
                if r > 0 {
                    stack.push((r - 1, c));
                }
                if r + 1 < ROWS {
                    stack.push((r + 1, c));
                }
                if c > 0 {
                    stack.push((r, c - 1));
                }
                if c + 1 < COLUMNS {
                    stack.push((r, c + 1));
                }
            }
        }
    }
    groups
}

// ---------------------------------------------------------------------------------------
// Which items to look for, and the Ritual page's list.

/// The name a player sees: a unique's own name, else the item's.
pub fn display_name(item: &ScoutAnyItem) -> &str {
    item.name.as_deref().unwrap_or(&item.text)
}

/// An Omen (Ritual's chase rewards).
pub fn is_omen(item: &ScoutAnyItem) -> bool {
    item.text.starts_with("Omen of ")
}

/// The item that opens the King in the Mists fight.
pub fn is_audience(item: &ScoutAnyItem) -> bool {
    item.text.contains("Audience with the King")
}

pub fn is_unique(item: &ScoutAnyItem) -> bool {
    item.name.is_some()
}

/// The most uniques looked for on the grid: the most valuable ones. Cheaper uniques are
/// left unnamed, which costs nothing, since they are not worth framing.
pub const MOST_UNIQUES: usize = 120;

/// Whether the player put this item on their own watch list (by name, any case).
pub fn is_watched(item: &ScoutAnyItem, watched: &[String]) -> bool {
    let name = display_name(item);
    watched.iter().any(|w| w.trim().eq_ignore_ascii_case(name))
}

/// The items whose pictures are compared with the grid: every Omen, An Audience with the
/// King, the most valuable uniques worth at least a tenth of the highlight price
/// (`floor`, in the base currency), and every item on the player's own watch list,
/// whatever its price.
pub fn candidates<'a>(
    items: &'a [ScoutAnyItem],
    floor: f64,
    watched: &[String],
) -> Vec<&'a ScoutAnyItem> {
    let mut uniques: Vec<&ScoutAnyItem> = items
        .iter()
        .filter(|item| {
            is_unique(item) && item.current_price >= floor / 10.0 && item.current_price > 0.0
        })
        .collect();
    uniques.sort_by(|a, b| b.current_price.total_cmp(&a.current_price));
    uniques.truncate(MOST_UNIQUES);
    let mut found: Vec<&ScoutAnyItem> = items
        .iter()
        .filter(|item| is_omen(item) || is_audience(item))
        .collect();
    found.extend(uniques);
    // Watched items the lists above left out (a cheap unique, any other item).
    for item in items.iter().filter(|item| is_watched(item, watched)) {
        if !found.iter().any(|f| std::ptr::eq(*f, item)) {
            found.push(item);
        }
    }
    found.retain(|item| item.icon_url.is_some());
    found
}

/// The width of a one-cell picture: the middle width of the Omens' pictures (all one
/// cell), or else the smallest picture.
pub fn unit(widths_of_omens: &[usize], all_widths: &[usize]) -> Option<f64> {
    let mut omens = widths_of_omens.to_vec();
    omens.sort_unstable();
    if let Some(middle) = omens.get(omens.len() / 2) {
        return Some(*middle as f64);
    }
    all_widths.iter().min().map(|w| *w as f64)
}

/// The item a line of the hovered item's description names: the same name, ignoring case
/// and marks. For the Tribute price of the hovered favour.
pub fn named<'a>(lines: &[TextLine], items: &[&'a ScoutAnyItem]) -> Option<&'a ScoutAnyItem> {
    let fold = |text: &str| -> String {
        text.chars()
            .filter(|c| c.is_alphanumeric() || c.is_whitespace())
            .collect::<String>()
            .to_lowercase()
            .split_whitespace()
            .collect::<Vec<_>>()
            .join(" ")
    };
    lines.iter().find_map(|line| {
        let text = fold(&line.text);
        if text.len() < 5 {
            return None;
        }
        items
            .iter()
            .copied()
            .find(|item| fold(display_name(item)) == text)
    })
}

/// One line of the Ritual page. Mirrors `WatchItem` in src/ritual.ts.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WatchItem {
    pub name: String,
    /// "omen", "audience" or "unique".
    pub kind: &'static str,
    /// In the league's base currency.
    pub price: f64,
    #[serde(skip)]
    pub icon_url: Option<String>,
    /// The picture as a data URL, once fetched.
    pub icon: Option<String>,
    /// On the player's own watch list.
    pub watched: bool,
}

/// The most uniques the Ritual page lists.
pub const PAGE_UNIQUES: usize = 25;

/// Every Omen and An Audience with the King with a price, the most valuable uniques, and
/// the player's watched items that are neither, each list most valuable first.
pub fn watch_list(items: &[ScoutAnyItem], watched: &[String]) -> Vec<WatchItem> {
    let line = |item: &ScoutAnyItem, kind| WatchItem {
        name: display_name(item).to_string(),
        kind,
        price: item.current_price,
        icon_url: item.icon_url.clone(),
        icon: None,
        watched: is_watched(item, watched),
    };
    let priced = |item: &&ScoutAnyItem| item.current_price > 0.0;
    let mut omens: Vec<WatchItem> = items
        .iter()
        .filter(|item| is_omen(item) || is_audience(item))
        .filter(priced)
        .map(|item| {
            line(
                item,
                if is_audience(item) {
                    "audience"
                } else {
                    "omen"
                },
            )
        })
        .collect();
    omens.sort_by(|a, b| b.price.total_cmp(&a.price));
    let mut uniques: Vec<WatchItem> = items
        .iter()
        .filter(|item| is_unique(item))
        .filter(priced)
        .map(|item| line(item, "unique"))
        .collect();
    uniques.sort_by(|a, b| b.price.total_cmp(&a.price));
    uniques.truncate(PAGE_UNIQUES);
    omens.extend(uniques);
    let mut extra: Vec<WatchItem> = items
        .iter()
        .filter(|item| is_watched(item, watched))
        .filter(|item| !omens.iter().any(|o| o.name == display_name(item)))
        .map(|item| line(item, if is_unique(item) { "unique" } else { "other" }))
        .collect();
    extra.sort_by(|a, b| b.price.total_cmp(&a.price));
    omens.extend(extra);
    omens
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The owner's screenshot of the Favours window (2026-12-16), made half size: the
    /// grid as a 1080-pixel-high game shows it.
    const SHOT: &[u8] = include_bytes!("../testdata/favours-1080.png");

    fn shot() -> (usize, usize, Vec<u8>) {
        let decoded = decode(SHOT).unwrap();
        let bgra = decoded
            .rgba
            .chunks_exact(4)
            .flat_map(|p| [p[2], p[1], p[0], 255])
            .collect();
        (decoded.width, decoded.height, bgra)
    }

    fn line(text: &str, x: f32, y: f32, width: f32, height: f32) -> TextLine {
        TextLine {
            text: text.into(),
            x,
            y,
            width,
            height,
        }
    }

    /// The text Windows would read there, with boxes as on the half-size picture.
    fn lines() -> Vec<TextLine> {
        vec![
            line("FAVOURS", 322.0, 37.0, 96.0, 20.0),
            line("1.067 TRIBUTE", 326.0, 112.0, 152.0, 22.0),
            line("1", 112.0, 126.0, 4.0, 8.0),
            line("OFFER TRIBUTE TO THE KING", 0.0, 760.0, 200.0, 12.0),
        ]
    }

    const CELL_1080: f64 = 1080.0 * CELL_PER_HEIGHT;

    #[test]
    fn reads_the_tribute() {
        let lines = lines();
        assert_eq!(tribute(&lines), Some((1, 1067)));
        assert_eq!(number("12,345 Tribute"), Some(12345));
        assert_eq!(hovered_cost(&lines, 1), None);
        let mut hovered = lines.clone();
        hovered.push(line("Cost: 4,512 Tribute", 200.0, 300.0, 100.0, 12.0));
        assert_eq!(hovered_cost(&hovered, 1), Some(4512));
        assert_eq!(tribute(&[line("Favours", 0.0, 0.0, 1.0, 1.0)]), None);
    }

    fn found_grid() -> Grid {
        let (width, height, pixels) = shot();
        let picture = Picture {
            width,
            height,
            pixels: &pixels,
        };
        find_grid(&picture, &lines(), CELL_1080).expect("grid found")
    }

    #[test]
    fn finds_the_grid() {
        let grid = found_grid();
        // Measured by hand on the picture: lines at x 54 and y 159.5, 52.6 apart.
        assert!((grid.x - 54.0).abs() <= 1.5, "{grid:?}");
        assert!((grid.y - 159.5).abs() <= 1.5, "{grid:?}");
        assert!((grid.cell - 52.6).abs() <= 0.5, "{grid:?}");
    }

    #[test]
    fn finds_the_grid_from_rough_text_boxes() {
        let (width, height, pixels) = shot();
        let picture = Picture {
            width,
            height,
            pixels: &pixels,
        };
        // Text boxes 12 pixels off and no title read; the cell guess 6% off.
        let mut moved = lines();
        moved.remove(0);
        for l in &mut moved {
            l.x += 12.0;
            l.y -= 12.0;
        }
        let grid = find_grid(&picture, &moved, CELL_1080 * 1.06).expect("grid found");
        assert!((grid.x - 54.0).abs() <= 1.5, "{grid:?}");
        assert!((grid.y - 159.5).abs() <= 1.5, "{grid:?}");
    }

    #[test]
    fn no_grid_without_the_window() {
        let (width, height, pixels) = shot();
        let picture = Picture {
            width,
            height,
            pixels: &pixels,
        };
        assert_eq!(
            find_grid(
                &picture,
                &[line("Hideout", 10.0, 10.0, 50.0, 10.0)],
                CELL_1080
            ),
            None
        );
        // A black picture has no grid lines.
        let black = vec![0u8; width * height * 4];
        let picture = Picture {
            width,
            height,
            pixels: &black,
        };
        assert_eq!(find_grid(&picture, &lines(), CELL_1080), None);
    }

    #[test]
    fn sees_which_cells_hold_items() {
        let (width, height, pixels) = shot();
        let picture = Picture {
            width,
            height,
            pixels: &pixels,
        };
        let full = occupied(&picture, &found_grid());
        let mut expected = [[false; COLUMNS]; ROWS];
        // Omen at the top; gloves and body armour below; an omen, a stack and a staff.
        let cells = [
            (0, 0),
            (1, 0),
            (1, 1),
            (2, 0),
            (2, 1),
            (3, 0),
            (3, 1),
            (4, 0),
            (4, 1),
            (5, 0),
            (5, 1),
            (6, 0),
            (6, 1),
            (6, 2),
            (7, 0),
            (7, 1),
            (7, 2),
            (8, 1),
            (8, 2),
            (9, 1),
            (9, 2),
        ];
        for (r, c) in cells {
            expected[r][c] = true;
        }
        assert_eq!(full, expected);
        // All of them touch, so without names they are one group.
        assert_eq!(unnamed(&full, &[]), 1);
    }

    /// An item picture cut from the screenshot, as poe2scout would serve it (no grid lines,
    /// but the same art).
    fn cut(
        picture: &Picture,
        grid: &Grid,
        column: usize,
        row: usize,
        columns: usize,
        rows: usize,
    ) -> Decoded {
        let (x, y, _, _) = grid.cell_box(column, row);
        let (width, height) = (
            (grid.cell * columns as f64) as usize,
            (grid.cell * rows as f64) as usize,
        );
        let mut rgba = Vec::with_capacity(width * height * 4);
        for py in 0..height {
            for px in 0..width {
                let [r, g, b] = picture.rgb(x as usize + px, y as usize + py);
                rgba.extend([r as u8, g as u8, b as u8, 255]);
            }
        }
        Decoded {
            width,
            height,
            rgba,
        }
    }

    #[test]
    fn names_items_by_their_picture() {
        let (width, height, pixels) = shot();
        let picture = Picture {
            width,
            height,
            pixels: &pixels,
        };
        let grid = found_grid();
        let full = occupied(&picture, &grid);
        let unit = grid.cell;
        let omen = cut(&picture, &grid, 0, 0, 1, 1);
        let gloves = cut(&picture, &grid, 0, 1, 2, 2);
        let staff = cut(&picture, &grid, 1, 6, 2, 4);
        let other_omen = cut(&picture, &grid, 0, 6, 1, 1);
        let icons = vec![
            icon(&omen, unit),
            icon(&gloves, unit),
            icon(&staff, unit),
            icon(&other_omen, unit),
        ];
        assert_eq!(
            (
                icons[2].as_ref().unwrap().columns,
                icons[2].as_ref().unwrap().rows
            ),
            (2, 4)
        );
        let found = identify(&picture, &grid, &full, &icons);
        let at: Vec<(usize, usize, usize)> =
            found.iter().map(|f| (f.item, f.column, f.row)).collect();
        assert!(at.contains(&(0, 0, 0)), "{found:?}");
        assert!(at.contains(&(1, 0, 1)), "{found:?}");
        assert!(at.contains(&(2, 1, 6)), "{found:?}");
        assert!(at.contains(&(3, 0, 6)), "{found:?}");
        assert_eq!(found.len(), 4, "{found:?}");
        // The body armour and the stack are left unnamed.
        assert_eq!(unnamed(&full, &found), 2);
    }

    #[test]
    fn a_wrong_picture_does_not_match() {
        let (width, height, pixels) = shot();
        let picture = Picture {
            width,
            height,
            pixels: &pixels,
        };
        let grid = found_grid();
        let full = occupied(&picture, &grid);
        // A plain bright square is not any item.
        let plain = Decoded {
            width: 50,
            height: 50,
            rgba: [200u8, 180, 40, 255].repeat(2500),
        };
        let found = identify(&picture, &grid, &full, &[icon(&plain, 50.0)]);
        assert!(found.is_empty(), "{found:?}");
    }

    fn scout(text: &str, name: Option<&str>, price: f64) -> ScoutAnyItem {
        ScoutAnyItem {
            item_id: 1,
            category_api_id: if name.is_some() {
                "armour".into()
            } else {
                "ritual".into()
            },
            text: text.into(),
            name: name.map(Into::into),
            api_id: None,
            current_price: price,
            icon_url: Some("https://web.poecdn.com/x.png".into()),
        }
    }

    fn market() -> Vec<ScoutAnyItem> {
        vec![
            scout("Omen of Whittling", None, 300.0),
            scout("Omen of Dextral Annulment", None, 1200.0),
            scout("Omen of Refreshment", None, 0.5),
            scout("An Audience with the King", None, 90.0),
            scout("Exalted Orb", None, 1.0),
            scout("Mageblood Heavy Belt", Some("Mageblood"), 40000.0),
            scout("Bramblejack Rope Mail", Some("Bramblejack"), 0.2),
        ]
    }

    #[test]
    fn looks_for_omens_the_audience_and_valuable_uniques() {
        let items = market();
        // Highlight at 200 ex: uniques from 20 ex are looked for.
        let names: Vec<&str> = candidates(&items, 200.0, &[])
            .iter()
            .map(|i| display_name(i))
            .collect();
        assert_eq!(
            names,
            [
                "Omen of Whittling",
                "Omen of Dextral Annulment",
                "Omen of Refreshment",
                "An Audience with the King",
                "Mageblood"
            ]
        );
    }

    #[test]
    fn the_page_lists_omens_then_uniques_most_valuable_first() {
        let list = watch_list(&market(), &[]);
        let names: Vec<&str> = list.iter().map(|i| i.name.as_str()).collect();
        assert_eq!(
            names,
            [
                "Omen of Dextral Annulment",
                "Omen of Whittling",
                "An Audience with the King",
                "Omen of Refreshment",
                "Mageblood",
                "Bramblejack"
            ]
        );
        assert_eq!(list[2].kind, "audience");
    }

    #[test]
    fn names_the_hovered_item_from_its_description() {
        let items = market();
        let wanted = candidates(&items, 0.0, &[]);
        let lines = vec![
            line("1.067 TRIBUTE", 0.0, 0.0, 1.0, 1.0),
            line("Omen of Whittling", 0.0, 50.0, 1.0, 1.0),
        ];
        assert_eq!(
            named(&lines, &wanted).map(display_name),
            Some("Omen of Whittling")
        );
        assert_eq!(
            named(&[line("Omen of", 0.0, 0.0, 1.0, 1.0)], &wanted).map(display_name),
            None
        );
    }

    #[test]
    fn one_cell_is_an_omens_width() {
        assert_eq!(unit(&[78, 78, 80], &[156, 78]), Some(78.0));
        assert_eq!(unit(&[], &[156, 47, 94]), Some(47.0));
        assert_eq!(unit(&[], &[]), None);
    }

    #[test]
    fn watched_items_are_looked_for_whatever_their_price() {
        let mut items = market();
        items.push(scout("Rusted Spike Wand", Some("Cheap Wand"), 0.1));
        let watched = vec!["bramblejack".to_string(), "Cheap Wand".to_string()];
        let names: Vec<&str> = candidates(&items, 200.0, &watched)
            .iter()
            .map(|i| display_name(i))
            .collect();
        assert!(names.contains(&"Bramblejack"));
        assert!(names.contains(&"Cheap Wand"));
        let list = watch_list(&items, &watched);
        let wand = list.iter().find(|i| i.name == "Cheap Wand").unwrap();
        assert!(wand.watched);
        assert_eq!(list.iter().filter(|i| i.watched).count(), 2);
    }
}
