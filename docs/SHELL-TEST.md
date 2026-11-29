# App shell: test checklist

0.1 build order, step 2. About 10 minutes.

Run `src-tauri\target\release\openexile.exe`. Quit any older copy first.

## Main window and tray

- [ ] The main window opens, with the GGG notice at the bottom
- [ ] Closing it leaves a tray icon; clicking the icon opens it again
- [ ] Right-click on the tray icon: "Open OpenExile" and "Quit" both work
- [ ] Starting the exe a second time only brings up the window that is already running
- [ ] "Start with only the tray icon": quit, start again, no window appears
- [ ] With "Closing this window keeps OpenExile running" off, closing the window quits

## Hotkey editor

- [ ] Click a hotkey and press new keys: the button shows them
- [ ] Esc cancels, Backspace removes the hotkey
- [ ] Giving two actions the same keys is refused with a message
- [ ] Your changes are still there after quitting and starting again

## In the game

The overlay now starts **hidden**. Hotkeys work only while the game is active.

- [ ] F6 shows the panel; it lists your current hotkeys
- [ ] F7 on an item shows its text, and your previous clipboard comes back
- [ ] A hotkey you changed works in game, and the old one no longer does
- [ ] A hotkey with Ctrl or Shift for "Copy hovered item" still copies the item
- [ ] Outside the game, F6 and F7 do their normal job in other programs
- [ ] Hide the overlay, Alt+Tab out, press F7, return: the overlay stays hidden
- [ ] Alt+Tab with the overlay shown: it disappears and comes back with the game

## Still open from the overlay test

See [OVERLAY-TEST.md](OVERLAY-TEST.md): click-through, focus, second monitor, display
scaling, and restoring copied images or files.
