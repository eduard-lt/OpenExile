# Check key and overlay place test

For the merged **check key** (default **F2**) and the overlay that now sits next to
the game panel it is about. Back up
`%APPDATA%\io.github.eduard-lt.openexile\settings.json` first and put it back after.

## Keys

- [ ] Start the app with your old settings. The check key is now **F2** (it was Ctrl+D).
      Your F2 Runeshape key was folded into it, since F2 now does Runeshape too.
- [ ] Still in the old settings: On the Hotkeys page, Ctrl+Alt+D, Ctrl+Alt+R
      and Ctrl+Alt+F are now empty if they were still at their old defaults. A key you
      chose yourself (such as F2 for Runeshape) is still there.
- [ ] The overlay's key list is shorter and shows "Check (item or menu)" style help.

## Items

- [ ] Open the inventory. Hover an item and press **F2**. The price check shows just
      left of the inventory panel, near its top, not in the far corner.
- [ ] Open the stash. Hover an item in it and press **F2**. The price check shows just
      right of the stash panel.
- [ ] Press **F2** again without moving the mouse. The price check you can click
      opens on the same side, next to the panel; modifiers can be turned on and off.
- [ ] Press **F2** a third time: the clickable check closes and the game gets the
      focus back. Esc does the same.

## Menus (mouse on empty space, not on an item)

- [ ] Open **Runeshape Combinations**, put the mouse on an empty part of the menu, press
      **F2**. The reward prices show to the right of the menu (or to its left when
      there is no room). Note how long it takes: about one second is expected, since the
      key first waits to see that no item was copied.
- [ ] Open the **Ritual Favours** window, mouse off the items, press **F2**. The frames
      show over the grid and the list sits next to the grid.
- [ ] In Ritual Favours, hover an item and press **F2**: that one item is price checked
      instead (hovering an item always wins).
- [ ] Press **F2** again while the Runeshape prices or the Favours list are shown:
      they close (and the frames go). Press again: they come back with a fresh reading.
- [ ] If you kept your own Runeshape key (F2) or Favours key: the same key again closes
      what it showed.
- [ ] With nothing open and no item hovered, **F2** opens the quick menu (see
      [SMART-KEY-TEST.md](SMART-KEY-TEST.md)).

## Icon

- [ ] The overlay header shows the app icon (your mask icon), not the old white shape.
- [ ] The title bar, tray and taskbar show it too (this branch now includes PRs 14 and 17).

## Size, price tags and key list (2026-12-17 round 2)

- [ ] At 1080p the overlay is smaller than before (about 80 %); at 1440p about the same
      size as before. Text stays readable.
- [ ] Runeshape: the overlay is a slim column of prices right of the menu, each price at
      the height of its reward line, the most valuable as an ivory label.
- [ ] The overlay's key list shows only the check key (and your own Runeshape or Favours
      key if set) plus **`** for all keys. Press **`**: every hotkey is listed. Press **`**
      again: the short list.
- [ ] Your check key is still Ctrl+Z if you set it yourself. To use F2 for everything,
      set the check key to F2 on the Hotkeys page and clear the Runeshape key.
