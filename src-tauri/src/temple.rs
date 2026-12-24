//! The check key with the Temple Console open (owner, 2026-12-24): the one picture that key
//! takes is read into the board, the Room Cards and the Medallions (temple_read.rs), the
//! Temple planner in the main window fills itself with them, and the overlay shows what was
//! read with the next move. Nothing is sent to the game and nothing watches the screen: the
//! next reading is the next key press (docs/RULES.md).

use std::time::{SystemTime, UNIX_EPOCH};

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, State};

use crate::rewards::TextLine;
use crate::ritual::Picture;
use crate::screen::Shot;
use crate::temple_read::{self, Reading};
use crate::{overlay, App};

/// One reading and when it was taken. Mirrors `TempleReading` in src/temple/import.ts.
#[derive(Clone, Debug, Serialize)]
pub struct Taken {
    /// Unix milliseconds.
    at: u64,
    #[serde(flatten)]
    reading: Reading,
}

/// Reads the console from the picture and its text (in game pixels).
pub fn scan(shot: Shot, lines: &[TextLine]) -> Taken {
    let lines = shot.on_picture(lines);
    let picture = Picture {
        width: shot.width as usize,
        height: shot.height as usize,
        pixels: &shot.pixels,
    };
    let at = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_millis() as u64;
    Taken { at, reading: temple_read::read(&picture, &lines) }
}

/// Hands a reading to the planner and shows it in the overlay. Call on the main thread.
pub fn show(handle: &AppHandle, taken: Taken) {
    let reading = &taken.reading;
    if reading.board.is_none() && reading.cards.is_empty() && reading.medals.is_empty() {
        let reason = "Could not read the Temple Console. Move the mouse and other windows off \
                      the board, then press again.";
        overlay::show(handle, reason.into(), None);
        return;
    }
    // Kept for a planner page that is opened later.
    *handle.state::<App>().temple.lock().unwrap() = Some(taken.clone());
    if let Err(error) = handle.emit_to("main", "temple://read", &taken) {
        eprintln!("could not send the temple to the planner: {error}");
    }
    overlay::show_temple(handle, "Temple read. The planner is filled in.".into(), taken);
}

/// The last reading since the app started, for the planner when it opens.
#[tauri::command]
pub fn temple_reading(app: State<'_, App>) -> Option<Taken> {
    app.temple.lock().unwrap().clone()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::recognise::{self, Screen};
    use crate::{ritual, screen};

    /// The whole way with Windows' own text recognition, on the owner's console.
    #[test]
    fn windows_reads_the_owners_console() {
        let picture = ritual::decode(include_bytes!("../testdata/temple-1080.png")).unwrap();
        let mut pixels = picture.rgba;
        pixels.chunks_exact_mut(4).for_each(|p| p.swap(0, 2));
        let shot =
            Shot { width: picture.width as u32, height: picture.height as u32, pixels, scale: 1.0 };
        let lines = match screen::read_text(&shot) {
            Ok(lines) => lines,
            Err(reason) if reason.contains("no text recognition") => {
                eprintln!("skipped: {reason}");
                return;
            }
            Err(reason) => panic!("{reason}"),
        };
        let texts: Vec<&str> = lines.iter().map(|line| line.text.as_str()).collect();
        assert_eq!(recognise::screen(&lines), Screen::Temple, "{texts:?}");
        let reading = scan(shot, &lines).reading;
        let cards: Vec<_> = reading.cards.iter().map(|card| card.as_deref()).collect();
        assert_eq!(
            cards,
            ["path-nes", "garrison", "synthflesh", "path-ne", "sacrificial", "smithy"].map(Some),
            "{texts:?}"
        );
        assert_eq!(reading.medals.len(), 5, "{texts:?}");
        assert_eq!(reading.board.map(|board| board.tiles.len()), Some(13));
    }
}
