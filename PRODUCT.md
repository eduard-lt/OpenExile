# Product

<!-- impeccable:product-schema 1 -->

Inferred from docs/PLAN.md, docs/RULES.md and the owner's redesign request (2026-12-16).
Facts marked *(inferred)* were not confirmed by the owner in an interview.

## Platform

web

Desktop app: Tauri 2 webview windows on Windows 10/11 (WebView2). One main window and
small overlay windows drawn over Path of Exile 2.

## Users

Path of Exile 2 players on Windows who want free helpers next to the game. Two scenes:

- **Mid-game:** the game is fullscreen (windowed fullscreen), the player is mapping or
  trading and presses a hotkey. They glance at an overlay for one or two seconds, or click
  once, and go back to playing. Hands are on keyboard and mouse; attention is on the game.
- **Between sessions:** the player has the main window open on a second monitor or
  alt-tabbed, building searches, writing notes, saving links and choosing hotkeys. The
  window may be small (480 px wide) or maximized. *(inferred)*

## Product Purpose

Give the help that paid all-in-one PoE2 tools sell, for free, in one app, built in the open.
Success: a player sets it up once, then uses it from hotkeys without thinking about it.

## Positioning

Free and open source (GPL-3.0), no login, no server, no paid tier. Follows GGG's tool rules
strictly: one action per key press, nothing automatic. Written from scratch (clean room).

## Operating Context

- Overlays sit over a busy, dark, high-contrast game scene and must not cost frame rate.
  Most overlays are click-through and never take focus; the saved-searches list is the one
  that takes clicks and keys.
- Overlay windows are sized exactly to their panel, so anything drawn outside the panel's
  box (outer shadows, glows) is cut off.
- The main window is resizable from 480 x 480 up to full screen.

## Capabilities and Constraints

0.1 features: search builders (waystones, tablets, relics, campaign, vendor) with presets,
saved-searches overlay, item copy overlay, item trade search (API and link modes),
favorites, notes with an in-game notes overlay, stash tab scroll and scroll click, custom
hotkeys, tray. Roadmap adds price check, economy, leveling, loot filters, screen reading
and builds (docs/PLAN.md), so the UI needs reusable patterns for those.

Constraints: Vue 3 + TypeScript, no UI framework, no external network fonts (CSP is
`default-src 'self'`), Windows first. Search text in the game is limited to 250 characters.

## Brand Commitments

- Name: OpenExile. Plain, honest voice; explains what each feature does to the game and
  the clipboard.
- Must show: "This product isn't affiliated with or endorsed by Grinding Gear Games in any
  way." No GGG logos, no official look, nothing copied from other tools' layouts or artwork
  (docs/RULES.md).

## Evidence on Hand

Real data files for modifiers (src/data/*.json, from RePoE). No screenshots, testimonials
or user numbers; do not invent any.

## Product Principles

1. The game comes first: overlays are glanceable, small and never steal focus unless asked.
2. Say exactly what happens: every control names what it sends to the game, the clipboard
   or the internet.
3. Set up once, use from hotkeys: the main window is for preparing, overlays for playing.
4. Free means complete: no feature looks locked, teased or second-class.

## Accessibility & Inclusion

Keyboard-only use of the main window and the saved-searches overlay. Text readable over
bright game scenes. Respect Windows contrast and reduced-motion settings. *(inferred)*
