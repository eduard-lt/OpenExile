//! The item trade search hotkey: one key press copies the hovered item once (the only
//! thing sent to the game), makes a search from it and opens the trade site in the
//! browser. With the API on, the search is sent to the trade site once; otherwise, or
//! when that fails, the search goes inside the link.

use std::sync::atomic::Ordering;
use std::thread;

use tauri::{AppHandle, Manager};

use crate::{game, item_copy, links, overlay, trade, trade_api, App};

fn run(handle: &AppHandle) -> String {
    let (item, restored) = match item_copy::copy() {
        Ok(copied) => copied,
        Err(reason) => return reason.to_string(),
    };
    let clipboard = if restored {
        ""
    } else {
        " The previous clipboard could NOT be fully restored."
    };
    let search = match trade::parse(&item, trade::index()) {
        Ok(search) => search,
        Err(reason) => return format!("No trade search: {reason}{clipboard}"),
    };
    let mut trade = handle.state::<App>().settings.lock().unwrap().trade.clone();
    trade.league = if trade.use_api {
        trade_api::league_for(&trade.league)
    } else if trade.league.trim().is_empty() {
        // Link mode sends nothing, so it cannot ask which league is current.
        "Standard".into()
    } else {
        trade.league.trim().to_string()
    };
    let query = trade::query(&search);
    let skipped = match search.skipped {
        0 => String::new(),
        1 => " 1 modifier has no trade stat and was left out.".into(),
        n => format!(" {n} modifiers have no trade stat and were left out."),
    };

    let (url, what) = if trade.use_api {
        match trade_api::search(&trade.league, &query) {
            Ok((id, total)) => (
                trade::result_page(&trade.league, &id),
                format!("Trade search opened: {total} found in {}.", trade.league),
            ),
            // One request per press: no retry. The link still gets the player there.
            Err(reason) => (
                trade::link(&trade.league, &query),
                format!("Opened as a link instead: {reason}."),
            ),
        }
    } else {
        (
            trade::link(&trade.league, &query),
            format!("Trade search opened as a link in {}.", trade.league),
        )
    };
    match links::open_in_browser(&url) {
        Ok(()) => format!("{what}{skipped}{clipboard}"),
        Err(reason) => format!("{reason}{clipboard}"),
    }
}

pub fn on_hotkey(handle: AppHandle) {
    // Outside the game, do nothing at all.
    // Shares the item copy's guard, so F7 and this key never copy at the same time.
    if !game::is_foreground() || handle.state::<App>().copying.swap(true, Ordering::SeqCst) {
        return;
    }
    // Copying and the request must not block the main thread.
    thread::spawn(move || {
        let message = run(&handle);
        handle.state::<App>().copying.store(false, Ordering::SeqCst);
        let main = handle.clone();
        if let Err(error) = handle.run_on_main_thread(move || overlay::show(&main, message, None)) {
            eprintln!("could not update the overlay: {error}");
        }
    });
}

/// The trade site's leagues, for the Settings page. Only on the player's click.
#[tauri::command]
pub async fn trade_leagues() -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(trade_api::leagues)
        .await
        .map_err(|error| error.to_string())?
}
