//! Reading the game's screen: one picture of the game's window, taken only when the
//! player presses a key (docs/RULES.md), and the text on it read by Windows' own text
//! recognition (Windows.Media.Ocr, part of Windows 10 and 11). The picture stays in memory
//! for that one reading and is never saved or sent anywhere.
//!
//! Used by the Runeshape reward prices (runeshape.rs); the Ritual Favours highlight
//! (roadmap 4f) is meant to reuse `capture` and `read_text`.

use std::mem::size_of;

use windows::core::HSTRING;
use windows::Globalization::Language;
use windows::Graphics::Imaging::{BitmapPixelFormat, SoftwareBitmap};
use windows::Media::Ocr::OcrEngine;
use windows::Storage::Streams::DataWriter;
use windows::Win32::Graphics::Gdi::{
    BitBlt, CreateCompatibleBitmap, CreateCompatibleDC, DeleteDC, DeleteObject, GetDC,
    GetDIBits, ReleaseDC, SelectObject, SetBrushOrgEx, SetStretchBltMode, StretchBlt,
    BITMAPINFO, BITMAPINFOHEADER, BI_RGB, DIB_RGB_COLORS, HALFTONE, SRCCOPY,
};

use crate::game::Area;
use crate::rewards::TextLine;

/// A picture in memory: 4 bytes a pixel (blue, green, red, alpha), top row first.
pub struct Shot {
    pub width: u32,
    pub height: u32,
    pub pixels: Vec<u8>,
    /// Screenshot pixels per game pixel (below 1 when the picture was made smaller).
    pub scale: f64,
}

impl Shot {
    /// A game in exclusive full screen gives Windows a black picture.
    pub fn is_black(&self) -> bool {
        self.pixels
            .chunks_exact(4)
            .step_by(97)
            .all(|pixel| pixel[0] < 8 && pixel[1] < 8 && pixel[2] < 8)
    }

    /// Text lines, whose boxes are in game pixels, with their boxes in this picture's.
    pub fn on_picture(&self, lines: &[TextLine]) -> Vec<TextLine> {
        let scaled = |value: f32| (f64::from(value) * self.scale) as f32;
        lines
            .iter()
            .map(|line| TextLine {
                text: line.text.clone(),
                x: scaled(line.x),
                y: scaled(line.y),
                width: scaled(line.width),
                height: scaled(line.height),
            })
            .collect()
    }
}

/// One reading of the game: where it is, its picture and the text on it.
pub struct Reading {
    pub area: Area,
    pub shot: Shot,
    pub lines: Vec<TextLine>,
}

/// Takes one picture of the game and reads its text. Hide our own windows first. The
/// error is a plain message for the overlay.
pub fn read_game() -> Result<Reading, String> {
    let area = crate::game::area()
        .ok_or_else(|| "Path of Exile 2 is minimised; nothing was read.".to_string())?;
    // The picture is of the screen, so another program over the game would be on it. The
    // player can switch away in the second between the key press and this.
    if !crate::game::is_foreground() {
        return Err("Path of Exile 2 is not the active window; nothing was read.".into());
    }
    let shot = capture(&area)?;
    if shot.is_black() {
        return Err("The picture of the game came out black. Set the game to Windowed or \
                    Windowed Fullscreen in its graphics options, then press again."
            .into());
    }
    let lines = read_text(&shot)?;
    Ok(Reading { area, shot, lines })
}

/// The largest side Windows' text recognition takes; larger pictures are made smaller.
fn largest_side() -> u32 {
    OcrEngine::MaxImageDimension().unwrap_or(2600).max(1000)
}

/// One picture of the game's drawing area, as on screen. Takes what is on screen, so
/// hide our own windows over the game first.
pub fn capture(area: &Area) -> Result<Shot, String> {
    let limit = f64::from(largest_side());
    let scale = (limit / f64::from(area.width.max(area.height))).min(1.0);
    let width = ((f64::from(area.width) * scale).round() as i32).max(1);
    let height = ((f64::from(area.height) * scale).round() as i32).max(1);
    let source_width = area.width as i32;
    let source_height = area.height as i32;
    unsafe {
        let screen = GetDC(None);
        if screen.is_invalid() {
            return Err("Windows did not give access to the screen.".into());
        }
        let memory = CreateCompatibleDC(Some(screen));
        let bitmap = CreateCompatibleBitmap(screen, width, height);
        let old = SelectObject(memory, bitmap.into());
        let copied = if scale < 1.0 {
            SetStretchBltMode(memory, HALFTONE);
            let _ = SetBrushOrgEx(memory, 0, 0, None);
            StretchBlt(
                memory,
                0,
                0,
                width,
                height,
                Some(screen),
                area.x,
                area.y,
                source_width,
                source_height,
                SRCCOPY,
            )
            .as_bool()
        } else {
            BitBlt(
                memory,
                0,
                0,
                width,
                height,
                Some(screen),
                area.x,
                area.y,
                SRCCOPY,
            )
            .is_ok()
        };
        SelectObject(memory, old);
        let mut info = BITMAPINFO {
            bmiHeader: BITMAPINFOHEADER {
                biSize: size_of::<BITMAPINFOHEADER>() as u32,
                biWidth: width,
                // Negative: top row first.
                biHeight: -height,
                biPlanes: 1,
                biBitCount: 32,
                biCompression: BI_RGB.0,
                ..Default::default()
            },
            ..Default::default()
        };
        let mut pixels = vec![0u8; width as usize * height as usize * 4];
        let rows = if copied {
            GetDIBits(
                memory,
                bitmap,
                0,
                height as u32,
                Some(pixels.as_mut_ptr().cast()),
                &mut info,
                DIB_RGB_COLORS,
            )
        } else {
            0
        };
        let _ = DeleteObject(bitmap.into());
        let _ = DeleteDC(memory);
        ReleaseDC(None, screen);
        if rows != height {
            return Err("Could not take a picture of the game.".into());
        }
        // The screen copy leaves alpha at 0; text recognition wants solid pixels.
        for pixel in pixels.chunks_exact_mut(4) {
            pixel[3] = 255;
        }
        Ok(Shot {
            width: width as u32,
            height: height as u32,
            pixels,
            scale,
        })
    }
}

/// English text recognition if Windows has it (the game's text is English), else the
/// player's own Windows languages.
fn engine() -> Result<OcrEngine, String> {
    let english = Language::CreateLanguage(&HSTRING::from("en-US")).ok();
    if let Some(english) = english {
        if OcrEngine::IsLanguageSupported(&english).unwrap_or(false) {
            if let Ok(engine) = OcrEngine::TryCreateFromLanguage(&english) {
                return Ok(engine);
            }
        }
    }
    OcrEngine::TryCreateFromUserProfileLanguages().map_err(|_| {
        "Windows has no text recognition for your languages. Add English (United States) \
         in Windows Settings, Time & language, Language & region."
            .to_string()
    })
}

/// Every line of text on the picture, with its box in game pixels.
pub fn read_text(shot: &Shot) -> Result<Vec<TextLine>, String> {
    let failed = |error: windows::core::Error| format!("Text recognition failed: {error}");
    let engine = engine()?;
    let writer = DataWriter::new().map_err(failed)?;
    writer.WriteBytes(&shot.pixels).map_err(failed)?;
    let buffer = writer.DetachBuffer().map_err(failed)?;
    let bitmap = SoftwareBitmap::CreateCopyFromBuffer(
        &buffer,
        BitmapPixelFormat::Bgra8,
        shot.width as i32,
        shot.height as i32,
    )
    .map_err(failed)?;
    let result = engine
        .RecognizeAsync(&bitmap)
        .and_then(|operation| operation.get())
        .map_err(failed)?;
    let lines = result.Lines().map_err(failed)?;
    let back = |value: f32| (f64::from(value) / shot.scale) as f32;
    let mut found = Vec::new();
    for index in 0..lines.Size().map_err(failed)? {
        let line = lines.GetAt(index).map_err(failed)?;
        let text = line.Text().map_err(failed)?.to_string_lossy();
        // The line's box: around all of its words.
        let (mut left, mut top, mut right, mut bottom) = (f32::MAX, f32::MAX, 0f32, 0f32);
        if let Ok(words) = line.Words() {
            for at in 0..words.Size().unwrap_or(0) {
                if let Ok(rect) = words.GetAt(at).and_then(|word| word.BoundingRect()) {
                    left = left.min(rect.X);
                    top = top.min(rect.Y);
                    right = right.max(rect.X + rect.Width);
                    bottom = bottom.max(rect.Y + rect.Height);
                }
            }
        }
        if left > right {
            (left, top, right, bottom) = (0.0, 0.0, 0.0, 0.0);
        }
        found.push(TextLine {
            text,
            x: back(left),
            y: back(top),
            width: back(right - left),
            height: back(bottom - top),
        });
    }
    Ok(found)
}
