# OpenExile plan

Last updated: 2026-12-16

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
| Main window size and place | Remembered: it reopens where it was left, maximized or not (`.window-state.json` next to the settings, 2026-12-17) |
| Main window title bar | Drawn by the app in the walnut look, so Windows' accent colour never shows (owner, 2026-12-16) |
| Mechanics list | The arrow beside Mechanics in the left rail opens and closes a list of all 18, by shelf; it starts closed and stays as left. A pin on a row, on an overview tile or beside a mechanic's title keeps that mechanic under Mechanics when the list is closed (owner, 2026-12-24). The open mechanic always shows too. 14 of the 18 pictures were redrawn as things you can name at a glance, close to what the player meets in the game, because the first ones were hard to understand (owner, 2026-12-24) |
| Main window pages | Grouped in the left rail by what the player is doing: Trade, Builds, Search builders, Quick tools, App, with Start and Mechanics on top. A group folds shut when its title is clicked and stays folded on the next start; the group of the open page always shows (owner asked for categories, 2026-12-18; group names are a proposal for him to change) |
| Mechanics | One rail entry opens an overview of 18 mechanics on four shelves; each is a tab with the same parts in the same order: picture, do this, tool, worth money, patch and doubts (owner asked for a tab for every mechanic, visual, with little text, 2026-12-24; the layout is Claude's proposal). Every tab has its own tool or picture (2026-12-24). All 18 are in `src/mechanics/list.ts`; a tab that needs more replaces a part through a slot of `MechanicPage.vue`. "How it works" folds away and stays folded per mechanic. Designed in Penpot first: [design/penpot](../design/penpot/README.md). Checklist: [MECHANICS-TEST.md](MECHANICS-TEST.md) |
| Map planner | The Waystones and Tablets tool (Claude's proposal, 2026-12-24): choose how many modifiers the Waystone has and which Tablets go in, and see the revives left, the open Tablet slots and what the Tablets add. Where guides disagree it shows both numbers. It reads nothing from the game and has no key. Rules and sources: [WAYSTONES-TEST.md](WAYSTONES-TEST.md) |
| Army picker | The Conquerors of Wraeclast tool (Claude's proposal, 2026-12-24): tap the enemy types or choose the battle, get four troops, why each, and where they stand. It counts the game's own bonuses (tags, elements, shields, daze) and does not simulate the battle. Troops and battles are in `src/mechanics/conquerors/troops.ts`, read once from PoE2DB; the app itself asks nothing of the internet for it. A troop the player doesn't have is left out and stays left out. No key. Checklist: [CONQUERORS-TEST.md](CONQUERORS-TEST.md) |
| Bone picker | The Abyss tool (Claude's proposal, 2026-12-24): tap the item and what you want on it, or paste a copied item, and get the bone and the Omens in the order to use them, where the modifier lands and what a full item loses. It leaves out Omens that change nothing: a side Omen when the slots already decide, a lord's Omen on armour, where the game refuses it. The modifiers only bones can add come from the game's data (`npm run abyss-data`, after `npm run craft-data`). No prices or odds: the game's weights are not known. Reading the Well of Souls choices with the check key comes later and needs the owner's screenshot. No key. Checklist: [ABYSS-TEST.md](ABYSS-TEST.md) |
| Trial helpers | Trial of Chaos ranks the penalties on offer, Trial of the Sekhemas the afflictions on the next rooms, by what the player's build relies on, what they already took, the boons they have and how far they are (Claude's proposal, 2026-12-24, for the owner to change). The player clicks what they see; nothing is read from the game and there is no key. Build ticks are shared with the Expedition rune picker (`src/mechanics/build.ts`). How bad each choice is, is our own judgement from guides. Checklist: [TRIALS-TEST.md](TRIALS-TEST.md) |
| Wombgift picker | The Breach tool (Claude's proposal, 2026-12-24): pick the Wombgift and what you want from it, and see if its level is good enough, which Genesis Tree passives to take, and today's prices of what can grow. Rings, amulets and belts have no fixed price, so it sends the player to the check key. No key of its own; it reads nothing from the game. Facts in `src/mechanics/breach/wombs.ts`. Checklist: [BREACH-DELIRIUM-TEST.md](BREACH-DELIRIUM-TEST.md) |
| Delirium helpers | Three small tools (Claude's proposal, 2026-12-24): a fog bank tracker the player fills in by hand after each map, a Liquid Emotion list (what each does on a Waystone or jewel, its price, and whether three are worth more as one of the next), and a search for the three Emotions that put a passive on an amulet, cheapest first. The 962 recipes are in `src/mechanics/delirium/instil.json`, read from PoE2DB by hand with `npm run instil-data` after a game update; the app itself never asks PoE2DB. Checklist: [BREACH-DELIRIUM-TEST.md](BREACH-DELIRIUM-TEST.md) |
| Key checklist | The Bosses and Keys tool (Claude's proposal, 2026-12-24): ten boss keys, tap the pieces you own, and see what is missing, where it comes from, where to use it and what the rest costs from the prices the Economy page already loads. A price shows only when every missing piece has one. |
| Atlas goal picker | The Atlas Masters tool (Claude's proposal, 2026-12-24): choose what you farm, get one Master and four options, with the ones still closed marked as later. Effects are game data; which to take is Claude's choice from four player guides. |
| Map extras | Essences, Azmeri Spirits, Strongboxes, Shrines, Rogue Exiles and Summoning Circles each answer one question at a glance (Claude's proposal, 2026-12-24): use, sell or corrupt an Essence and which one fits an item; a good chase against the common mistake; which box is worth orbs and when to stop; which shrine to save for the boss; what an exile leaves; how many bosses a circle gives. Only Essences is a picker, the others are pictures. They read nothing from the game and have no key. Rules and sources: [EXTRAS-TEST.md](EXTRAS-TEST.md) |
| Expedition page | Picture first: a practice dig site (good chain, common mistake, try it), markers, four steps, a rune picker by build, what makes it pay, doubts. Designed in Penpot, then built (2026-12-24). It reads nothing from the game; distances are ours because no source gives the real ones. Checklist: [EXPEDITION-TEST.md](EXPEDITION-TEST.md) |
| Testing the 2026-12-24 work | All of it goes into one build with one ordered checklist for the owner: [GAME-SESSION-TEST.md](GAME-SESSION-TEST.md). The longer test file of each part stays for details |
| Overlay at start | Hidden until its hotkey is pressed, so it costs no frame rate |
| Ritual and Temple tabs | Ritual opens with a picture of why every altar comes before the Favours, and **Buy, defer or reroll?**: the player types Tribute and a price (the last Favours reading fills them in) and gets one answer, plus a bar of how dear a Favour still fits now and after a reroll. The overlay's Favours reading shows the same bar. Deferring is always a range, because guides disagree (10% or 15%). It never acts in the game. Temple gets a picture of three small boards; the planner's layout rules were checked against 1.0.1 and stay, and Terraforming Research was added because 1.0.1 lets each one on offer allow another placement. Proposed by Claude, 2026-12-24. Checklists: [RITUAL-TEST.md](RITUAL-TEST.md), [TEMPLE-TEST.md](TEMPLE-TEST.md) |
| Check key | One key (default F2, away from WASD: Ctrl+D moved the character and closed menus, owner 2026-12-17) prices the hovered item, opens the price check you can click when pressed again on the same item, and reads the open Runeshape or Ritual Favours menu when no item is under the mouse. The same key again closes what it opened (owner, 2026-12-17: open and close with the left hand); on an item the second press opens the clickable check and the third closes it. At most one Ctrl+C and one picture per press. The separate keep-open, Runeshape and Favours keys stay in Settings, unset by default (owner asked for fewer keys, 2026-12-17; proposal, waiting for his pick) |
| Smart check key | The check key works out what help to show from what the player points at (owner, 2026-12-23). Currency: exchange price first, trade listings under it, and the exchange price alone when the trade site has none. Waystones, tablets and relics: whether the item fits each saved search, then the price; an item that is unidentified or has a modifier the app cannot match is never called a fit. No item: one picture, then the help for the open window; a window the app does not know opens the quick menu (saved searches, notes, favorites, all hotkeys; the F8 list, which now also has notes and hotkeys). Still at most one Ctrl+C and one picture per press. F8 and F9 keep their keys until the owner has tried the menu. New windows go in `src-tauri/src/recognise.rs`. The Temple Console was added on 2026-12-24 from the owner's screenshot. Next: Currency Exchange, stash and vendor, each needing the owner's screenshot. Checklist: [SMART-KEY-TEST.md](SMART-KEY-TEST.md) |
| Overlay place | Next to what it is about: a price check beside the inventory (item on the right half) or the stash (left half), using the game's side panel width of 986 px per 1600 px of height; Runeshape and Favours beside the menu read from the screen; other messages in the top-left corner (owner, 2026-12-17). Runeshape prices are a column of price tags, each at its line's height. Overlay zoom follows the game height (1350 unscaled px = 100 %, 75-160 %). The key list shows only the check key and ` (all keys) |
| Installer | NSIS setup.exe, installed per user (no administrator rights), not code-signed in 0.1 (2026-12-15, see [First release result](#first-release-result)) |
| Releases | A `v*` tag builds a draft GitHub release; the owner publishes it by hand |
| Look of the app | "Specimen labels": dark walnut ground, chosen things become ivory labels (owner, 2026-12-16). Rules in [DESIGN.md](../DESIGN.md), product brief in [PRODUCT.md](../PRODUCT.md) |
| Regex builder data | [RePoE PoE2 export](https://repoe-fork.github.io/poe2/), shipped with the app (owner, 2026-11-29). See [Regex builder data](#regex-builder-data) |
| Crafting simulator data | Pools and tiers from the same RePoE export (`npm run craft-data`). Weights are not in the game files; until there is a source we may use, every tier counts as equally likely and the page says so. See [ROADMAP-ECONOMY-AI.md Part 5](ROADMAP-ECONOMY-AI.md#part-5-crafting-simulator) (2026-12-17) |

## Architecture

- **Rust:** global hotkeys, clipboard, finding and tracking the game window, input for
  scroll features, reading the game log, file access.
- **Vue + TypeScript:** main window, overlays, item parsing, regex builders.
- **Data:** public price APIs (poe2scout, GGG's currency exchange; poe.ninja's documented
  economy endpoints only after a decision), cached on the user's PC. See
  [ROADMAP-ECONOMY-AI.md](ROADMAP-ECONOMY-AI.md) (owner, 2026-12-16).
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
4. **Quick tools:** trade links, favorites, notes. Trade links use the trade site's
   search endpoint (owner's decision, 2026-12-15, see [RULES.md](RULES.md)); custom
   trade links are covered by favorites.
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
- Data: `npm run regex-data` reads RePoE (game 1.0.1.2.2, 2026-12-24) and writes one file per item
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
- Gear stats come from `src/data/gear-lines.json` (all 240 stat lines gear can roll),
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
- Saved searches overlay: a new hotkey (default F8, editable on the Hotkeys page) opens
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

#### Quick tools result

**Status: favorites and the notes overlay built, waiting for the owner's in-game test.
Trade links are not part of this step** (they need the trade site's endpoints, an open
decision before 0.2; see [RULES.md](RULES.md)).

- Favorites (defined on 2026-12-01, since the roadmap only says "Favorites"): saved links
  with a name and a link, such as build guides, poe.ninja pages, trade searches made on
  the trade site, and wiki pages. A new Favorites page in the main window adds, edits,
  deletes (two clicks) and reorders them. They are stored in the settings file.
- Opening a favorite starts the default browser. Only `http://` and `https://` links can
  be saved or opened, with no spaces, quotes, backslashes or user name before the site
  (`https://a@b`), at most 2048 characters. The Rust side checks again when saving and
  opening, and only opens links that are saved as favorites, so a page cannot ask the app
  to start a program or open a file. The app fetches nothing from these links.
- Favorites in game are a section at the bottom of the F8 list, not a hotkey of their
  own. Why: one key to remember, and that list already is a window that takes clicks and
  gives the focus back; a second clickable window would repeat it. The F8 hotkey is now
  called "Saved searches and favorites". Clicking a favorite opens it, then the list
  closes without giving the focus back to the game, so the browser can come to the front.
- Notes: a new Notes page in the main window with several named plain-text notes. Typing
  is saved shortly after it stops and when leaving the note. One note is marked
  "in game"; moving or deleting notes keeps that mark on the same note.
- Notes overlay: a new hotkey (default F9) shows the chosen note on the right side of the
  game, a fifth of the way down (below the minimap), and the same key hides it. It is
  its own window, like the status overlay: read-only, click-through, never takes the
  focus, shown only while the game is the active window, and hidden when off (no frame
  rate cost). Its window is only as big as the note; a note taller than the game is cut
  off, since a window that takes no clicks cannot scroll.
- A second, optional hotkey "Next note" (not set by default) switches the shown note to
  the next one while the notes are on, and remembers the choice. Not a cycling macro in
  the RULES.md sense: it does not touch the game.
- Older settings files load unchanged: the new fields (favorites, notes, the shown note,
  the two hotkeys) take defaults when missing. If a player had already set F9 for
  another action, the hotkeys clash and the app falls back to the default hotkeys with a
  warning.
- Checked on 2026-12-01: unit tests (settings round trip with favorites and notes, older
  files, link checks in Rust and TypeScript, notes placement, next note, hotkey rules).
  In the browser preview with a stand-in for the app: the Favorites page (add, refused
  links, edit, move, delete, Open), the Notes page (typing saves, switching notes and
  tabs keeps text, show in game, move, delete), the Settings hotkey rows, the F8 list
  with favorites, and the notes panel. Not checked against a stand-in game window: the
  owner was in a League of Legends match, and that test would have taken the focus and
  sent keys to it. Still to check: everything in game, and the notes window's
  click-through and placement.
- Tests: `npm test`, `cargo test`. Checklist: [QUICK-TOOLS-TEST.md](QUICK-TOOLS-TEST.md).

#### Scroll features and RULES.md

Written before the code (2026-12-15). Both features are off by default and turned on in
Settings.

- **Stash tab scroll:** while the chosen key (Ctrl by default; Ctrl, Shift or Alt) is
  held, each wheel notch over the game sends one Left (wheel up) or Right (wheel down)
  arrow key press, which switches one stash tab.
- **Scroll click:** while its key (Ctrl by default; Ctrl, Shift or Alt) is held, each
  wheel notch over the game sends one left click where the mouse is. The click carries
  the keys the player is holding, so with Ctrl the game gets a Ctrl+click, which moves
  an item between the stash and the inventory. The two features cannot share a key
  while both are on; turning on the second one picks a free key for it.

How both follow [RULES.md](RULES.md):

- Started by hand: only a real wheel notch from the player's mouse starts an action.
  Wheel input sent by other programs is ignored. Nothing runs on a timer, repeats or
  waits in a queue.
- One fixed function, one action: one notch gives at most one arrow press or one click.
  A notch that comes less than 30 ms after the last one is dropped, not saved for later,
  so one flick of a free-spinning wheel cannot turn into many actions (owner,
  2026-12-15, for scroll click; the same cap is used for stash tab scroll). Mice that
  report part-notches add them up to one full notch first.
- Scroll click fits "one invocation, one action" because each notch is the invocation,
  not the held key (owner's decision, 2026-12-15).
- Only while Path of Exile 2 is the active window and the mouse is over it. The wheel
  is only watched while a feature is on and the game is active; otherwise the app does
  not look at the mouse at all.
- While the chosen key is held over the game, the wheel notch itself is kept from the
  game, so the game sees only the one action, not a scroll as well.
- No screen, clipboard, log, memory or game file is read.

#### Scroll features result

**Status: stash tab scroll and scroll click built, waiting for the owner's in-game
test.**

- Settings has a new **Scroll features** section: a box to turn each feature on and the
  key to hold (Ctrl, Shift or Alt). Older settings files load with both off.
- How it works: while a feature is on and the game is the active window, the app installs
  a Windows mouse hook (checked five times a second, with the overlay). It is removed
  when the game is not active or both features are off.
- Stash tab scroll lets go of the held key around the arrow press and presses it again,
  so the game gets a plain Left or Right. Whether the game would also take Ctrl+arrow is
  not known; the in-game test shows if this matters.
- Debug builds only: setting `OPENEXILE_ACCEPT_SIMULATED_WHEEL` lets a test drive the
  hook with simulated wheel input. Release builds always ignore it.
- Checked on 2026-12-15: unit tests for the notch counting (part-notches, one action per
  event, the 30 ms cap, a free-spinning burst giving one action), which key picks which
  feature, refusing one key for both, and older settings files. `cargo test` (38 tests)
  compiles and passes on the owner's PC; `npm test` (39) and the page build pass. Not
  checked against a stand-in
  window: the real game was running, and a stand-in with the same title, or simulated
  wheel and clicks, could have reached it. Still to check: everything in game.
- Tests: `npm test`, `cargo test`. Checklist: [SCROLL-TEST.md](SCROLL-TEST.md).

#### First release result

**Status: installer, README, contributing guide and the release workflow built, waiting
for the owner's test. Nothing is released.**

- Installer: Tauri's NSIS `setup.exe`, installed for the current Windows user only, so it
  needs no administrator rights. It shows the GPL-3.0 license, and downloads WebView2
  only if Windows lacks it. Settings stay in `%APPDATA%` after uninstalling.
- Not code-signed: a certificate costs money every year. SmartScreen may warn on the
  first runs; the README says how to get past it or build from source. Open question
  below.
- No automatic app updates in 0.1. Tauri's updater needs a signing key kept as a GitHub
  secret, and a decision on how updates are offered. Players download new versions from
  GitHub Releases for now.
- GitHub Actions (new): **Check** runs `npm test`, `cargo test` and builds the installer
  on every pull request and keeps it as a download. **Release** runs on a `v*` tag and
  puts the installer in a draft release; the owner reads it and publishes it.
- README rewritten for players: install, SmartScreen, what 0.1 does with the default
  keys, what the app does and does not do under GGG's rules, building from source,
  credits (RePoE data belongs to GGG) and the GGG notice. CONTRIBUTING.md now covers
  setup, tests, how a game-facing feature shows it follows RULES.md, clean-room rules and
  writing style.
- GGG notice: in the main window footer (since step 2), the README, the release text and
  the installer's description.
- Checked on 2026-12-15: the Tauri config is valid against the CLI's schema; the CI
  results are on the pull request. Not built on the owner's PC: a release build takes
  minutes of full CPU while the owner was playing.
- Trade links: see [Item trade search result](#item-trade-search-result).
- Checklist: [RELEASE-TEST.md](RELEASE-TEST.md).

#### Item trade search result

**Status: built, waiting for the owner's in-game test.** Part of step 4 (quick tools),
added after step 6 because it waited for the decision on the trade site.

- Decided by the owner on 2026-12-15: send the search to the trade site's API by
  default, with a setting for link-only. Rules and limits: [RULES.md](RULES.md).
- A new hotkey, **Trade search for hovered item** (default F10): one Ctrl+C to the game,
  as F7 does, then the app opens the trade site in the browser and shows what happened
  in the overlay. It shares F7's guard, so the two never copy at the same time.
- The search: uniques by name. Rare, magic and normal items by base type (magic items:
  the longest known base inside the name) and each explicit modifier with at least its
  rolled value. Ranges such as "Adds 5 to 10" use the average, as the trade site does.
  "Reduced" and "less" are searched as negative "increased" and "more". On weapons and
  armour the "(Local)" stat is used where there is one. Implicit, rune, enchant,
  desecrated and fractured lines are left out. Lines the site has no stat for are left
  out and counted in the message. Online sellers, cheapest first. Currency, gems and
  other items: by what they are, with no modifiers.
- API mode: one POST to the search endpoint, then the browser opens the result page. If
  it fails, or the rate-limit headers say to wait, the same search opens as a link and
  the message says why. Link mode: the search goes in the link (`?q=`) and the app
  sends nothing.
- The trade site's explicit stats (3683), base types and unique names are in
  `src-tauri/data/trade.json` (`npm run trade-data`, fetched on the owner's PC on
  2026-12-15), shipped with the app with a notice that the data belongs to GGG.
- Settings: the league (a text box; **Load leagues** asks the trade site for the list,
  only when clicked), and the API switch. Older settings files get the current league,
  API on and F10.
- League: empty means the current league. With the API on, the app asks the trade site
  for its leagues once per run, at the first search, and takes the first one that is not
  Standard or hardcore. Link mode cannot ask, so empty means Standard there. Changed on
  2026-12-16 after the owner's first try: the default was Standard, and his search for
  Cospri's Will found nothing there while the current league had 26 online.
- Checked on 2026-12-15: unit tests for reading items (rare, magic, unique, currency,
  unidentified, unknown), stat matching (local, reduced, ranges, lines without numbers),
  the query, links and the rate-limit rules, plus a check that the shipped data loads.
  From the owner's PC, the trade site answered a search without login with our
  User-Agent (limit 5 searches per 10 seconds, 15 per minute, 30 per 5 minutes). Not
  tested: anything in game, whether the browser comes to the front over the game, and
  whether searching for at least every rolled value finds too few items.
- Tests: `npm test`, `cargo test`. Checklist: [TRADE-TEST.md](TRADE-TEST.md).

#### Redesign result

**Status: built, waiting for the owner's test.** A new look and layout for the main window
and the three overlays, with no change to what any feature does in the game.

- Look chosen by the owner on 2026-12-16: "Specimen labels" (see Decisions).
- Main window: pages in a left rail in groups (Overview, Search builders, In game, App);
  under 760 px wide a top bar with a page menu. The old Settings page is split into
  Hotkeys, Trade search, Scroll features and Settings. A new **Start** page opens first:
  the keys in game and where each feature stands, read from the settings.
- Search builders: the list on the left, the search text, options and presets on the
  right; narrow windows stack them and keep the search text at the top. A box to find a
  modifier or stat. Deleting a preset now takes two clicks, like favorites and notes.
- Overlays: same sizes, places and behaviour. The status overlay colours its message
  (done, check, failed) and lays out a copied item by rarity. The notes overlay puts the
  note's name on a label. The saved searches list also moves with the arrow keys.
- New for later features: components and templates in `src/ui/`, a component gallery and a
  browser preview of every window with sample data (`design/README.md`), and the rules in
  `DESIGN.md`.
- Checked on 2026-12-16 in a browser with sample data only (not in the app, not in game):
  every page at 480, 600, 1100 and 1440 px wide, keyboard focus, contrast of every text
  colour, unit tests for reading copied items and colouring messages.
- Checklist: [UI-TEST.md](UI-TEST.md).

### 0.2 Trade and economy

Price checker, item info overlay, economy overlay, economy heatmap, top 50 early-league
investments, stash overlay, instilling and anoint calculator.

Economy view with price history and charts for the current league, from public APIs,
and the price check with the trade site's fetch endpoint (owner, 2026-12-16). Plan:
[ROADMAP-ECONOMY-AI.md](ROADMAP-ECONOMY-AI.md).

#### Economy view result (E1 to E3)

**Status: built, waiting for the owner's test.** A new **Economy** page under In game.
Phases E1 (price client), E2 (currency) and E3 (uniques) of the roadmap, in one pull
request because the price client cannot be tested without a page.

- League: poe2scout's current league (Conquerors of Wraeclast now), shown at the top. The
  trade search league setting is not used, because the owner chose the current league
  only (2026-12-16).
- Categories: every currency and unique category poe2scout prices, in one menu. A box to
  find by name or base type, and sorting by price, 24 hour rise, 7 day rise or name.
- Each row: price in exalted orbs (also in divines when worth one or more), change over 24
  hours and 7 days, a trend line of the last 8 days, and for currency the average price
  and amount traded on GGG's currency exchange in the last finished hour.
- Look asked by the owner on 2026-12-16 after his first try: categories in a list on the
  left with their pictures (a menu in narrow windows), item pictures, the currency's
  picture next to prices, a **Listed** column, and green or red change columns and filled
  trend lines.
- Clicking an item opens its chart above the list: hourly prices for a week (currency) or
  every 6 hours for six weeks (uniques), with a readout on hover or the arrow keys.
- Requests: from the Rust side only (the page may not reach the internet), only while
  the page asks, never on a timer. Answers are kept on disk in the app's cache folder
  (lists 15 minutes, leagues, categories, history and exchange an hour) and shown offline
  with their age. At most 30 poe2scout requests a minute (it allows 60 per IP); a 429 or
  GGG's rate-limit headers pause that source. User-Agent names the app and its GitHub page.
- GGG's currency exchange history is read at `web.poecdn.com/api/currency-exchange/poe2`,
  the public address in GGG's developer docs. Its markets mix every league, so the app
  keeps the current league's pairs with exalted orbs. If the last hour is not out yet, it
  reads the hour before (two requests at most).
- Item pictures (owner asked, 2026-12-16): the Rust side fetches each picture once from
  GGG's image server (`*.poecdn.com` only, at most 512 KB, 20 at a time as the list shows)
  and keeps it on disk for good; the page gets it as a data URL, so the page itself still
  reaches nothing on the internet (`img-src 'self' data:` in the content rules).
- **Source limits** at the foot of the page lists the rate-limit headers each source sent
  this run, for the owner's check (E1's "done when").
- Checked on 2026-12-16: unit tests for reading poe2scout and exchange answers, the trend
  and changes, times, the request budget and the disk cache (run outside the app, because
  the app builds only on Windows), and for number formats, sorting and chart geometry
  (`npm test`); the page in a browser with sample data at 560 and 1280 px.
- Checked on the owner's PC on 2026-12-16 (not yet clicked through): `npm test`,
  `cargo test` (68), clippy and `tauri build` pass. The live answers of all five
  requests match what the code reads (38 currencies on one page, history hourly, divine
  about 201 ex on both poe2scout and the exchange). Neither source sends rate-limit
  headers: poe2scout is cached by Cloudflare (up to a few minutes old), GGG's past hours
  never change (cached for a year). So our own cap of 30 a minute is the only limit we
  know. The league was 5 days old, so the trend skips the days before its first price.
- Checklist: [ECONOMY-TEST.md](ECONOMY-TEST.md).

#### Price check closing and keys

**Status: built, waiting for the owner's test.** Owner (2026-12-16): should the result go
away by itself, how to close it, and better keys, looking at Exiled Exchange 2 (MIT; we
took the behaviour, not code).

- The result closes when the mouse moves more than 150 px from where it was when the
  result showed (Windows is asked for the mouse position only), or when the key is
  pressed again within 24 px of that spot. Farther away, the key checks the new item.
- A second key, "Price check, keep open", shows a result that stays until that key or
  show/hide is pressed.
- Esc does not close it: catching Esc would take it from the game too.
- New defaults: Ctrl+D price check, Ctrl+Alt+D keep open, as in Exiled Exchange 2 and
  Awakened PoE Trade (owner's choice, 2026-12-16). Other keys stay F6 to F9. A saved F10
  moves to Ctrl+D once (`keysVersion` 2 in settings.json); a key the player picked stays,
  and the Hotkeys page offers "Use these keys" for the two price check keys.

- Fix (owner's report, 2026-12-16): a corrupted magic Prospero's Coin with two
  modifiers was priced like any coin (1 regal, 10,000 listed; the in-game market said
  10 to 12 div). Now: property lines are skipped one by one instead of whole sections,
  corrupted items are searched among corrupted ones only (and others among uncorrupted),
  and a magic or rare item matched by base type alone says "Loose match" in yellow.

#### Price check you can click (Awakened PoE Trade features, part 1)

**Status: built, waiting for the owner's test.** Owner (2026-12-16): "awaken poe trade
allows you to enable disable mods on an item, we should implement all the features it
has". Plan in three parts, one PR each:

1. **Built here.** Ctrl+Alt+D (was "keep open") opens a price check window over the
   game, on the half away from the item. It takes the focus like the preset list; Esc,
   the key again or a click in the game closes it and gives the focus back. Ctrl+D stays
   the quick look in the click-through overlay.
   - Every modifier line is listed in the item's order: explicit ones start on with
     their roll as the min (as before), implicit, rune and enchant ones start off,
     uniques' modifiers start off (uniques are found by name), and lines the trade site
     has no stat for are shown dashed. Click a line to turn it on or off; min and max
     can be typed.
   - Item filters, shown only for numbers the item has: item level, quality, rune
     sockets, gem level and waystone tier (gem level and waystone tier start on),
     corrupted (either, yes, no), and the item's base or any base of its class.
   - Search sends one search and one fetch (docs/RULES.md); Open on trade site puts
     the same search in a link. In link mode the window opens without searching.
   - Implicit, rune and enchant stats: `npm run trade-data` now keeps them. Until it is
     run again after a game update, they use the explicit stat's number (the trade
     site uses the same number for every kind).
2. **Built (PR on top of part 1).** Listings: instant buyout, instant or online, online,
   or any (a setting on the Price check page picks the first choice, default online),
   listed within 1 day to 1 month, one per seller. The window shows each listing's
   seller account and "instant" for merchant listings; the overlay still shows no
   names. Bulk exchange for currency stacks: not built. Owner's decision (2026-12-16):
   keep poe2scout's market line for currency; no exchange endpoint.
3. **Built (PR on top of part 2).** Pseudo totals for magic and rare items, in both
   price checks: total elemental resistance, total resistance (with chaos), total
   life, mana, strength, dexterity, intelligence and attributes, each only when two or
   more lines add to it (implicit and rune lines count, as on the trade site). A total
   starts on and its lines start off, so the search asks for the sum, as Awakened PoE
   Trade does. Wiki and poe2db buttons open the item's page (unique name, else base
   type). Recent lists the last 10 price checks while the app runs; picking one shows it
   again without asking the trade site. Modifier tiers need tier data the app does not
   have (the trade site's lists have none); left for later.
- Fix (owner's report, 2026-12-17): an Incurable Hide (stackable currency) showed
  "cheapest 1 ex" from 808 listings while the in-game Currency Exchange paid 15.6 chaos
  each. For currency the exchange is the real market and the trade site's cheapest
  single listings are often stale or bait. Currency price checks now compare the
  cheapest listing with poe2scout's exchange-based price and say in yellow when it is
  under half of it ("go by the exchange price"), or that the exchange price is unknown.

#### Economy page, round 2

**Status: built, waiting for the owner's test.** Owner (2026-12-16): "the economy tab needs
more work, nicer features, favorites, categories like the website but with extra flare".

- **Overview** is the first view: the Divine Orb's price, the three most traded
  currencies of the last hour (GGG's exchange), the biggest rises and falls of the day
  (currency, thin markets under 5 listings left out), and the starred items as cards
  with their week's trend.
- **Starred** ("favorites"; named so it is not mixed up with the Favorites links page):
  a star on every row and in the chart's header. Kept in settings.json
  (`economy.starred`), shown in the sidebar with a count and as its own list.
- **Search every item** uses poe2scout's list of every priced item (one request, kept 15
  minutes) and shows hits from all categories; a click opens the item.
- **Auto / ex / div** switch for every price (`economy.unit`).
- The chart has ranges (1 day, 3 days, 1 week for currency; 1 week, 2 weeks, all for
  uniques) and the low, high and change over the range.
- The owner's screenshot of 2026-12-16 without item pictures came from a build before E1
  to E3's pictures; the icon branch (PR 14) also lacks `img-src data:` in its CSP.

#### Price check result (E4)

**Status: built, waiting for the owner's test.** F10 is now a price check in the overlay
(owner, 2026-12-16: "everybody uses the way I want, so if we don't, nobody will use it").

- One press: one Ctrl+C, one trade search and one fetch of the first 10 listings (the
  search sorts by price), never retried; nothing sent while the trade site's rate-limit
  headers say to wait. Same limits as in RULES.md.
- The overlay shows the item's name, "Cheapest 12 ex · 10 of 248 listed", and the
  listings in the currency most of them use, cheapest first, the first one as an ivory
  label; then any in other currencies. Each with how long ago it was listed and whether
  the seller is online. No seller names.
- **Also open the results on the trade site** (Price check page, off by default) opens the
  same search in the browser as before. With **Price check in the overlay** off, F10 opens
  the search as a link and sends nothing, as in 0.1.
- The Trade search page is now called Price check; the hotkey is "Price check hovered
  item", and the overlay's key help lists it.
- The poe2scout market price under the listings for uniques and currency came with E6
  (below). Not yet: listings converted to one currency.
- Checked on 2026-12-16: unit tests for reading fetch answers (names dropped, unpriced
  listings skipped), the messages' colours, amounts, ages and sorting; the overlay and the
  page in a browser with sample data. Not run against the trade site from the cloud.
- Checklist: [PRICE-CHECK-TEST.md](PRICE-CHECK-TEST.md).

#### Trading helper result (E6)

**Status: built, waiting for the owner's test.** Owner's choice (2026-12-16): a pop-up on
trade whispers read from Client.txt, plus help on a key press. RULES.md has the
exception for the log.

- **Whisper pop-up.** While **Show the market price when someone whispers to buy** is on
  (Price check page, on by default), the app checks the game's `logs\Client.txt` twice a
  second. It finds the file next to the running game (asks Windows for the game's program
  path; nothing else about the process), or uses a path the player types. It starts at
  the end of the file, so old chat is never read, and reads at most 256 KB at a time.
  Only lines like "@From Name: Hi, I would like to buy your … listed for … in League" are
  used (also the "I'd like to buy your 10 Divine Orb for my 2000 Exalted Orb" form);
  every other line is dropped at once.
- The overlay then shows the item as an ivory label, the buyer's offer and stash
  position, and the market line: poe2scout's price (in divines once it is worth one),
  the 24 h and 7 d change (green up, red down), how many are listed, and a verdict:
  "18% under today's market price." in yellow, "Close to …" in green, "… over …" plain.
  The app never answers, invites or trades. Rares and magic items have no market price;
  the card says so and points to F10.
- **On a key press.** No new key: F10 now adds the same market line under the listings
  for uniques (compared with the cheapest listing) and currency (price only, since a
  stack's price may be for the whole stack). Rares get no line.
- Requests: the market price uses poe2scout's list of every priced item (one request,
  kept for 15 minutes) and the item's history (cached); at most 3 cards per check, so a
  burst of whispers cannot flood it.
- PoE2 had written no trade whispers into the owner's Client.txt by 2026-12-16 (85 MB,
  none found), so the wording comes from the trade site's whisper button. To confirm in
  the owner's test.
- Not yet: the Currency Exchange ratio helper (needs the player to pick the pair), sell
  now or hold, the AI "explain this".
- Checked on 2026-12-16: unit tests for the whisper forms, the log reader (start at end,
  half-written lines, a shorter file, a big jump), the market lookup and verdicts, and the
  card's wording; the overlay cards in a browser with sample data.
- Checklist: [TRADING-HELPER-TEST.md](TRADING-HELPER-TEST.md).

#### Exchange route check result (roadmap 4b)

**Status: built, waiting for the owner's test.** Asked by the owner (2026-12-16): compare
a direct trade on the Currency Exchange with a route through a third currency, and let
the player type the ratio the game shows. Example: 1 div = 3 c and 1 c = 7 ex gives 21
ex, but 1 div = 25 ex straight is 4 ex better.

- New page **Exchange routes** (In game group): "I have [1] [Divine Orb], I want [Exalted
  Orb]". It shows the direct trade and the 5 best routes through one other currency, each
  with what it gives, and a verdict on top: "Trade directly: +4 ex (19%)."
- Rates are GGG's currency exchange for the last finished hour (average of what changed
  hands), the same download the economy page uses. Names and pictures come from poe2scout's Currency list. No new source.
- Every step has a box for the ratio the game shows right now ("25" or "1:25"). A typed
  step replaces the hour's average and says how it compares with the hour.
- The verdict is marked a close call (yellow) when the gap is under 3% and a step still
  uses the hour's average; when every step is typed it is exact. The roadmap planned to
  use the hour's lowest and highest ratio instead, but live data (2026-12-16) shows
  single wild trades: Divine to Exalted ranged from 1:5 to 1:235 around an average of
  1:222, so the range is not shown or used.
- A route is left out when one of its steps traded less than 10 times the player's amount
  in the hour (it may not fill); the page says how many were left out. A route the
  player typed into always stays.
- Only poe2scout's main Currency group (orbs) for now: other groups (runes, essences,
  omens) would cost one more request each.
- Not yet: the same check in the overlay, reading the ratio from the screen on a key
  press.
- Checked on 2026-12-16: unit tests for the route maths (`src/economy/routes.test.ts`) and
  for reading GGG's pairs (Rust, in a scratch crate); the page in a browser with sample
  data at 1100 and 520 px. The Rust command is checked on the owner's PC.
- Checklist: [EXCHANGE-TEST.md](EXCHANGE-TEST.md).

#### "List at" price result (roadmap 4d)

**Status: built, waiting for the owner's test.** Asked by the owner (2026-12-16): when
listing an item (the Set Item Price box), tell me what to ask for it. Suggestion only:
the app never notices the box by itself and never types into it (GGG rules,
[RULES.md](RULES.md)).

- Both price checks (Ctrl+D in the overlay, Ctrl+Alt+D the window) show a **List at**
  line above the listings: a whole-number price for the Set Item Price box, the same
  price in the other currency, a lower **sell fast** price (about 10% less) and, when it
  applies, **low confidence** with the reason.
- Worked out only from the listings the price check already fetched (the cheapest 10).
  No extra request to the trade site; currency values come from poe2scout's cached list.
- Listings in every currency count, converted through poe2scout's rates. Offline sellers
  are left out when at least 3 others can be bought now. Listings under half the middle
  price are skipped as price fixers or mistakes, and the line says how many.
- **List at** matches the cheapest real offer, rounded down the way players price: 1 ex
  steps under 20, 5 under 100, 10 under 1,000, then 50 and 100; whole Divine Orbs.
- New setting **List at in** (Trade page): Automatic, Exalted Orbs or Divine Orbs.
  Automatic uses whole divines when that gives at most 10% away, so 1.6 div stays
  640 ex.
- Currency (anything sold on the in-game Currency Exchange, not gems) goes by poe2scout's
  exchange price, not the listings: the owner saw "List at 1 ex" on an Incurable Hide
  that the exchange bought at 15.6 chaos (2026-12-17). Under one exalted it shows whole
  Chaos Orbs. Without an exchange price it falls back to the listings with low
  confidence and a warning.
- Low confidence when fewer than 4 listings are left to compare, or when the cheapest is
  under 70% of the next one.
- Checked on 2026-12-16: unit tests (`src/list-at.test.ts`), the overlay in a browser
  with sample data. The Rust side could not be compiled in the cloud (needs Windows
  libraries); to check on the owner's PC.
- Checklist: [LIST-AT-TEST.md](LIST-AT-TEST.md).

#### Temple planner result (roadmap 4a)

**Status: built, waiting for the owner's test.** Asked by the owner (2026-12-16): help
place Temple Console Room Cards. Rule-based, no AI (decided in the roadmap: the rules are
exact and the board is small). Nothing is read from the game or the screen.

- New page **Temple planner** (In game group): a 9 by 9 diamond the player copies from
  the Console (Path, rooms, Entrance, tiles that are not on the board), the Room Cards in
  hand, and a goal (loot and currency, experience, crafting benches, balanced).
- **Where to place them:** every legal tile is tried for every card, the whole board is
  scored again, and a small beam search finds the best tiles for the whole hand together,
  in an order that stays legal (a Dynamo before the Smithy it powers where possible).
  Each step says why: "Raises Guardhouse to Tier 2 (Barracks)", "No Generator in range
  yet". Other good tiles per card are listed under it.
- **Room names:** the cards show each room family's Tier 1 name (Guardhouse = Garrison,
  Bronzeworks = Smithy, Dynamo = Generator, Altar of Sacrifice = Sacrificial Chamber), so
  the owner's screenshot and the launch guides agree. The page uses the card names.
- All rules sit in one data file, `src/temple/rules.ts`: tier names, what upgrades what
  and how many neighbours each tier needs, Generator reach (3/4/5 tiles), forbidden
  neighbours, one Sacrificial Chamber, the goal values. Sources disagree in places, so
  every rule is listed on the page under **Rules to check in the game**.
- Temple Atlas switches: Tier 4 rooms (Transcendent Progress; Tier 4 needs are guessed
  as one more neighbour) and Efficient Arteries (+20% for rooms with four room
  neighbours).
- The board, hand and goal are kept between visits (in the app's own web storage, not in
  settings.json).
- Not yet: destabilisation risk, Medallions, vaults and reward rooms (marked as "Other
  room"). Reading the Console on a key press was added on 2026-12-24, see below.
- Checked on 2026-12-16: unit tests (`src/temple/board.test.ts`), the page in a browser.
  Rules not yet checked in the game.
- Checklist: [TEMPLE-TEST.md](TEMPLE-TEST.md).

**Reading the Temple Console (owner, 2026-12-24: "press a button and upload the rooms i have
and the medalions to the app and if possible even the layout").** Built, waiting for the
owner's test in the game.
- **No new key:** the check key (F2) with the Console open. One picture, as in RULES.md. The
  overlay shows the board as read and one good next move; the planner has the board with room
  tiers and Path shapes, the Room Cards and the Medallions.
- It replaces the planner's board, cards and Medallions. **Put back what I had** undoes it.
  Goal, Atlas switches and the Architect's placements stay as they were.
- What it cannot read is never guessed: the tile or card is named as not recognised, and the
  player sets it. Below 850 pixels of game height the tiers are left to the player.
- How: `src-tauri/src/temple_read.rs` finds the board by its tile lines, tells rooms and
  Medallions apart by the game's icons (`src-tauri/data/temple-*.png`, made by
  `scripts/build-temple-icons.mjs` from PoE2DB) and counts the strokes of the tier numeral.
  `src/temple/import.ts` turns a reading into a planner board.
- Tested only on the owner's one screenshot, at several sizes and brightnesses.
- The owner's screenshot is not in the repository (owner, 2026-12-25). The tests draw a
  console instead (`temple_drawn.rs`); after a change to the reader, also run the ignored test
  `reads_the_owners_temple` with a real picture.

**Round 2 (owner feedback 2026-12-17: "needs more work, looks ugly, should teach us").**
- **Connections:** a card may only go next to a joined tile it connects to (a Path only
  next to a Path; a Commander only next to a Garrison or a Path; a Dynamo only next to a
  Path; and so on). Rooms that touch only rooms they do not connect to are shown as "not
  joined". Upgrade rules corrected: Garrison, Armoury and Generator need both upgrader
  kinds for Tier 3; Flesh Surgeon is one tier above its Synthflesh Lab; Thaumaturge counts
  Sacrificial Chambers. More "not allowed" pairs (Garrison with a Spymaster and a
  Commander, Armoury with 2 Alchemy Labs, Garrison with 2 Synthflesh Labs). Source: a
  community planner's rule list (facts only, no code or texts copied), written for 0.4;
  PoE2 1.0 may differ.
- **Rush to Atziri goal:** Atziri's door (an edge tile, movable) and the Architect can be
  marked. The goal rewards a three-wide straight road from the Entrance to the door,
  fewer tiles to go, reaching the Architect, and spare rooms on the edges.
- **Guide:** a step-by-step tutorial on the page (how the temple works, Medallions and
  losing rooms, rushing Atziri in two runs, using the planner), in our own words from the
  two videos the owner picked (Scorpius on mechanics, GhazzyTV on the rush). The videos
  open in the browser through a fixed command (`open_guide`), which only knows those two
  links. A **Room guide** lists every card: what it joins and what raises it.
- **Look:** the board is drawn like the Console (stone wall, Entrance lower-left, Atziri's
  door upper-right, as on the owner's screenshot); rooms are coloured by wing (Barracks,
  Forge, Flesh, Arcane, Power, Special), the plan is ivory labels with step numbers, and
  pointing at a tile explains it. Wing colours are used only on the temple page.
- **Names and icons (owner, 2026-12-19):** rooms change name with their tier (Bronzeworks
  becomes Chamber of Iron at Tier 2), so the page now uses the game's own format
  everywhere: the tier's name, then "Smithy Tier 2" under it, and the card name. Each room
  family has its own line icon (drawn for OpenExile, not the game's art) and the tier as
  I, II, III, as in the game. A name field finds a room by any tier's name. Paths are drawn
  with a corridor toward each built neighbour, so they show as +, -, |, corners and Ts.
- **Tier in the game (owner bug, 2026-12-19):** on the owner's board one Dynamo sits two
  tiles from two Bronzeworks, yet the game shows one at Tier 2 and one at Tier 1; the
  planner said both Tier 2. Why is not known yet (no source says how a Generator picks the
  rooms it powers). Fix for now: point at a room and set **Tier in the game**; the planner
  then uses that tier. Generator power now counts at most once for a Smithy or Synthflesh
  Lab and twice for Golem Works (exiledb's 1.0 sheet).
- **Cause found (owner's video, 2026-12-19):** holding Alt shows power as a red line along
  the corridors, and the Path between the Dynamo and the Tier 1 Bronzeworks is straight,
  open only up and down, so it joins neither. Now: Path cards have shapes (crossing,
  straight ╱, straight ╲) and join only on open sides; Generator reach is counted in steps
  along joined tiles. The planner then gives Tier 2 and Tier 1 as the game does.
- **Sacrifice Room card (2026-12-19):** the Sacrificial Chamber grants Sacrifice Room cards
  ([fextralife](https://pathofexile2.wiki.fextralife.com/How_to_Build_Temples)): played on
  any dead end of the temple (the game lights them green; owner's screenshot), it removes
  that room or Path and raises the
  Chamber one tier. The planner offers it in the hand and plans where it can go. Not yet
  checked in game. The hand's "Path, straight" card is tried both ways round.
- **Tile details stay open (owner bug, 2026-12-19):** the details under the board followed
  the pointer, so moving down to the **Tier in the game** list picked other tiles on the
  way. Now a click keeps a tile's details open (brass ring, "Kept open ×"); the **Look**
  tool does that without changing the tile.
- **Where to place them (owner, 2026-12-19):** the steps sat far down the right column,
  so the second card of a kind looked missing. The steps now sit right under the board,
  each says what it goes next to ("Next to Dynamo and step 1"), and pointing at a step
  lights its tile.
- **Next move box (owner, 2026-12-19, "still confusing"):** above the board, one card at a
  time: "Place Chamber of Souls on the glowing tile" or "Play Sacrifice Room on the
  Guardhouse marked ✕". The tile glows on the board; **Done in the game, next card** puts
  it on the board, takes it from the hand and plans the rest again. The full list stays
  below as "All steps".

#### My listings result (roadmap 4c)

**Status: built, waiting for the owner's test.** Asked by the owner (2026-12-16): "sync
our inventory to the app". GGG gives no inventory or stash access for PoE 2 (see the
roadmap), so this is the allowed part: the items the player has listed for sale, with
today's price next to each.

- New page **My listings** (In game group): type the account name as the trade site
  shows it ("Name#1234", saved as setting `trade.account`), then **Load my listings**.
- One click = one trade site search by account (any status, most expensive first) and
  one fetch of the first 10 items. **Show 10 more** = one more fetch. **Refresh** starts
  again. Nothing on a timer, never retried (same limits as the price check, RULES.md).
- Uniques, currency and gems: compared with poe2scout's market price (cached list, no
  trade request). Stacks are compared per item.
- Rares and other gear: **Check price** on that row runs the normal price check for the
  item (one search and one fetch) and works out the List at price from other sellers'
  listings; the player's own listings are left out.
- Flag per item: **Listed too cheap** (more than 10% under today's price), **About
  right**, **Listed too high** (more than 10% over). A tally at the top counts them.
- The item text for the price check is rebuilt from the trade site's listing (it shows
  no item class, so "any base" is not offered there).
- Not yet: checking every rare with one click (would be many requests per click,
  against the rules), changing prices in the game (never: game input).
- Checked on 2026-12-16: unit tests for the flags (`src/my-listings.test.ts`) and for
  reading the trade site's answer and rebuilding item text (Rust, in a scratch crate,
  including a round trip through the price check's reader). Live check from the owner's
  PC (2026-12-16, one public seller): the account filter `trade_filters.account.input`
  with "Name#1234" works in any status, price "desc" sorts by value across currencies,
  and PoE 2 sends each modifier as an object with a "description", now read.
- Checklist: [MY-LISTINGS-TEST.md](MY-LISTINGS-TEST.md).

### 0.3 Leveling and loot

Campaign overlay, speedrun timer (local), class and ascendancy picker, selection wheel,
loot filter editor and loot scanning, master loot filter, automated filter tiers updated
hourly.

### 0.4 Screen reading

Rune rewards, ritual loot, Well of Souls. One screen capture per manual key press.

- **Runeshape Combinations prices (owner's to-do, 2026-12-16; roadmap Part 4e).** With
  the menu open, the Runeshape prices key (default F2; owner 2026-12-17, Ctrl+Alt+R is a summoning
  key in the game) takes one picture of the
  game, reads the reward lines ("3x Regal Orb", "1x Uncut Spirit Gem (Level 19)") with
  Windows' built-in text recognition and lists them in the overlay in menu order: count,
  item, total value from poe2scout (price of one times the count), the most valuable as an
  ivory label. Items poe2scout does not know show "no price". Owner's go-ahead for screen
  reading once per key press: 2026-12-16 (see RULES.md).
- How it reads: `screen.rs` takes the picture (the game's window area as on screen, our
  overlay hidden first, made smaller if larger than the text recognition takes) and reads
  each line with its box; `rewards.rs` finds "Nx Name" lines and matches names to
  poe2scout's item list, allowing one wrong letter in eight but never a different gem
  level. The Ritual Favours highlight (4f) is meant to reuse `screen.rs` and the line
  boxes.
- Limits: a game in exclusive full screen gives a black picture (the app says to use
  Windowed or Windowed Fullscreen). Windows needs English text recognition, which comes
  with English Windows; otherwise the app says how to add it. Prices list in the overlay
  panel, not beside each menu line.
- Checked in the cloud: unit tests for reading lines and matching names against the
  owner's screenshot and poe2scout's real item names (2026-12-16), and the screen module
  type-checks for Windows. Not yet tested in the game. Checklist:
  [RUNESHAPE-TEST.md](RUNESHAPE-TEST.md).
- **Ritual Favours highlight (owner's to-do, 2026-12-16; roadmap Part 4f).** With the
  Favours window open, the Favours key (default Ctrl+Alt+F) takes one picture of the game,
  finds the 12 by 10 grid (its lines, starting from the "Tribute" line that Windows' text
  recognition reads), sees which cells hold an item (their dark blue background) and names
  each item by comparing its picture with poe2scout's pictures of every Omen, An Audience
  with the King and the 120 most valuable uniques. Items worth the highlight price or more
  get an ivory frame over the game with their price; the most valuable one a thicker,
  glowing frame; cheaper named items only a small price tag. The overlay lists them most
  valuable first, with the Tribute the player has. If the mouse is over a favour, its
  description is read too, which gives its Tribute price and the value per 1,000 Tribute.
  Frames stay two minutes, or until the show/hide key or the next reading.
- **Ritual page:** every Omen, An Audience with the King and the 25 most valuable uniques
  with today's price, marked when worth the highlight price (setting, in Divine Orbs,
  default 1), and short advice on deferring and rerolling. Ranked by live price, not a
  fixed list. **Your watch list** (owner, 2026-12-17): any item picked there (search, or
  the star on a line) is always looked for and framed, marked ★, whatever its price.
- Not done: a "Ritual line" in the Ctrl+D price check. The copied item text has no Tribute
  price, so value per Tribute comes from the Favours key instead (hover, then press).
- Limits: unique pictures are matched only for uniques worth at least a tenth of the
  highlight price, so cheap uniques stay unnamed. Mirrored Omens (Dextral and Sinistral)
  that look almost the same are marked "?". The first press downloads the item pictures
  (about 170, kept on disk). Same black-picture and English text recognition limits as
  the Runeshape key.
- Checked in the cloud: the grid, the full cells and picture matching on the owner's
  screenshot (at its own size and at half size, as at 1080 pixels high), with pictures cut
  from that screenshot. poe2scout's own item pictures could not be fetched from the cloud,
  so matching real pictures is untested. Checklist: [FAVOURS-TEST.md](FAVOURS-TEST.md).

### 1.0 Builds and polish

PoB import, GGG Build Planner, compare item, crafting simulator (started early, owner
2026-12-17: [ROADMAP-ECONOMY-AI.md Part 5](ROADMAP-ECONOMY-AI.md#part-5-crafting-simulator)), whiteboard, keyboard
layout overlay and hotkey editor, UI customization, tips.

#### Skill tree planner (owner's choice, 2026-12-17)

- Owner picked: **Path of Building PoE2 as a hidden calculation engine, with our own tree
  view** in Vue. Rejected: only handing codes to an installed PoB (no planner in the app),
  our own calculator (years behind PoB), and PoB inside the Rust process (a PoB crash or
  hang would take the app down).
- The engine is PoB's own headless mode run by `luajit.exe` as a child process. Our bridge
  script (`src-tauri/pob/bridge.lua`) talks JSON lines over stdin/stdout. Tested in the
  cloud 2026-12-17 with PoB v0.26.0: starts in about 2 s, allocating a node and
  recalculating takes about 50 ms.
- PoB is **not bundled**. On first use the app downloads PoB's release files from PoB's
  GitHub (`master` branch, the same files PoB's own updater uses) into
  `%APPDATA%\io.github.eduard-lt.openexile\pob\<version>`. Only the newest passive tree is
  fetched.
- **Updates without an app update:** the app reads PoB's `manifest.xml` (version plus a
  SHA-1 per file), downloads only changed files, checks every checksum, and starts the new
  copy once (blank build, one calculation) before switching to it. The previous copy stays
  as a fallback. Auto-update can be turned off on the page.
- We ship only `luajit.exe`, `lua51.dll` (built in CI from the LuaJIT commit PoB pins, which
  supports PoB's `+=`) and `lua-utf8.dll`. PoB's own Windows runtime is not used.
- Licence: PoB is MIT (its LICENSE.md is downloaded with it; `base64.lua` inside it is LGPL
  and stays a separate file). Tree art and data belong to GGG. The page credits "Path of
  Building Community".
- Step 1 built 2026-12-17: page **Skill tree** (removed 2026-12-23, now in Settings) downloads PoB, updates it
  (setting `planner.autoUpdate`, on by default; the first download waits for a click),
  goes back to the previous copy, and tries the engine with a blank build or a pasted PoB
  code. Rust: `pob.rs` (commands), `pob_manifest.rs`, `pob_install.rs`, `pob_engine.rs`,
  `pob_code.rs`. Checklist: [SKILL-TREE-TEST.md](SKILL-TREE-TEST.md).
- Steps, each its own PR: (1) PoB download, self-update and engine helper; (2) tree view;
  (3) PoB code import and export; (4) optional AI helper tools. Study:
  [Skill tree planner study](https://claude.ai/artifact/VejPVCSisHvYpou1ARPcQT).

#### Build tracker result (owner's to-do, 2026-12-17)

- New page **Build tracker** (In game group). The player adds a guide's Build Planner file
  (`*.build`), the format GGG documents for the in-game Build Planner. Mobalytics and Maxroll
  both offer it as "Download Build File" on their PoE2 guides. Ways in: pick the file, paste
  its text, or "Look in the game's folder" (`Documents\My Games\Path of Exile 2\BuildPlanner`).
- Why the file and not the guide page: Mobalytics' terms forbid robots and data mining, both
  sites build their pages for browsers, and the file is a public, documented format. The app
  never fetches guide pages. A guide link (Mobalytics, Maxroll or poe.ninja only) can be
  stored with a build and opens in the browser.
- The page shows, for the level the player sets: skills and their supports, gear slots with
  uniques and notes, how many passive points the guide marks, and what comes later or was
  swapped out. Parts can be ticked off; builds, level and ticks are kept in localStorage
  (`openexile.builds.v1`, at most 12 builds).
- "Show in the game" copies the file into the game's Build Planner folder, so the game's own
  planner highlights the tree and gems. It never replaces a different file (adds " (2)").
- Not in the file, so not shown: full items (only unique names and notes), passive names
  (the file has internal ids; the skill tree page will name them). Gem names come from the
  ids ("SkillGemEarthquake" -> "Earthquake"). One number in `level_interval` is read as
  "from this level on"; the docs do not say. Checklist:
  [BUILD-TRACKER-TEST.md](BUILD-TRACKER-TEST.md).
- Later, if wanted: PoB codes (both sites offer them; they carry full items), level read
  from the game log (needs a RULES.md decision), names for the other ascendancy ids.

#### Build lab (owner asked 2026-12-18)

- Goal (owner): plan **full builds**: import from Maxroll and Mobalytics, tweak them or start
  from nothing, keep versions like git, use Path of Building's numbers, and let an optional
  AI suggest and test better options. Plan:
  [Build lab plan](https://claude.ai/artifact/8qMzzcxZheFXWqe2drJc6f).
- Rule: **Path of Building does the maths, the app's explorer does the brute-force trying,
  the AI picks what to try and explains.** The AI never guesses numbers.
- Steps, each its own PR: (1) build library with versions, branches and compare, imports
  from PoB codes, share links and guide files; (2) PoB scores and gem editing on every
  version; (3) explorer: goal plus limits, ranks next passives, support gems, ascendancies;
  (4) OpenExile as an MCP server for Claude Desktop, Claude Code, Codex, opencode, pi;
  (5) AI chat in the app with the player's key; (6) own character, prices in the goal.
- Known limit, estimated by OpenExile since 2026-12-23 (checked 2026-12-18, PoB PoE2 commit 1871953): PoB does not score Impale
  (`CalcOffence.lua` sets the chance to 0); Poison is scored. The lab shows lines PoB
  cannot model (item mods it does not parse, unknown gems) next to the numbers.
- Step 1 built 2026-12-18: page **Build lab** (Builds group). Each build is a folder in
  `%APPDATA%\io.github.eduard-lt.openexile\builds\<id>`: `build.json` (history) and
  `versions\<id>.xml` (one PoB build per version). History rules in `src/lab/history.ts`:
  a version has a parent, a branch, a note and a summary (passives, skills, items by name,
  PoB stats); "Make this the main build" adds the branch's build as a new version on main
  (builds are not mixed line by line). Guide files become PoB builds in the engine
  (`bridge.lua` `from_planner`: `.build` passive ids are PoB's `stringId`, ascendancy ids
  such as `Warrior1` are PoB's `internalId`); one version per level the player lists.
  Rare gear is not in guide files. Checklist: [BUILD-LAB-TEST.md](BUILD-LAB-TEST.md).
- Step 3 built 2026-12-18 (before step 2; owner asked to go on): **Explorer** on the Build
  lab page. Goal = one stat (main skill DPS, Full DPS, effective life, life) plus limits
  (keep fire/cold/lightning at 75% or where they are; keep life). It uses PoB's own
  "what if" calculator (`calcsTab:GetMiscCalculator`, the one behind PoB's passive power
  heatmap and its gem list sorted by DPS). Passives: greedy plan, each round scores every
  reachable passive up to 3 points away (whole path counted), takes the best gain per point,
  repeats until the points are spent. Supports: every support that can support the main skill
  (`calcLib.canGrantedEffectSupportActiveSkill`, one per gem family) in each support slot.
  Results save as a new version on the branch or on a new "explorer" branch. Cloud timing
  (PoB 0.26.0): a 40-point plan in about 5 s, 466 support swaps in about 2 s; a swap's
  predicted DPS matched the build after applying it. Lineage supports are marked as rare.
- Step 2 built 2026-12-18: **Edit** on the Build lab page: level, main skill, remove a gem,
  add a support that fits (one per gem family), find a passive by name and take it (with
  the points on the way) or remove it; live numbers; saved as one version. Items stay in
  Path of Building (paste a new code). Explorer also plans the **ascendancy** points left and
  **moves spent points** (takes back the weakest passives, spends the points again, keeps
  the move only if the goal improves).
- Step 4 built 2026-12-18: **Connect an AI** on the Build lab page. Off by default. An MCP
  server ("Streamable HTTP", JSON replies only) on `127.0.0.1`, port 39217 by default,
  with a random secret token; requests with an `Origin` header (web pages) or a Host other
  than this PC are refused. Tools: list_builds, get_build, compare_versions, explore,
  try_changes, fitting_supports, search_passives, save_proposal. The tools run in the main
  window with the lab's own code (`src/lab/mcp-tools.ts`), one call at a time; they wait
  while the player is editing a version. An AI can only add a version, by default on a new
  "ai" branch, marked "proposed by an AI"; it cannot delete or switch the player's branch.
  Setup snippets for Claude Code (`claude mcp add --transport http`), Claude Desktop
  (`mcp-remote`) and other apps. Checked in the cloud with the official MCP TypeScript SDK
  and mcp-remote against the protocol code.
- Rework (owner asked 2026-12-22: the page was hard to use). Four changes, each tested by the
  owner before the next: (1) Overview page and correct numbers; (2) build cards, variants,
  duplicate, rename, save fixes; (3) explorer that protects chosen defences and Spirit;
  (4) point counts and weapon set colours on the tree, preview of what a save changes.
- Rework 1 built 2026-12-22: opening a build shows **Overview**, with Improve, History and
  Manage as tabs. "Branch" is called **variant** on the page. Decisions:
  - **Main skill damage** (`MainDamage` in `bridge.lua`) replaces PoB's CombinedDPS as the
    damage number and the explorer's goal. PoB rates some skills per use (`showAverage`,
    such as Viper Strike); CombinedDPS is then one average hit without poison, so the
    explorer improved the wrong thing. MainDamage is hits plus damage over time per second,
    or the damage of one use for a per-use skill without damage over time.
  - Every skill is calculated in turn (`pob_numbers`, about 4 s for 18 skills) and stored
    with the version. Versions saved earlier are worked out again when the build is opened.
  - Spirit **needed** is Spirit minus what PoB says is left, because PoB caps "reserved" at
    what the character has. Skills can be turned off, also ones granted by items.
  - Full DPS is "not set up" when no skill is ticked for it in PoB, never 0.
  - Item lines PoB skips are shown by the numbers they may change. That is a guess from the
    wording, so the page says "may".
  - The page, its refresh and the AI tools share one queue for the engine
    (`src/lab/engine-queue.ts`). A draft is not saved over a newer version of its variant.
- **Redesign (owner approved 2026-12-23)**: the owner rejected rework 1 (no flow, forms and
  settings instead of a build). Plan with a clickable prototype:
  [Builds redesign plan](https://claude.ai/artifact/DimAL11c9xhCJsK6UHJcsx). It replaces
  rework parts 2 to 4. Four parts, each tested by the owner before the next: (1) build page
  and history; (2) passive tree, engine settings move to Settings; (3) improvements in place
  with protected stats; (4) guided crafting in three steps. Decisions: no Skill tree page in
  the menu once part 2 is done; every change is saved by itself; the Guide tracker stays and
  gets "Open as a build"; the AI connection is set up in Settings.
- Redesign part 1 built 2026-12-23. The menu says **My builds** and **Guide tracker**.
  - No edit mode, drafts or Save. A change goes through the engine (0.7 to 1 s) and becomes a
    step. Changing the newest step continues the branch; changing an older one starts a new
    branch (`src/lab/steps.ts`). Steps in a row on the same thing are shown folded.
  - Back to calling a line of steps a **branch**, not a variant.
  - Overview, Improve, History, Manage and the editor are gone as places. Gear and skills,
    Passive tree and All stats are the tabs; the history is always there. The explorer sits
    on the main skill (supports) and under the tree (passives) until part 3.
  - `build.json` is file version 2: steps share their passives, skills and items through a
    pool (`src/lab/pack.ts`), about 2 KB per step plus one 55 KB XML file. The file as it was
    is kept once as `build.old-format.json`.
  - History changes do not wait for the engine. Working out every skill goes one skill at a
    time and stops when the player changes something.
  - **Points** are counted as PoB does: a point for weapon set I also buys one for set II, and
    campaign rewards are free. "Move spent points" used to refund campaign rewards and count
    weapon set points twice, so it spent points the player does not have; fixed. The limit is
    what PoB allows for the level or what the first step already had, whichever is more. A
    step above it says "Not possible in game".
- Redesign part 2 built 2026-12-23: the **Passive tree** tab and no Skill tree page.
  - Pointing at a passive marks the path, or what goes when it is taken back, and says the
    points and whether the character has them. One click does it and saves a step.
  - The engine sends every path with the character (`treePaths` in `bridge.lua`);
    `src/lab/tree.ts` works out the cost before the click, and the click sends the path that
    was shown. `scripts/test-character.mjs` makes random clicks and compares.
  - Points go to normal, weapon set I or weapon set II. Passives on the way get the attribute
    the player picks; the start value is what the build has most, also for suggestions and the
    AI (it was always Strength).
  - The tree marks what changed since the step it is compared with. Jewels are shown in their
    sockets but cannot be changed yet.
  - Path of Building's download, updates and going back are in **Settings**, and on My builds
    while there is no copy. The check for a newer version runs when My builds first opens. An
    update no longer replaces the engine in the middle of a calculation.
- Corrections to Path of Building from the owner's game (2026-12-23): the Withering Presence of
  Cospri's Will costs no Spirit, only its supports do (tested in game: 18 with Clarity II, 131 of 159 in
  total). An imported character lists it among its own skills, so Path of Building's second
  copy is hidden (`FREE_SKILL_ITEMS` in `bridge.lua`; add an item only when it
  was seen in game). Saved numbers are worked out again when `RULES` goes up. Skipped item
  lines are only called missing when they concern the main skill; the others say why not.
  Corrupted Blood from weapons stays missing until Path of Building models it.
- Redesign part 3 built 2026-12-23, "Damage you can trust". Path of Building has no Path of
  Exile 2 Impale, so `bridge.lua` estimates it and the app always says so.
  - Rules used (from poe2db and guides, not yet checked in game): an Impale stores 30% of the
    hit's physical damage before mitigation, a target holds 20, each hit takes out one, the
    strongest first, and a hit that can Impale takes none out. `fightDamage` compares how many go in and
    out per second in a steady fight.
  - Impale magnitude, extra extraction, the limit, "per Impale on target", "with Ambushing
    Skills" and "in the past 8 seconds" lines are read before the tree loads, so searches
    value them. The recent ones count as always active while the build can do them.
  - New numbers: `FightDamage` (per second, with Impale and the second skill) and
    `ImpaleDamage`. Improvement searches and the AI use `FightDamage` by default.
  - The fight choices (second skill, its share of the time, from Stealth, enemy armour fully
    broken) are saved in the build. Poison, bleed and ignite keep going while the second skill
    is used, as far as the applied stacks and their duration allow. Two steps with different choices or assumptions are marked as not comparable.
  - The AI sees every passive line as counted, estimated or not counted, and is told that
    "not counted" does not mean weak.
  - Whispers of the Damned (owner, 2026-12-23): attacks it empowers gain Chaos damage; the
    skill is worked out a second time with that, and the difference counts for the empowered
    part of the attacks. One attack per 10 Power (boss 20, each echo at half), used whenever
    ready. The strongest poisons count, so few empowered attacks can carry the poison.
    Damage shared between linked enemies is left out.
  - Left out: Corrupted Blood, poison from Impale damage, "per Necrotic Poison" and
    "per Impale extracted" lines, because their rules are unclear.
  - Open, for the owner to see in game: whether the off hand of one Viper Strike takes out the
    Impales of the main hand, and whether "Surpassing chance" takes out more than one per hit.
- Added 2026-12-24 (owner asked whether an AI can get all this information): the AI also
  reads the rest of the app. `list_mechanics`, `get_mechanic` and `mechanic_helper` give the
  facts and the tool of every Mechanics tab, with their doubts; `get_player_state` what the
  player ticked; `get_temple` the Temple board and the next moves; `find_modifiers` and
  `craft_odds` the crafting simulator; `item_prices` prices already saved on the PC (it never
  asks a source, see RULES.md). All read-only, in `src/ai/`, and they need no Path of
  Building. A new mechanic in `src/mechanics/list.ts` is offered by itself; its tool needs an
  entry in `HELPERS` (`src/ai/mechanics.ts`), and a test fails until it has one. Left out:
  personal notes and the copied item. Not tried with an AI app on the owner's PC yet.
- Restored 2026-12-25: the redesign above was only on the owner's PC, so the test build of
  2026-12-24 went back to the older Build lab. It is now part of the shared code.
- Later: AI chat inside the app with the player's own key (step 5), then step 6.

### Later (needs a server or more research)

Community crafts (browse, search, rate, import, replay), service board, speedrun
leaderboard, currency flipping, hideout sharing.

Optional AI, off by default, any provider the player picks (MCP tools for AI apps, or
in-app chat with the player's own key), Path of Building engine for build maths, LAYA as
research: [ROADMAP-ECONOMY-AI.md](ROADMAP-ECONOMY-AI.md) (owner, 2026-12-16).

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
- Code-sign the installer (yearly cost), or stay unsigned with SmartScreen warnings?
- Automatic app updates: when, and with which signing key setup?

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
