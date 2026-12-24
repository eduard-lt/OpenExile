# OpenExile

A free and open-source companion app for **Path of Exile 2**.

> This product isn't affiliated with or endorsed by Grinding Gear Games in any way.

**Status:** 0.1, the first test release. It runs on Windows 10 and 11. Expect rough edges,
and please [report what you find](https://github.com/eduard-lt/OpenExile/issues).

## Promises

- Every feature is free. No tiers, no paywall, no pay to win.
- Donations are optional. A donor gets a supporter mention in the app and nothing else.
- No account, no ads, no tracking.
- No server of ours is needed for the app to work.
- It follows GGG's rules for third-party tools (see [what that means](#what-the-app-does-and-does-not-do)).
- Anyone can read the code and contribute.

## Install

1. Download `OpenExile_…_x64-setup.exe` from the
   [latest release](https://github.com/eduard-lt/OpenExile/releases).
2. Run it. It installs for your Windows user only and does not need administrator rights.
3. The installer is not code-signed yet, so Windows SmartScreen may say it "protected
   your PC". Choose **More info**, then **Run anyway**. If you would rather not, you can
   [build it yourself](#build-from-source).

OpenExile needs Microsoft Edge WebView2, which Windows 10 and 11 normally have. If it is
missing, the installer downloads it.

Play Path of Exile 2 in **windowed** or **windowed fullscreen**. Overlays do not show over
exclusive fullscreen.

To uninstall, use **Settings, Apps** in Windows. Your settings stay in
`%APPDATA%\io.github.eduard-lt.openexile`; delete that folder to remove them too.

## What is in 0.1

All hotkeys can be changed on the Hotkeys page. They only work while Path of Exile 2 is
the active window, so the same keys keep working normally in other programs.

| Feature | Default key | What it does |
|---|---|---|
| Overlay | F6 | Shows or hides a small status panel in the game's top-left corner. Clicks pass through it. |
| Copy hovered item | F7 | Sends one Ctrl+C to the game, shows the item text, and puts your clipboard back. |
| Quick menu | F8 | Your saved searches, notes, favorite links and hotkeys over the game: click a saved search to copy it (paste with Ctrl+V), a note to show it, or a favorite link to open it in your browser. The check key opens it too when there is nothing to check. |
| Notes | F9 | Shows one of your notes, such as a leveling route, below the minimap. |
| Quit | Ctrl+Shift+F6 | Closes OpenExile. |

In the main window:

- **Search builders** for waystones, tablets, relics, campaign gear and vendor gear. Pick
  the modifiers you want or avoid, and copy the search text for the game's search boxes.
  Save searches as presets for the quick menu (F8).
- **Favorites:** links you use often, such as build guides or trade searches you made on
  the trade site.
- **Notes:** plain-text notes for the F9 overlay.
- **Scroll features** (off until you turn them on in Settings):
  - Stash tab scroll: hold Ctrl and turn the mouse wheel to move one stash tab per notch.
  - Scroll click: hold a key and turn the wheel to click once per notch, for example
    Ctrl+click to move items one by one.

Closing the main window keeps OpenExile in the tray; you can turn that off in Settings.

## What the app does and does not do

OpenExile follows [GGG's rules for third-party tools](docs/RULES.md):

- Every action starts with your own key press or wheel notch, and one press does at most
  one thing in the game. Nothing runs on a timer or repeats by itself.
- It never reads or changes the game's memory or files.
- It reads the clipboard only when you press the copy hotkey, and puts your clipboard
  back afterwards.
- It does not log in to anything and sends nothing about you anywhere.

## Build from source

You need [Node.js](https://nodejs.org/) 24, [Rust](https://rustup.rs/) and the
[Tauri 2 prerequisites for Windows](https://tauri.app/start/prerequisites/) (Microsoft C++
build tools and WebView2).

```sh
npm ci
npm run tauri dev     # run while developing
npm test              # TypeScript tests
cd src-tauri && cargo test   # Rust tests
npm run tauri build   # installer in src-tauri/target/release/bundle/nsis
```

## Documents

- [Plan and roadmap](docs/PLAN.md)
- [Rules the app must follow](docs/RULES.md)
- [Contributing](CONTRIBUTING.md)

## Credits and license

OpenExile is licensed under [GPL-3.0](LICENSE).

The search builders use game data from the [RePoE PoE2 export](https://repoe-fork.github.io/poe2/)
(RePoE code: MIT). That data belongs to Grinding Gear Games and is not covered by
OpenExile's license.

Path of Exile is a trademark of Grinding Gear Games. OpenExile is a fan-made tool and is
not affiliated with or endorsed by Grinding Gear Games in any way.
