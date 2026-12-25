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
    use crate::temple_read::drawn;

    /// Text boxes come in game pixels, and the picture can be smaller than the game.
    #[test]
    fn card_names_are_found_on_a_smaller_picture() {
        let console = drawn::temple();
        let shot = Shot {
            width: console.width as u32,
            height: console.height as u32,
            pixels: console.pixels,
            scale: 0.5,
        };
        // Over the third card, which shows another room's icon.
        let line = |text: &str, x: f32, y: f32| TextLine {
            text: text.into(),
            x,
            y,
            width: 200.0,
            height: 32.0,
        };
        let lines = [line("SURGEON'S WARD", 40.0, 924.0), line("MEDALLIONS (4/6)", 3500.0, 948.0)];
        let reading = scan(shot, &lines).reading;
        assert_eq!(reading.cards[2].as_deref(), Some("surgeon"));
        assert_eq!(reading.medal_count, Some(4));
        assert_eq!(reading.board.map(|board| board.tiles.len()), Some(16));
    }
}
