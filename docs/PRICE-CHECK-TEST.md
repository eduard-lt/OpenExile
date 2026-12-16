# Price check test

For **F10** over an item in game. Play in windowed or windowed fullscreen. Your settings
keep everything from before; **Price check in the overlay** is on and **Also open the
results on the trade site** is off.

Write down anything that looks wrong. A screenshot of the overlay next to the trade site's
page for the same item helps.

## 1. In the overlay

- [ ] Hover a **rare** item and press F10. Within a second or two the overlay shows the
      item's name, "Cheapest … · N of M listed", and up to 10 prices. The browser does
      not open and the game keeps the focus.
- [ ] The first (ivory) price is the cheapest. Compare with the trade site for the same
      search: note any listing that is missing or in the wrong order.
- [ ] Try a **unique**, a **currency** stack, a **magic** and a **normal** item. Note any
      that fail and the overlay message.
- [ ] An item nobody sells: the overlay says "nothing listed" in yellow.
- [ ] Press F10 several times quickly over different items. Note if the overlay ever says
      the trade site asked to wait, and how long.

## 2. Opening the trade site

- [ ] On the **Price check** page, turn on **Also open the results on the trade site**.
      F10 now shows the prices and also opens the trade page with the same search.
- [ ] Turn **Price check in the overlay** off. F10 opens the search as a link in the
      browser only (as in 0.1), and the overlay says so.
- [ ] Turn both back as you like them.

## 3. Closing and keys

- [ ] On the **Hotkeys** page, press **Use these keys** under "New price check keys". The
      price check is now Ctrl+D and the keep-open check Ctrl+Alt+D; your other keys did
      not change.
- [ ] Ctrl+D over an item: the result shows. Move the mouse a little (within one cell): it
      stays. Move it about two cells away: it closes.
- [ ] Ctrl+D, then Ctrl+D again without moving: it closes. Ctrl+D over the next item in
      the inventory: it checks that item instead.
- [ ] Ctrl+Alt+D: the result stays wherever the mouse goes, until Ctrl+Alt+D or F6.
- [ ] Note whether 150 px feels too short or too long at your resolution.
