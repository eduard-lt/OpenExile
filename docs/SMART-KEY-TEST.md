# Smart check key test

One key (**F2** by default) that picks the help from what you point at. Back up
`%APPDATA%\io.github.eduard-lt.openexile\settings.json` first and put it back after.

## Items

- [ ] A rare, a unique and a gem: **F2** shows the price check as before. A second press
      opens the one you can click, a third closes it.
- [ ] A currency item: the exchange price is on top, the trade site's listings under it.
- [ ] A currency item nobody lists on the trade site: the exchange price still shows.

## Waystones, tablets and relics

Save a search on the Waystones page with one avoided and one wanted modifier first.

- [ ] A waystone with the avoided modifier: **Avoid**, and it names the modifier.
- [ ] A waystone with the wanted modifier and not the avoided one: **Fits**.
- [ ] A waystone with neither: **Not wanted**.
- [ ] An unidentified waystone: **Check it**, never **Fits**.
- [ ] Any **Check it** with "Could not match": note the line. It means the app reads that
      modifier differently from the game, and I need the exact text.
- [ ] A waystone with a desecrated modifier: it is judged like the others, or says
      **Check it**.
- [ ] A tablet with "2 additional" of something you want: **Fits**.
- [ ] The same with a tablet and a relic. With no saved search of that kind, one line says
      where to make one.

## Quick menu (nothing under the mouse, no menu the app knows)

- [ ] Stand in your hideout with no item under the mouse and press **F2**. The quick menu
      opens after about a second with your searches, notes, favorites and hotkeys.
- [ ] Click a search, then Ctrl+V in the stash search box: the search is pasted.
- [ ] Click a note: it shows over the game. **F2**, click it again: it goes.
- [ ] **F2** or Esc closes the menu, and the game has the focus at once (move with WASD).
- [ ] Press **F2** and tap Space (dodge roll) as the menu opens: nothing is picked and the
      menu stays. The arrow keys, then Enter, still pick.
- [ ] Press **F2** and switch to another program within a second: no menu pops up there.
- [ ] Point at an item and press **F2** twenty times on different items. Did the menu ever
      open instead of the price check? That would mean the game answered too slowly.
- [ ] Runeshape Combinations and Ritual Favours still show their own prices.
- [ ] The Temple Console fills in the Temple planner: [TEMPLE-TEST.md](TEMPLE-TEST.md).
- [ ] **F8** opens the same menu, **F9** still shows and hides the note.
