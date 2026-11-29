# OpenExile plan

Last updated: 2026-11-29

## Why

Existing all-in-one PoE2 tools put useful features behind paid tiers. That hurts players
and splits the community. OpenExile gives the same kind of help for free, in one app,
built in the open.

## Decisions

| Topic | Decision |
|---|---|
| Game | Path of Exile 2 only |
| Platform | Windows 10/11 first |
| Stack | Tauri 2, Rust, TypeScript, Vue 3 (no Electron) |
| License | GPL-3.0 |
| Money | Free. Optional donations give a supporter mention only |
| Team | Two to start (owner and Claude). Others join through reviewed pull requests |
| Server | None until community features need one |
| Login | None |
| Hotkeys | Claimed only while the game is the active window |
| Settings | One JSON file in `%APPDATA%\io.github.eduard-lt.openexile` |
| Closing the main window | Keeps the app in the tray (can be turned off) |
| Overlay at start | Hidden until its hotkey is pressed, so it costs no frame rate |

## Architecture

- **Rust:** global hotkeys, clipboard, finding and tracking the game window, input for
  scroll features, reading the game log, file access.
- **Vue + TypeScript:** main window, overlays, item parsing, regex builders.
- **Data:** poe.ninja economy endpoints, cached on the user's PC.
- **GitHub:** code, releases, app updates, community presets, and later hourly loot
  filters built by GitHub Actions.
- **Game support:** windowed and windowed fullscreen. Overlays are not expected to work
  in exclusive fullscreen.

## Roadmap

### 0.1 Foundation (no price data)

- App and overlay shell, settings, tray icon
- Custom hotkeys
- Regex presets and regex overlay
- Regex builders: campaign, vendor, waystone, tablet, relic
- Custom trade links, add item trade link
- Favorites
- In-game notes overlay
- Scroll click, stash tab scroll

Build order:

1. **Overlay test (go or no-go):** transparent always-on-top window over PoE2, one global
   hotkey, read a copied item, clicks pass through to the game. If this does not work
   well, revisit the stack before building more.
2. **App shell:** main window, settings storage, hotkey editor, tray icon.
3. **Regex:** builders, presets, overlay.
4. **Quick tools:** trade links, favorites, notes.
5. **Scroll features:** checked against [RULES.md](RULES.md).
6. **First public release:** installer, README, contributing guide, GGG notice.

#### Overlay test result

**Status: go** (owner, 2026-11-29). The overlay works in game; the stack stays.

- First in-game test by the owner: "works good". Individual checklist items were not
  reported.
- Problem found: the overlay stayed on screen over other Windows apps.
- Fix: the overlay now shows only while the game is the active window. It checks which
  window is active five times a second. The owner confirmed in game that it works.

- Checklist: [OVERLAY-TEST.md](OVERLAY-TEST.md).
- Before the fix, checked on 2026-11-29 against a stand-in window titled "Path of Exile 2", not the game,
  on one monitor: placement, click-through, focus kept, F6, F7 copy with clipboard
  restore, F7 ignored in other apps, quit.
- Measured on 2026-11-29 with the game running: about 0.2% of one CPU core over 10
  seconds and 275 MB private memory.
- Frame rate (owner, 4K, Radeon RX 9070 XT, standing still): about 10 fps lower with the
  overlay shown than hidden with F6, while the overlay window covered the whole game.
- Change: the window is now only as big as the panel, in the game's top-left corner.
  Measured again by the owner: about 132 fps without the overlay, 128 fps with it.
- Not reported item by item, so still to check: click-through, focus and item copy in
  game, a second monitor, changes of display scaling,
  restoring copied images or files.
- PATH note: on the owner's PC the system PATH has a stray `"` after
  `C:\Program Files\dotnet`, which hides Cargo from `npm run`. For one PowerShell window:
  `$env:Path = $env:Path -replace '"',''`.

#### App shell result

**Status: built, waiting for the owner's test.**

- Checklist: [SHELL-TEST.md](SHELL-TEST.md).
- Checked on 2026-11-29: unit tests for settings and hotkey rules; the main window and
  hotkey editor in the running app; single instance; close to tray; with a stand-in game
  window, hotkeys claimed in it and released outside it.
- Not checked: the tray menu, and the overlay and item copy in this version (another
  game took focus during that test).

### 0.2 Trade and economy

Price checker, item info overlay, economy overlay, economy heatmap, top 50 early-league
investments, stash overlay, instilling and anoint calculator.

### 0.3 Leveling and loot

Campaign overlay, speedrun timer (local), class and ascendancy picker, selection wheel,
loot filter editor and loot scanning, master loot filter, automated filter tiers updated
hourly.

### 0.4 Screen reading

Rune rewards, ritual loot, Well of Souls. One screen capture per manual key press.

### 1.0 Builds and polish

PoB import, GGG Build Planner, compare item, crafting simulator, whiteboard, keyboard
layout overlay and hotkey editor, UI customization, tips.

### Later (needs a server or more research)

Community crafts (browse, search, rate, import, replay), service board, speedrun
leaderboard, currency flipping, hideout sharing.

### Blocked or dropped

| Feature | Reason |
|---|---|
| Inventory value | GGG's account stash API is PoE1 only |
| Stash values in the instilling calculator | Same |
| Quick upgrade from a live character | GGG is not accepting new API applications. A version based on PoB import may be possible |
| Player card, XP, community shop | Dropped: needs accounts and adds nothing for players |

## Open questions

- Where does item and mod data for the regex builders come from, and under what license?
  Must be answered before step 3.
- How much of Exiled Exchange 2's item parser can be reused for 0.2?
- What exactly should the stash overlay do?
- Which donation service, if any?

## Related projects

| Project | License | Use to us |
|---|---|---|
| [Exiled Exchange 2](https://github.com/Kvan7/Exiled-Exchange-2) | MIT | Price check and item parsing |
| [Exile-UI](https://github.com/Lailloken/Exile-UI) | MIT | Ideas for campaign and in-game helpers |
| [Sidekick](https://github.com/Sidekick-Poe/Sidekick) | MIT | Price check approach |
| [NeverSink filter](https://github.com/NeverSinkDev/NeverSink-Filter-for-PoE2) | MIT | Base for loot filters |
| [Path of Building PoE2](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2) | Check before use | Build import and calculations |

Keep the copyright and license notice of anything we reuse.
