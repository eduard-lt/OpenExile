# Item trade search test

For the trade search hotkey (default **F10**). Start the app as usual and play in
windowed or windowed fullscreen. Your settings keep everything from before; the trade
search uses the current league with the API on.

Write down anything that looks wrong. Screenshots of the item and the trade page help.

## 1. Settings

- [ ] Open **Settings**. Under **Hotkeys** there is **Trade search for hovered item**
      on F10. Under **Trade search**, the league box is empty ("Current league") and
      **Send the search to the trade site** is ticked.
- [ ] Press F10 over an item before choosing a league. The trade page opens in the
      current league (Conquerors of Wraeclast now), not Standard.
- [ ] Click **Load leagues**. Click the league box: the current leagues are offered.
      Pick one. Close and open the app: it is kept. Empty the box again to go back to
      the current league.

## 2. API on

- [ ] In game, hover a **rare** item and press F10. The browser opens the trade site
      with results for the same base type. The overlay says how many were found.
- [ ] On the trade page, the stat filters match the item's modifiers, each with at
      least your value. Note any modifier that is missing or wrong (the overlay says
      how many were left out).
- [ ] Note whether too few items are found because every value is a minimum.
- [ ] Note whether the browser came to the front, or only flashed in the taskbar.
- [ ] Try a **magic** item, a **normal** item, a **unique** (searched by name) and a
      **currency** stack. Note any that fail and the overlay message.
- [ ] Try a weapon and a body armour with local modifiers (added damage, increased
      armour). Check those filters on the trade page.
- [ ] Press F10 over empty ground. The overlay says the game copied nothing; no browser
      opens.
- [ ] Press F10 quickly six times on items. After the trade site's limit (5 searches
      per 10 seconds) the overlay says the search opened as a link instead, with the
      reason, and the trade page still opens.
- [ ] Your clipboard has what it had before (paste somewhere).

## 3. API off

- [ ] Untick **Send the search to the trade site**. Press F10 over a rare item. The
      trade page opens with the same search in the link and runs it. Note whether the
      page runs the search by itself or needs a click on Search.

## 4. Everything else

- [ ] F6, F7, F8, F9 and the scroll features work as before.
- [ ] Outside the game, F10 does nothing in other programs.
