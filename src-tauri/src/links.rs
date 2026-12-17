//! Favorites: saved links the player opens in their default browser.
//!
//! Only http and https links are opened, and only links saved as favorites, so a page
//! cannot ask the app to start a program or open a file. The browser does the rest; the
//! app does not fetch anything from these links.

use tauri::{AppHandle, Manager};
use windows::core::{w, HSTRING};
use windows::Win32::UI::Shell::ShellExecuteW;
use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

use crate::{preset_list, App};

/// Longest link accepted. Browsers handle more, but no favorite needs it.
const MAX_LENGTH: usize = 2048;

/// Checks a link before it is saved or opened. Gives the link without surrounding spaces,
/// or the reason it cannot be used. Mirrors `checkUrl` in src/quick/favorites.ts.
pub fn check_url(url: &str) -> Result<String, String> {
    let url = url.trim();
    if url.is_empty() {
        return Err("Enter a link.".into());
    }
    let lower = url.to_ascii_lowercase();
    let rest = if let Some(rest) = lower.strip_prefix("https://") {
        rest
    } else if let Some(rest) = lower.strip_prefix("http://") {
        rest
    } else {
        return Err("Only links that start with https:// or http:// can be saved.".into());
    };
    if url.len() > MAX_LENGTH {
        return Err(format!("Links can be at most {MAX_LENGTH} characters."));
    }
    if url
        .chars()
        .any(|c| c.is_whitespace() || c.is_control() || c == '"' || c == '\\')
    {
        return Err("Links cannot contain spaces, quotes or backslashes.".into());
    }
    let host = rest.split(['/', '?', '#']).next().unwrap_or("");
    // A user name in front of the host ("a@b") can hide where a link really goes.
    if host.is_empty() || host.contains('@') {
        return Err("The link needs a site name after https://.".into());
    }
    Ok(url.to_string())
}

/// Opens a saved favorite in the default browser. The link must be one of the saved
/// favorites and pass `check_url` again. From the in-game list, the list closes after.
#[tauri::command]
pub fn open_favorite(handle: AppHandle, url: String) -> Result<(), String> {
    let saved = handle
        .state::<App>()
        .settings
        .lock()
        .unwrap()
        .favorites
        .iter()
        .any(|favorite| favorite.url == url);
    if !saved {
        return Err("That link is not in your favorites any more.".into());
    }
    let url = check_url(&url)?;
    // Opened while our window still has the focus, so Windows lets the browser come
    // to the front.
    open_in_browser(&url)?;
    // The browser takes the focus, so the game does not get it back.
    preset_list::close(&handle, false);
    Ok(())
}

/// Guide videos the Temple planner links to. Fixed here, so the page can only ask for
/// one of these by name, never for a link of its own.
const GUIDES: &[(&str, &str)] = &[
    ("temple-mechanics", "https://www.youtube.com/watch?v=P2GEhEHDhuk"),
    ("temple-rush", "https://www.youtube.com/watch?v=fX3mdULsIEA"),
];

/// Opens one of the fixed guide videos in the default browser.
#[tauri::command]
pub fn open_guide(id: String) -> Result<(), String> {
    let (_, url) = GUIDES
        .iter()
        .find(|(name, _)| *name == id)
        .ok_or_else(|| "Unknown guide.".to_string())?;
    open_in_browser(url)
}

/// Opens a web link in the default browser. Only http and https links without spaces
/// or quotes pass. Longer than favorites may be, since a trade search can sit inside the link.
pub fn open_in_browser(url: &str) -> Result<(), String> {
    let web = url.starts_with("https://") || url.starts_with("http://");
    if !web
        || url.len() > 8192
        || url
            .chars()
            .any(|c| c.is_whitespace() || c.is_control() || c == '"' || c == '\\')
    {
        return Err("That link cannot be opened.".into());
    }
    let result = unsafe {
        ShellExecuteW(
            None,
            w!("open"),
            &HSTRING::from(url),
            None,
            None,
            SW_SHOWNORMAL,
        )
    };
    // Values above 32 mean success.
    if result.0 as usize <= 32 {
        return Err("Windows could not open the link in your browser.".into());
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_web_links() {
        for url in [
            "https://poe.ninja/poe2/builds",
            "http://example.com",
            "HTTPS://www.pathofexile.com/trade2/search/poe2/Standard/abc123",
            "https://poe2wiki.net/wiki/Waystone?x=1#Tiers",
        ] {
            assert_eq!(check_url(url), Ok(url.to_string()), "{url}");
        }
    }

    #[test]
    fn trims_surrounding_spaces() {
        assert_eq!(
            check_url("  https://poe.ninja  "),
            Ok("https://poe.ninja".into())
        );
    }

    #[test]
    fn refuses_other_kinds_of_links() {
        for url in [
            "",
            "   ",
            "poe.ninja",
            "file:///C:/Windows/System32/calc.exe",
            "C:\\Windows\\notepad.exe",
            "javascript:alert(1)",
            "ftp://example.com",
            "mailto:someone@example.com",
            "https://",
            "https:///path",
            "https://user@evil.example",
            "https://exa mple.com",
            "https://example.com/\"quoted\"",
            "https:\\\\example.com",
            "https://example.com\\@evil.example",
            "https://example.com/\nsecond",
        ] {
            assert!(check_url(url).is_err(), "{url:?} should be refused");
        }
    }

    #[test]
    fn refuses_very_long_links() {
        let long = format!("https://example.com/{}", "a".repeat(MAX_LENGTH));
        assert!(check_url(&long).is_err());
    }
}
