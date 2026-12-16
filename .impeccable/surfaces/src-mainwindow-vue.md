---
version: 1
slug: "src-mainwindow-vue"
primary_target: "src/MainWindow.vue"
related_targets: ["src/Overlay.vue","src/NotesOverlay.vue","src/PresetList.vue"]
---

# Surface brief: OpenExile app shell, pages and overlays

Scope: main window (every page) and the three overlays (status/item, notes, saved searches).
Mode: operate. Audience and job: see PRODUCT.md. Constraints: overlay windows are sized to
their panel (no outer shadows), no backdrop blur over the game, system fonts only (CSP),
480 px minimum window width. Open decision: owner may pick another look on the decision card.

## Direction contract

THESIS: A collector's cabinet, not a gamer HUD. The UI is dark walnut drawers; whatever the
player has chosen becomes an ivory catalog label. Refuses gold-on-black gothic and the grey
dashboard with one neon accent.

OWN-WORLD: Walnut-black ground (tinted warm, never neutral grey), a deeper rail, raised
drawer panels; ivory label stock with iron-gall ink text; carmine curator's ink for avoid and
errors; a little brass only for focus and keycap rims. Segoe UI Variable for everything,
Cascadia Mono only for search strings and item text, tabular figures for counts.

STORY: The player opens a drawer (sidebar), marks what they want, watches their search label
fill in, copies or saves it, then uses it from a hotkey in game. Overlays are small labelled
cards over the game that say what just happened.

FIRST VIEWPORT: Left rail with grouped drawers (Searches, Tools, App) and the GGG notice at its
foot; builder page with the modifier list left and a sticky label panel right holding the
search label, character count as catalog number, Copy as the primary action and presets.
Under 760 px the rail becomes a top bar with a drawer menu and the label panel sticks on top.

FORM: Operate shell with sidebar navigation, candidate 3 of 7 (specimen cabinet), seed:522b0a48b53c9f48

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
