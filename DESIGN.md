---
name: OpenExile
description: A collector's cabinet for Path of Exile 2 helpers. Walnut drawers; what you chose becomes an ivory label.
colors:
  wood-0: "#0f0c0a"
  wood-1: "#17130f"
  wood-2: "#201a15"
  wood-3: "#2a231c"
  wood-4: "#352c23"
  grain: "#3a3027"
  grain-strong: "#54473a"
  text: "#ede4d3"
  text-2: "#b3a58f"
  text-3: "#958870"
  label: "#eee5cf"
  label-hover: "#f6efdd"
  label-edge: "#c9bb9b"
  ink: "#1c1712"
  ink-2: "#5b4e3d"
  brass: "#c8a25e"
  avoid: "#e07a62"
  avoid-fill: "#3a1a15"
  avoid-edge: "#a8483a"
  warn: "#e0a54a"
  warn-fill: "#33250f"
  ok: "#8fbf7a"
  ok-fill: "#1d2a17"
  rarity-normal: "#d9d4c7"
  rarity-magic: "#8f9cff"
  rarity-rare: "#e9d66b"
  rarity-unique: "#d58a4b"
  rarity-gem: "#4fc1ae"
  rarity-currency: "#cdbd92"
typography:
  page-title:
    fontFamily: "Segoe UI Variable Display, Segoe UI, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.2
  group-title:
    fontFamily: "Segoe UI Variable Text, Segoe UI, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.3
  body:
    fontFamily: "Segoe UI Variable Text, Segoe UI, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.45
    fontFeature: "tnum"
  help:
    fontFamily: "Segoe UI Variable Text, Segoe UI, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.45
  caption:
    fontFamily: "Segoe UI Variable Text, Segoe UI, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.4
  search-text:
    fontFamily: "Cascadia Mono, Consolas, ui-monospace, monospace"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  sm: "5px"
  md: "8px"
  lg: "12px"
spacing:
  s1: "4px"
  s2: "8px"
  s3: "12px"
  s4: "16px"
  s5: "24px"
  s6: "32px"
  s7: "48px"
components:
  button:
    backgroundColor: "{colors.wood-3}"
    textColor: "{colors.text}"
    rounded: "{rounded.sm}"
    padding: "0 12px"
    height: "32px"
  button-primary:
    backgroundColor: "{colors.label}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "0 12px"
    height: "32px"
  button-danger:
    backgroundColor: "{colors.avoid-fill}"
    textColor: "{colors.avoid}"
    rounded: "{rounded.sm}"
    height: "28px"
  input:
    backgroundColor: "{colors.wood-0}"
    textColor: "{colors.text}"
    rounded: "{rounded.sm}"
    padding: "0 12px"
    height: "32px"
  nav-item-current:
    backgroundColor: "{colors.label}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    height: "32px"
  search-label:
    backgroundColor: "{colors.label}"
    textColor: "{colors.ink}"
    typography: "{typography.search-text}"
    rounded: "{rounded.md}"
  keycap:
    backgroundColor: "{colors.label}"
    textColor: "{colors.ink}"
    typography: "{typography.caption}"
    rounded: "{rounded.sm}"
  group:
    backgroundColor: "{colors.wood-2}"
    rounded: "{rounded.md}"
  overlay-panel:
    backgroundColor: "{colors.wood-0}"
    textColor: "{colors.text}"
    rounded: "{rounded.lg}"
---

# Design System: OpenExile

## Overview

A collector's cabinet, not a gamer HUD. The main window is a set of walnut drawers (the
pages); whatever the player has chosen is lifted out as an **ivory label** with dark ink:
the open page in the rail, a wanted modifier, the finished search text, hotkeys drawn as
keycaps, the note shown in game. Everything else stays quiet and dark, so the labels are
what the eye finds first, in the window and over the game.

It refuses the two looks most game tools land on: gold ornament on black, and a grey
dashboard with one neon accent. It is a working tool first (Operate mode): standard
navigation, standard controls, the look lives only in colour, type, density and the label.

Physical scene: players use the main window at a desk, often at night, next to a dark game;
overlays sit over a busy, bright game scene. Hence a dark, warm ground and high-contrast
labels. Product truth lives in [PRODUCT.md](PRODUCT.md).

Preview every window and every component without the game: see [design/README.md](design/README.md).

## Colors

Restrained, with one committed move. Walnut neutrals (warm, never neutral grey) carry the
shell; the ivory label carries selection and the one primary action per view.

### Named Rules

- **The Label Rule.** Ivory (`label` with `ink` text) means "this is chosen" or "this is the
  thing to take with you". Never use it for decoration, headings or inactive states.
- **One colour, one meaning.** `avoid` (carmine ink) is for avoided modifiers, errors and the
  second click of a delete. `warn` is for something to check. `ok` is for done or on. Brass
  is only for keyboard focus and the copy stamp.
- **Price movement** (owner, 2026-12-16): on the Economy page, a rising price is `ok`
  green and a falling one `avoid` red, in the change columns and the filled trend lines.
  Nowhere else.
- **Wing colours only on the temple.** The Temple planner colours rooms by wing (Barracks,
  Forge, Flesh, Arcane, Power, Special), so a busy board reads as neighbourhoods. These
  muted hues live in `TemplePage.vue`, and `TemplePicture.vue` repeats them; they are used nowhere else.
- **Good and bad runes** (2026-12-24): on the Expedition page, `ok` marks a rune worth
  passing on and `avoid` one to keep out, on the dig site and in the rune lanes. The marks
  also differ in shape (dot and diamond), so colour is never the only sign.
- **Take, careful, avoid** (proposal, 2026-12-24): on the Trial tabs, `ok` marks a choice that
  hardly hurts and `avoid` one to stay away from, with a dot, a bar and a diamond as the second
  sign. The best choice on offer is an ivory label.
- **Mechanic colours only in pictures** (proposal, 2026-12-24). Each mechanic has one muted
  hue in `src/mechanics/list.ts`, used for its own drawings and the ground behind them, so a
  player finds it at a glance. Never for text, buttons or states. Every hue is at least
  3.6:1 on its ground.
- **Shard colours only in the Delirium picture** (proposal, 2026-12-24): purple, orange and red
  copy the game's own shards, always with the words beside them.
- **Rarity colours only on items.** They copy the game's convention so players read items at
  a glance; never use them for UI state.
- Contrast (checked): `text` on `wood-1` 14.6:1, `text-2` 7.7:1, `text-3` 5.3:1 (4.95:1 on
  `wood-2`); `ink` on `label` 14.2:1, `ink-2` 6.4:1; `avoid` on `wood-1` 6.3:1. Do not put
  `text-3` on `wood-3` (4.4:1).

## Typography

System faces only: the app may not load fonts from the internet, and Windows 11 ships
Segoe UI Variable, a strong UI face. One family for everything; Cascadia Mono only for text
the player pastes into the game (search strings) and item text. Fixed rem sizes with a
small 1.15 to 1.25 step, no fluid type. All numbers use even-width figures, so counts like
143 / 250 do not jump.

### Hierarchy

Page title 20 > group title 16 > body 14 > help 13 > caption 12. Help text explains what a
control does to the game, the clipboard or the internet, in plain words.

## Layout

- **Main window:** 480 px to full screen. At 760 px and wider, a 224 px rail on the left
  lists pages in groups (Trade, Builds, Search builders, Quick tools, App), with the GGG notice at its
  foot. Narrower, a top bar holds the brand and a page menu button; the notice moves to the
  bottom of each page.
- **Pages** use container queries, not the window size: a builder page splits into list and
  result at 760 px of its own width; the notes page shows its list beside the editor at
  640 px.
- **Rhythm:** 4 px steps. More space above a group than inside it.

## Elevation & Depth

Flat. Depth comes from the wood steps (`wood-0` rail, `wood-1` page, `wood-2` group,
`wood-3` control), not from shadows. Two exceptions: the narrow-window page menu and the
sticky search label get a soft shadow so content can pass under them. Overlays never have
outer shadows (their window is cut to the panel) and never blur the game.

## Shapes

Small, even radii: 5 px controls, 8 px groups and labels, 12 px overlay panels.

## Components

All in `src/ui/`. Plain elements with classes for controls (`controls.css`), Vue components
for anything with behaviour. The gallery shows each one in its states.

| Component | Use it for |
|---|---|
| `AppShell` | The main window frame. Add a page to `groups` in `MainWindow.vue`. A page with `children` gets a list that opens and closes; pinned children and the open one always show. |
| `TitleBar` | The main window's own title bar (walnut, never the Windows accent colour), with minimize, maximize and close. Empty parts drag the window. |
| `AppMark` | The app icon (`src/assets/app-icon/`, master `design/icon/icon-1024.png`), the same artwork as the installer and tray icon. Do not redraw it. |
| `PageHeader` | Top of every page: title, one or two sentences, actions on the right. |
| `Group` + `Row` | Settings and lists: a titled drawer, rows of "what it is / its control". |
| `BuilderLayout` | Pages that build something from many choices, with the result kept in view. |
| `SearchLabel` | The signature: the text to take into the game, its length, Copy. |
| `ChoiceToggle` | Want / Avoid style choices, at most one pressed. |
| `Toggle` | On/off settings (a real checkbox with `role="switch"`). |
| `HotkeyField`, `Keys` | Recording a hotkey; showing one as keycaps. |
| `FilterField` | Narrowing a long list as you type. |
| `Notice`, `EmptyState` | App state messages; what an empty list will hold and the first step. |
| `ConfirmButton` | Deleting in two clicks. |
| `Icon` | Line icons drawn for the app, 16 px grid, 1.5 px stroke. |
| `PinButton` | Keeping a page in the rail. Outline when off, filled when on; on lists it shows when the row is pointed at or already pinned. |
| `MechanicPage` (`src/mechanics/`) | Every mechanic tab: strip of mechanics, picture, do this, tool, worth money, patch and doubts. |
| `MechanicArt` (`src/mechanics/`) | Our own two-tone pictures from `glyphs.ts`, on a 32 px grid. A mechanic's picture is one thing you can name (bomb, hand, wolf), readable at 20 px, never an abstract sign. |
| `OverlayPanel` | Every window over the game: fixed width, reports its size. |
| `ItemCard` | A copied item laid out by rarity and blocks (for 0.2 price check). |

**Adding an overlay:** a new HTML entry that imports `tokens.css` and `overlay.css`, a page
wrapped in `OverlayPanel` with its own size command, and a fixed width. Click-through
overlays show information only; an overlay that takes clicks must also work with the
keyboard (Esc closes, arrows and Enter pick), like the saved-searches list.

## Do's and Don'ts

- Do keep one primary (ivory) button per view.
- Do say in help text what a control sends to the game, the clipboard or the internet.
- Do show empty states that teach the next step.
- Do test new pages at 480 px and at full width.
- Don't use glyphs or emoji as icons; add a line icon to `Icon.vue`.
- Don't add outer shadows, blur or animation to overlays; they sit over a game.
- Don't use ivory or brass for decoration, or rarity colours outside items.
- Don't open a modal for a task that fits inline.
- Don't copy another tool's layout, artwork or texts (docs/RULES.md).
