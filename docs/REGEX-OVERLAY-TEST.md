# Saved searches overlay test

For the preset list over the game (0.1 step 3, last piece). Start the app as usual. On
the builder pages in the main window, save at least two waystone presets and one tablet
or vendor preset. Play in windowed or windowed fullscreen.

Write down anything that looks wrong. Screenshots are fine.

## 1. Opening and closing

- [ ] In game, press **F8**. A small list "Saved searches" appears in the middle of the
      game, grouped by item (Waystones, Tablets, Relics, Campaign, Vendor), names in
      alphabetical order.
- [ ] Press **F8** again. The list closes and you can play right away: movement, skills
      and chat work without clicking the game first.
- [ ] Open it, press **Esc**. The list closes and the game's own Esc menu does **not**
      open.
- [ ] Open it, click somewhere in the game outside the list. The list closes within a
      moment, and the click does not do anything strange in game.
- [ ] Open it, Alt+Tab to another program. The list closes. F8 in that program does
      nothing (the key works normally there).
- [ ] With the status overlay on (F6), open the list: the status overlay stays visible.

## 2. Picking a search

- [ ] Open the stash, open the list, click a waystone preset. The list closes.
- [ ] Click the stash "Highlight Items" box and press **Ctrl+V**. The search is the one
      you saved, and the same waystones light up as with the main window's Copy.
- [ ] The app typed nothing into the game by itself: the box stayed empty until Ctrl+V.
- [ ] Open the list, press **Enter** (picks the first search) or **Tab** to another one
      and Enter. Same result as clicking.
- [ ] Try a vendor search in a vendor window.

## 3. Empty and long lists

- [ ] Delete all presets in the main window, press F8 in game. The list says there are no
      saved searches and to save presets in the main window.
- [ ] Save ten or more presets. The list grows, stops at most of the game's height and
      scrolls.

## 4. Focus and frame rate

- [ ] While the list is open, does the game pause, mute, or drop to a lower frame rate
      (some games do when they lose focus)? Note what happens.
- [ ] With the list closed, frame rate is the same as before this version (about 128 fps
      in the earlier measurement with the status overlay shown).
- [ ] The mouse cursor works on the list and is back to the game's cursor after closing.

## 5. Settings

- [ ] **Hotkeys** page: "Saved searches" shows F8. Change it to another key; the new key opens
      the list and F8 no longer does.
- [ ] The status overlay's key line lists the saved searches key.
