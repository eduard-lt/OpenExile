//! Stash tab scroll and scroll click (see "Scroll features and RULES.md" in
//! docs/PLAN.md).
//!
//! While a feature is on and the game is the active window, a low-level mouse hook
//! watches the wheel. A wheel notch from the player's own mouse, over the game, with the
//! feature's key held, gives exactly one game action: one arrow key press or one click.
//! Nothing is timed, repeated or queued: a notch that comes too soon after the last one
//! is dropped. Outside those moments the hook is not installed at all.

use std::cell::RefCell;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{mpsc, Mutex};
use std::thread;
use std::time::{Duration, Instant};

use windows::Win32::Foundation::{LPARAM, LRESULT, POINT, WPARAM};
use windows::Win32::System::Threading::GetCurrentThreadId;
use windows::Win32::UI::Input::KeyboardAndMouse::{
    GetAsyncKeyState, VIRTUAL_KEY, VK_CONTROL, VK_MENU, VK_SHIFT,
};
use windows::Win32::UI::WindowsAndMessaging::{
    CallNextHookEx, GetMessageW, PeekMessageW, PostThreadMessageW, SetWindowsHookExW,
    UnhookWindowsHookEx, HC_ACTION, LLMHF_INJECTED, MSG, MSLLHOOKSTRUCT, PM_NOREMOVE, WH_MOUSE_LL,
    WM_MOUSEWHEEL, WM_QUIT,
};

use crate::game;
use crate::settings::{HeldKey, Scroll};

/// What Windows counts as one full wheel notch.
const NOTCH: i32 = 120;

/// A notch closer than this to the one before is dropped (owner, 2026-12-15), so one
/// flick of a free-spinning wheel cannot become many actions.
pub const MIN_GAP: Duration = Duration::from_millis(30);

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Feature {
    StashTabs,
    Click,
}

/// Which way a full notch turned. Up means away from the player.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Turn {
    Up,
    Down,
}

/// Refuses settings where one held key would mean two things.
pub fn check(scroll: &Scroll) -> Result<(), String> {
    if scroll.stash_tabs && scroll.scroll_click && scroll.stash_tabs_key == scroll.scroll_click_key
    {
        return Err("Stash tab scroll and scroll click need different keys.".into());
    }
    Ok(())
}

/// Which feature a wheel notch belongs to, given which keys are held. Scroll click wins
/// when both keys are held, so a click is never turned into a tab switch by accident.
pub fn choose(scroll: &Scroll, held: impl Fn(HeldKey) -> bool) -> Option<Feature> {
    if scroll.scroll_click && held(scroll.scroll_click_key) {
        Some(Feature::Click)
    } else if scroll.stash_tabs && held(scroll.stash_tabs_key) {
        Some(Feature::StashTabs)
    } else {
        None
    }
}

/// Turns wheel events into whole notches, at most one per event.
#[derive(Debug, Default)]
pub struct Notches {
    /// Part of a notch from mice that report finer steps.
    partial: i32,
    last: Option<Instant>,
}

impl Notches {
    /// Gives a turn when a full notch is complete and not too soon after the last one.
    /// Anything beyond one notch in a single event is dropped, never saved for later.
    pub fn feed(&mut self, delta: i32, now: Instant) -> Option<Turn> {
        if delta == 0 {
            return None;
        }
        if self.partial != 0 && self.partial.signum() != delta.signum() {
            self.partial = 0;
        }
        self.partial += delta;
        if self.partial.abs() < NOTCH {
            return None;
        }
        let turn = if self.partial > 0 {
            Turn::Up
        } else {
            Turn::Down
        };
        self.partial = 0;
        let too_soon = self
            .last
            .is_some_and(|last| now.saturating_duration_since(last) < MIN_GAP);
        self.last = Some(now);
        (!too_soon).then_some(turn)
    }

    pub fn reset(&mut self) {
        *self = Self::default();
    }
}

// ---- Windows side -------------------------------------------------------------------

/// The settings the hook works with. Copied in by `configure`.
static CONFIG: Mutex<Option<Scroll>> = Mutex::new(None);
/// The thread that owns the hook, if it is installed.
static HOOK_THREAD: Mutex<Option<u32>> = Mutex::new(None);
/// Debug builds only: lets the stand-in test drive the hook with simulated wheel input.
static ACCEPT_SIMULATED: AtomicBool = AtomicBool::new(false);

thread_local! {
    /// Wheel state of the hook thread: the feature the notches belong to, and the notches.
    static WHEEL: RefCell<(Option<Feature>, Notches)> = RefCell::default();
}

/// Takes the current settings. Call at start and after every save.
pub fn configure(scroll: &Scroll) {
    *CONFIG.lock().unwrap() = Some(scroll.clone());
    if cfg!(debug_assertions) && std::env::var_os("OPENEXILE_ACCEPT_SIMULATED_WHEEL").is_some() {
        ACCEPT_SIMULATED.store(true, Ordering::SeqCst);
    }
    sync();
}

/// Installs the hook while a feature is on and the game is the active window, and
/// removes it otherwise. Cheap to call often.
pub fn sync() {
    let wanted = CONFIG
        .lock()
        .unwrap()
        .as_ref()
        .is_some_and(|scroll| scroll.stash_tabs || scroll.scroll_click)
        && game::is_foreground();
    let mut thread_id = HOOK_THREAD.lock().unwrap();
    match (*thread_id, wanted) {
        (None, true) => *thread_id = start_hook(),
        (Some(id), false) => {
            // The thread removes the hook and ends when it reads this message.
            let _ = unsafe { PostThreadMessageW(id, WM_QUIT, WPARAM(0), LPARAM(0)) };
            *thread_id = None;
        }
        _ => {}
    }
}

/// Starts a thread that installs the hook and runs the message loop Windows needs to
/// call it. Returns the thread's id once the hook is in place.
fn start_hook() -> Option<u32> {
    let (sender, receiver) = mpsc::channel();
    thread::spawn(move || unsafe {
        let mut message = MSG::default();
        // Makes sure the thread has a message queue before anyone posts to it.
        let _ = PeekMessageW(&mut message, None, 0, 0, PM_NOREMOVE);
        let hook = match SetWindowsHookExW(WH_MOUSE_LL, Some(on_mouse), None, 0) {
            Ok(hook) => hook,
            Err(error) => {
                eprintln!("could not watch the mouse wheel: {error}");
                let _ = sender.send(None);
                return;
            }
        };
        let _ = sender.send(Some(GetCurrentThreadId()));
        // Ends on WM_QUIT (0) or an error (-1).
        while GetMessageW(&mut message, None, 0, 0).0 > 0 {}
        let _ = UnhookWindowsHookEx(hook);
    });
    receiver.recv().ok().flatten()
}

unsafe extern "system" fn on_mouse(code: i32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
    if code == HC_ACTION as i32 && wparam.0 as u32 == WM_MOUSEWHEEL {
        let info = &*(lparam.0 as *const MSLLHOOKSTRUCT);
        if on_wheel(info) {
            // Kept from the game: it gets the one action instead of a scroll.
            return LRESULT(1);
        }
    }
    CallNextHookEx(None, code, wparam, lparam)
}

fn held(key: HeldKey) -> bool {
    let vk: VIRTUAL_KEY = match key {
        HeldKey::Ctrl => VK_CONTROL,
        HeldKey::Shift => VK_SHIFT,
        HeldKey::Alt => VK_MENU,
    };
    unsafe { GetAsyncKeyState(vk.0.into()) < 0 }
}

fn over_game(point: POINT) -> bool {
    game::area().is_some_and(|area| {
        point.x >= area.x
            && point.y >= area.y
            && i64::from(point.x) < i64::from(area.x) + i64::from(area.width)
            && i64::from(point.y) < i64::from(area.y) + i64::from(area.height)
    })
}

/// Handles one wheel event. True when the event is kept from the game.
fn on_wheel(info: &MSLLHOOKSTRUCT) -> bool {
    let simulated = info.flags & LLMHF_INJECTED != 0;
    if simulated && !ACCEPT_SIMULATED.load(Ordering::SeqCst) {
        // Only the player's own wheel starts an action.
        return false;
    }
    let Some(scroll) = CONFIG.lock().unwrap().clone() else {
        return false;
    };
    let feature = choose(&scroll, held).filter(|_| game::is_foreground() && over_game(info.pt));
    WHEEL.with(|wheel| {
        let (current, notches) = &mut *wheel.borrow_mut();
        if *current != feature {
            *current = feature;
            notches.reset();
        }
        let Some(feature) = feature else {
            return false;
        };
        // The high word is the signed wheel distance.
        let delta = i32::from((info.mouseData >> 16) as u16 as i16);
        if let Some(turn) = notches.feed(delta, Instant::now()) {
            let sent = match feature {
                Feature::StashTabs => {
                    game::send_tab_switch(turn == Turn::Up, scroll.stash_tabs_key)
                }
                Feature::Click => game::send_click(),
            };
            if !sent {
                eprintln!("could not send the {feature:?} input");
            }
        }
        true
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn on(stash: Option<HeldKey>, click: Option<HeldKey>) -> Scroll {
        Scroll {
            stash_tabs: stash.is_some(),
            stash_tabs_key: stash.unwrap_or(HeldKey::Ctrl),
            scroll_click: click.is_some(),
            scroll_click_key: click.unwrap_or(HeldKey::Shift),
        }
    }

    #[test]
    fn both_features_are_off_by_default() {
        let scroll = Scroll::default();
        assert_eq!(choose(&scroll, |_| true), None);
        assert!(check(&scroll).is_ok());
    }

    #[test]
    fn the_same_key_for_both_features_is_refused_only_when_both_are_on() {
        assert!(check(&on(Some(HeldKey::Ctrl), Some(HeldKey::Ctrl))).is_err());
        assert!(check(&on(Some(HeldKey::Ctrl), Some(HeldKey::Shift))).is_ok());
        let mut one_off = on(Some(HeldKey::Ctrl), None);
        one_off.scroll_click_key = HeldKey::Ctrl;
        assert!(check(&one_off).is_ok());
    }

    #[test]
    fn a_feature_works_only_while_its_key_is_held() {
        let scroll = on(Some(HeldKey::Ctrl), Some(HeldKey::Shift));
        assert_eq!(choose(&scroll, |_| false), None);
        assert_eq!(
            choose(&scroll, |key| key == HeldKey::Ctrl),
            Some(Feature::StashTabs)
        );
        assert_eq!(
            choose(&scroll, |key| key == HeldKey::Shift),
            Some(Feature::Click)
        );
        assert_eq!(choose(&scroll, |key| key == HeldKey::Alt), None);
        // Both held: the click wins.
        assert_eq!(choose(&scroll, |_| true), Some(Feature::Click));
    }

    #[test]
    fn a_feature_that_is_off_ignores_its_key() {
        let scroll = on(None, Some(HeldKey::Shift));
        assert_eq!(choose(&scroll, |key| key == HeldKey::Ctrl), None);
    }

    #[test]
    fn one_full_notch_is_one_turn() {
        let start = Instant::now();
        let mut notches = Notches::default();
        assert_eq!(notches.feed(120, start), Some(Turn::Up));
        assert_eq!(
            notches.feed(-120, start + Duration::from_millis(100)),
            Some(Turn::Down)
        );
    }

    #[test]
    fn notches_closer_than_the_gap_are_dropped_not_saved() {
        let start = Instant::now();
        let mut notches = Notches::default();
        assert_eq!(notches.feed(-120, start), Some(Turn::Down));
        assert_eq!(notches.feed(-120, start + Duration::from_millis(10)), None);
        assert_eq!(notches.feed(-120, start + Duration::from_millis(20)), None);
        // 30 ms after the last notch (dropped or not), the next one counts again, and
        // the dropped ones do not come back.
        assert_eq!(
            notches.feed(-120, start + Duration::from_millis(50)),
            Some(Turn::Down)
        );
        assert_eq!(
            notches.feed(-120, start + Duration::from_millis(100)),
            Some(Turn::Down)
        );
    }

    #[test]
    fn a_free_spinning_burst_gives_one_action() {
        let start = Instant::now();
        let mut notches = Notches::default();
        let actions = (0..50)
            .filter_map(|step| notches.feed(120, start + Duration::from_millis(step * 5)))
            .count();
        assert_eq!(actions, 1);
    }

    #[test]
    fn a_slow_notched_wheel_gets_every_notch() {
        let start = Instant::now();
        let mut notches = Notches::default();
        let actions = (0..10)
            .filter_map(|step| notches.feed(120, start + Duration::from_millis(step * 40)))
            .count();
        assert_eq!(actions, 10);
    }

    #[test]
    fn part_notches_add_up_and_a_big_event_is_still_one_turn() {
        let start = Instant::now();
        let mut notches = Notches::default();
        assert_eq!(notches.feed(40, start), None);
        assert_eq!(notches.feed(40, start), None);
        assert_eq!(notches.feed(40, start), Some(Turn::Up));
        // Three notches reported at once are one action, and nothing is left over.
        assert_eq!(
            notches.feed(-360, start + Duration::from_millis(100)),
            Some(Turn::Down)
        );
        assert_eq!(notches.feed(-40, start + Duration::from_millis(200)), None);
    }

    #[test]
    fn turning_back_starts_the_part_notch_over() {
        let start = Instant::now();
        let mut notches = Notches::default();
        assert_eq!(notches.feed(100, start), None);
        assert_eq!(notches.feed(-60, start), None);
        assert_eq!(notches.feed(-60, start), Some(Turn::Down));
    }
}
