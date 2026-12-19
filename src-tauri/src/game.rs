//! Finding the game window and sending the copy keys, arrow keys and clicks. Nothing here reads game memory
//! or game files; it only asks Windows about windows and sends a key press. `exe_path`
//! asks Windows where the game was started from, so the trading helper can find its log.

use std::mem::size_of;
use std::path::PathBuf;
use std::thread::sleep;
use std::time::{Duration, Instant};

use windows::core::{w, PWSTR};
use windows::Win32::Foundation::{CloseHandle, HWND, POINT, RECT};
use windows::Win32::Graphics::Gdi::ClientToScreen;
use windows::Win32::System::Threading::{
    OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION,
};
use windows::Win32::UI::Input::KeyboardAndMouse::{
    GetAsyncKeyState, MapVirtualKeyW, SendInput, INPUT, INPUT_0, INPUT_KEYBOARD, INPUT_MOUSE,
    KEYBDINPUT, KEYBD_EVENT_FLAGS, KEYEVENTF_EXTENDEDKEY, KEYEVENTF_KEYUP, MAPVK_VK_TO_VSC,
    MOUSEEVENTF_LEFTDOWN, MOUSEEVENTF_LEFTUP, MOUSEINPUT, MOUSE_EVENT_FLAGS, VIRTUAL_KEY, VK_C,
    VK_CONTROL, VK_LEFT, VK_LWIN, VK_MENU, VK_RIGHT, VK_RWIN, VK_SHIFT,
};
use windows::Win32::UI::WindowsAndMessaging::{
    FindWindowW, GetClientRect, GetCursorPos, GetForegroundWindow, GetWindowThreadProcessId,
    IsIconic, SetForegroundWindow,
};

use crate::settings::HeldKey;

/// The game's drawing area in physical screen pixels.
#[derive(Clone, Copy, Debug)]
pub struct Area {
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
}

/// PoE1 and PoE2 share a window class, so match on the PoE2 title.
fn window() -> Option<HWND> {
    unsafe { FindWindowW(None, w!("Path of Exile 2")) }.ok()
}

/// Where the running game's program file is, such as
/// `D:\Steam\steamapps\common\Path of Exile 2\PathOfExileSteam.exe`. Asks only for
/// the limited information right, which reads the file name and nothing else.
pub fn exe_path() -> Option<PathBuf> {
    let game = window()?;
    let mut id = 0u32;
    unsafe { GetWindowThreadProcessId(game, Some(&mut id)) };
    if id == 0 {
        return None;
    }
    let process = unsafe { OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, id) }.ok()?;
    let mut buffer = vec![0u16; 1024];
    let mut length = buffer.len() as u32;
    let found = unsafe {
        QueryFullProcessImageNameW(
            process,
            PROCESS_NAME_WIN32,
            PWSTR(buffer.as_mut_ptr()),
            &mut length,
        )
    };
    unsafe {
        let _ = CloseHandle(process);
    }
    found.ok()?;
    Some(PathBuf::from(String::from_utf16_lossy(
        &buffer[..length as usize],
    )))
}

/// Where the mouse pointer is, in physical screen pixels. Asks Windows only; nothing is
/// read from the screen. Used to close the price check when the mouse moves away.
pub fn cursor() -> Option<(i32, i32)> {
    let mut point = POINT::default();
    unsafe { GetCursorPos(&mut point) }.ok()?;
    Some((point.x, point.y))
}

pub fn is_foreground() -> bool {
    window().is_some_and(is_active)
}

/// Whether this window is the one the user is working in.
pub fn is_active(window: HWND) -> bool {
    window == unsafe { GetForegroundWindow() }
}

/// Makes the game the active window again, for example after the preset list closes.
/// Windows allows this only while one of our windows is active. Sends no keys.
pub fn focus() -> bool {
    window().is_some_and(|game| unsafe { SetForegroundWindow(game) }.as_bool())
}

/// Makes one of our windows the active one. Unlike Tauri's own `set_focus`, this never
/// falls back to pressing Alt, which would reach the game as a key press.
pub fn activate(window: HWND) -> bool {
    unsafe { SetForegroundWindow(window) }.as_bool()
}

pub fn area() -> Option<Area> {
    let game = window()?;
    unsafe {
        if IsIconic(game).as_bool() {
            return None;
        }
        let mut rect = RECT::default();
        GetClientRect(game, &mut rect).ok()?;
        let mut origin = POINT::default();
        if !ClientToScreen(game, &mut origin).as_bool() {
            return None;
        }
        Some(Area {
            x: origin.x,
            y: origin.y,
            width: u32::try_from(rect.right).ok().filter(|w| *w > 0)?,
            height: u32::try_from(rect.bottom).ok().filter(|h| *h > 0)?,
        })
    }
}

fn key(vk: VIRTUAL_KEY, flags: KEYBD_EVENT_FLAGS) -> INPUT {
    INPUT {
        r#type: INPUT_KEYBOARD,
        Anonymous: INPUT_0 {
            ki: KEYBDINPUT {
                wVk: vk,
                wScan: unsafe { MapVirtualKeyW(vk.0.into(), MAPVK_VK_TO_VSC) } as u16,
                dwFlags: flags,
                time: 0,
                dwExtraInfo: 0,
            },
        },
    }
}

/// Waits until the user is not holding a modifier key. False if they still are.
pub fn wait_for_modifiers_released(timeout: Duration) -> bool {
    let start = Instant::now();
    loop {
        // Let the hotkey press itself finish before looking.
        sleep(Duration::from_millis(50));
        let held = [VK_CONTROL, VK_SHIFT, VK_MENU, VK_LWIN, VK_RWIN]
            .iter()
            .any(|key| unsafe { GetAsyncKeyState(key.0.into()) } < 0);
        if !held {
            return true;
        }
        if start.elapsed() > timeout {
            return false;
        }
    }
}

/// Sends one Ctrl+C, the game's own "copy hovered item" command.
pub fn send_copy() -> bool {
    let down = KEYBD_EVENT_FLAGS(0);
    let inputs = [
        key(VK_CONTROL, down),
        key(VK_C, down),
        key(VK_C, KEYEVENTF_KEYUP),
        key(VK_CONTROL, KEYEVENTF_KEYUP),
    ];
    let sent = unsafe { SendInput(&inputs, size_of::<INPUT>() as i32) };
    sent as usize == inputs.len()
}

fn send(inputs: &[INPUT]) -> bool {
    let sent = unsafe { SendInput(inputs, size_of::<INPUT>() as i32) };
    sent as usize == inputs.len()
}

/// Sends one Left (previous) or Right (next) arrow key press, which switches one stash
/// tab. The held key is let go around the arrow and pressed again right after, so the
/// game sees a plain arrow and not, say, Ctrl+Right. All four inputs go in one batch, so
/// no other input can land in between.
pub fn send_tab_switch(previous: bool, held: HeldKey) -> bool {
    let arrow = if previous { VK_LEFT } else { VK_RIGHT };
    let held = match held {
        HeldKey::Ctrl => VK_CONTROL,
        HeldKey::Shift => VK_SHIFT,
        HeldKey::Alt => VK_MENU,
    };
    send(&[
        key(held, KEYEVENTF_KEYUP),
        // Arrow keys are "extended" keys; without the flag Windows may read the
        // number pad's arrows.
        key(arrow, KEYEVENTF_EXTENDEDKEY),
        key(arrow, KEYEVENTF_EXTENDEDKEY | KEYEVENTF_KEYUP),
        key(held, KEYBD_EVENT_FLAGS(0)),
    ])
}

fn mouse(flags: MOUSE_EVENT_FLAGS) -> INPUT {
    INPUT {
        r#type: INPUT_MOUSE,
        Anonymous: INPUT_0 {
            mi: MOUSEINPUT {
                dx: 0,
                dy: 0,
                mouseData: 0,
                dwFlags: flags,
                time: 0,
                dwExtraInfo: 0,
            },
        },
    }
}

/// Sends one left click where the mouse is. It does not move the mouse, and the keys the
/// player holds (such as Ctrl) stay held, so the game reads it as, say, Ctrl+click.
pub fn send_click() -> bool {
    send(&[mouse(MOUSEEVENTF_LEFTDOWN), mouse(MOUSEEVENTF_LEFTUP)])
}
