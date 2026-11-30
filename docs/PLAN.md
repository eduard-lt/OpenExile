# OpenExile plan

Last updated: 2026-12-01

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
| Regex builder data | [RePoE PoE2 export](https://repoe-fork.github.io/poe2/), shipped with the app (owner, 2026-11-29). See [Regex builder data](#regex-builder-data) |

## Architecture

- **Rust:** global hotkeys, clipboard, finding and tracking the game window, input for
  scroll features, reading the game log, file access.
- **Vue + TypeScript:** main window, overlays, item parsing, regex builders.
- **Data:** poe.ninja economy endpoints, cached on the user's PC.
- **GitHub:** code, releases, app updates, community presets, and later hourly loot
  filters built by GitHub Actions.
- **Game support:** windowed and windowed fullscreen. Overlays are not expected to work
  in exclusive fullscreen.

## Regex builder data

Decided by the owner on 2026-11-29: use the community
[RePoE PoE2 export](https://repoe-fork.github.io/poe2/) for all five builders.

- Our own script turns the export into small data files with only what the builders need.
  They are committed to the repository and shipped with the app. The app does not download
  them while running, and never touches game files or downloads from GGG.
- The data belongs to Grinding Gear Games and is not covered by our GPL-3.0 license. The
  data files carry a notice saying so and crediting RePoE (code: MIT).
- Accepted risk: RePoE extracts this data from the game's files. GGG has not approved
  that; its developer docs say it provides no in-game data outside its APIs, except the
  passive trees.
- Not used: poe2.re data (its terms forbid use in a copy of that site), and wiki content
  under non-commercial licenses (not GPL compatible).

What the search box needs (official
[0.5.0 patch notes](https://www.pathofexile.com/forum/view-thread/3932540)):

- Search strings can be up to 250 characters.
- Search matches the advanced item description, so the data needs affix names, tiers and
  value ranges, and the other text on those items to avoid false matches.
- To check: that the export is complete compared with the game.

In-game search test (owner, 2026-11-29; stash "Highlight Items" box, two rare foci,
results read from screenshots):

| Search | Result | Meaning |
|---|---|---|
| `lightning crafted` | Neither focus (each has only one of the words) | Separate words must all match |
| `"!lightning"` | Only the focus without lightning | `!` excludes |
| `"spell damage.*cast speed"` | Neither, though both have the two lines | A pattern does not reach across lines |
| `"4\d.*fire resistance"` | The focus that rolled `+39(36-40)%` | Number patterns work, and also read the roll range |

- Number filters in the builders must tie the digits to the rolled value, not the range.
- Not tested yet: `|` (either), capital letters, `^`, the 250-character limit, vendor
  search boxes, and a pattern that skips the range.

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

**Status: passed** (owner, 2026-11-29: "all good").

- Checklist: [SHELL-TEST.md](SHELL-TEST.md).
- Checked on 2026-11-29: unit tests for settings and hotkey rules; the main window and
  hotkey editor in the running app; single instance; close to tray; with a stand-in game
  window, hotkeys claimed in it and released outside it.
- The tray menu, overlay and item copy could not be checked without the owner; the
  owner's test covers this version.

#### Regex result

**Status: all five builders, presets and the saved searches overlay built, waiting for
the owner's in-game test.**

- Each builder is a page in the main window (Waystones, Tablets, Relics, Campaign,
  Vendor). Each modifier gets Want or Avoid; the page shows the search text, its length
  and a Copy button.
- Campaign and vendor builders (owner, 2026-11-30: "use your idea"): they search gear
  for stats. Campaign is a short list for leveling (life, movement speed, resistances,
  +skill levels, physical and added damage, cast speed). Vendor has 27 stats, and most
  take a lowest value ("at least 30"). The number pattern sits right before the "(" of
  the roll range or the "%" or space after the value, so it reads the rolled value and
  never the range. Its search patterns use `( )`, `|`, `[ ]` and `\d`, not tested in
  game yet.
- Data: `npm run regex-data` reads RePoE (game 0.5.5.10) and writes one file per item
  in `src/data/`: 27 waystone, 87 tablet and 36 relic modifier families. Lines shared
  by many modifiers (such as "more Waystones found in Area") are left out, since they
  cannot tell modifiers apart. Tablet suffixes are grouped by the tablet they belong to.
- Each modifier gets the shortest piece of its text (at least 3 letters, no numbers)
  that appears nowhere else on that item, inside one word where possible. Avoiding
  every modifier takes 113 characters for waystones, 186 for relics, and 555 for
  tablets (over the limit; the page warns).
- When no single piece is unique, two pieces joined by `.*` are tried, such as
  `dds.*phy` for "Adds X to Y Physical Damage" (`.*` works in game). Four modifiers
  still have none, because their whole text sits inside another modifier (relics:
  "Monsters deal X% reduced Damage" inside "Rare Monsters deal…"). Their piece finds
  the fewest others, and the page names them. `^` might fix this later.
- Gear stats come from `src/data/gear-lines.json` (all 227 stat lines gear can roll),
  and each piece is checked against all of them. Some overlaps are left and shown,
  such as Movement Speed also finding "Minions have X% increased Movement Speed".
- Not known yet: each item's other text (tier, revives and similar lines) is written
  from memory, and random rare names could contain a piece. Copied items and the test
  show whether this matters.
- Presets: a name, the item, the choices and the finished search text, stored in the
  settings file. Saving under an existing name for the same item replaces it. Loading
  one after a game update skips modifiers that no longer exist and says how many.
  The stored search text is there for the overlay. Vendor presets also keep the
  lowest values.
- Saved searches overlay: a new hotkey (default F8, editable on the Settings page) opens
  a list of the saved presets in the middle of the game, grouped by item. Clicking one
  puts its search text on the clipboard and closes the list; the user pastes it with
  Ctrl+V. The app never types into the game (one action per key press). Esc or the
  hotkey again closes it; moving to another window closes it too.
- Why a second window and not a mode of the status overlay: the status overlay must never
  take clicks or the focus, so the game keeps both. The list needs both while it is open
  (a click to pick, Esc to close). Switching one window back and forth risks leaving the
  overlay catching clicks by mistake; a separate window keeps the overlay as it is. The
  list is hidden when closed, so it costs no frame rate.
- While the list is open it has the focus, not the game. The hotkeys stay claimed and the
  status overlay stays up during that time. When the list closes by Esc, F8 or a pick,
  the app makes the game the active window again first. Taking the focus uses Windows
  directly, not Tauri's own call, which can press Alt as a fallback (that key would reach
  the game).
- Checked on 2026-12-01: unit tests (grouping, placement, hotkey rules). Against a
  stand-in window titled "Path of Exile 2", F8 opened the list and the list became the
  active window. The rest of the stand-in check was stopped because the owner was
  playing another game on the PC and simulated clicks would have reached it. Still to
  check: closing with F8, Esc, a pick and a click outside; focus back to the game;
  clipboard text; empty state.
- Tests: `npm test`, `cargo test`. Checklists: [REGEX-TEST.md](REGEX-TEST.md),
  [REGEX-OVERLAY-TEST.md](REGEX-OVERLAY-TEST.md).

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
| [Path of Building PoE2](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2) | MIT (game data belongs to GGG) | Build import and calculations |
| [RePoE](https://github.com/repoe-fork/repoe) | MIT code; data belongs to GGG | Regex builder data |

Keep the copyright and license notice of anything we reuse.
