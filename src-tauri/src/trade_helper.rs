//! The trading helper's whisper pop-up (owner's decision, 2026-12-16; see docs/RULES.md).
//! While the setting is on, it reads the lines the game adds to its Client.txt, and when
//! someone whispers to buy, it shows the market price in the overlay. It reads new lines
//! only, uses buy whispers only, and never acts in the game or answers anyone.

use std::path::PathBuf;
use std::sync::Mutex;
use std::thread::{self, sleep};
use std::time::Duration;

use serde::Serialize;
use tauri::{AppHandle, Manager};

use crate::log_tail::Tail;
use crate::overlay::{self, TradeHelp};
use crate::{economy_api, game, whisper, App};

/// How often the log is checked for new lines.
const POLL: Duration = Duration::from_millis(500);

/// At most this many cards from one check, so a burst of whispers cannot flood the
/// market source; the newest wins on screen anyway.
const CARDS_PER_CHECK: usize = 3;

/// What the Settings page shows about the helper. Mirrors `HelperStatus` in
/// src/pages/TradePage.vue.
#[derive(Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Status {
    /// The log being read, once found.
    pub path: Option<String>,
    /// Why it is not reading, in plain words.
    pub note: Option<String>,
}

static STATUS: Mutex<Option<Status>> = Mutex::new(None);

fn set_status(path: Option<&PathBuf>, note: Option<&str>) {
    *STATUS.lock().unwrap() = Some(Status {
        path: path.map(|path| path.display().to_string()),
        note: note.map(str::to_string),
    });
}

#[tauri::command]
pub fn trade_helper_status() -> Status {
    STATUS.lock().unwrap().clone().unwrap_or_default()
}

/// The game keeps its log in `logs\Client.txt` next to its program file.
fn log_next_to_game() -> Option<PathBuf> {
    let exe = game::exe_path()?;
    Some(exe.parent()?.join("logs").join("Client.txt"))
}

/// Starts the thread that follows the log. It sleeps while the setting is off.
pub fn follow(handle: AppHandle) {
    thread::spawn(move || {
        let mut tail = Tail::default();
        // Found while the game ran; kept so the log is still read after it closes.
        let mut found: Option<PathBuf> = None;
        loop {
            sleep(POLL);
            let trade = handle.state::<App>().settings.lock().unwrap().trade.clone();
            if !trade.whisper_helper {
                tail.reset();
                set_status(None, Some("Off in the settings."));
                continue;
            }
            let path = if trade.log_path.trim().is_empty() {
                if found.is_none() {
                    found = log_next_to_game();
                }
                found.clone()
            } else {
                Some(PathBuf::from(trade.log_path.trim()))
            };
            let Some(path) = path else {
                set_status(
                    None,
                    Some("Waiting for the game to start, to find its log."),
                );
                continue;
            };
            let lines = match tail.read(&path) {
                Ok(lines) => lines,
                Err(error) => {
                    tail.reset();
                    set_status(Some(&path), Some(&format!("Cannot read the log: {error}")));
                    continue;
                }
            };
            set_status(Some(&path), None);
            let whispers: Vec<_> = lines
                .iter()
                .filter_map(|line| whisper::parse(line))
                .collect();
            let skip = whispers.len().saturating_sub(CARDS_PER_CHECK);
            for whisper in whispers.into_iter().skip(skip) {
                show(&handle, whisper);
            }
        }
    });
}

/// Looks up the market price and shows the card. The lookup runs on this thread; only
/// the overlay change runs on the main thread.
fn show(handle: &AppHandle, whisper: whisper::Whisper) {
    let asking = whisper.amount.zip(whisper.currency.as_deref());
    let help = economy_api::help(handle, &whisper.item, asking, whisper.count);
    let message = format!(
        "Trade whisper: {} wants to buy {}.",
        whisper.buyer, whisper.item
    );
    let main = handle.clone();
    let helper = TradeHelp { whisper, help };
    let shown = move || overlay::show_helper(&main, message, helper);
    if let Err(error) = handle.run_on_main_thread(shown) {
        eprintln!("could not update the overlay: {error}");
    }
}
