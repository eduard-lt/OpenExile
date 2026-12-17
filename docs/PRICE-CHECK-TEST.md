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

- [ ] On the **Hotkeys** page, the price check is now Ctrl+D (your saved F10 moved by
      itself) and the keep-open check Ctrl+Alt+D; your other keys did not change.
- [ ] Ctrl+D over an item: the result shows. Move the mouse a little (within one cell): it
      stays. Move it about two cells away: it closes.
- [ ] Ctrl+D, then Ctrl+D again without moving: it closes. Ctrl+D over the next item in
      the inventory: it checks that item instead.
- [ ] Ctrl+Alt+D opens the clickable window instead (section 4).
- [ ] Note whether 150 px feels too short or too long at your resolution.

## 4. The price check you can click (Ctrl+Alt+D)

- [ ] Ctrl+Alt+D over a rare: a window opens on the other half of the game with the
      item's modifiers. The explicit ones are ivory (on) with their roll as min;
      implicit and rune ones are plain (off). The cheapest listings are under it.
- [ ] Click a modifier to turn it off, click an implicit to turn it on, type a max into
      one, turn Quality on. Press Search: the count on the button matches, and new
      listings show. Note whether the prices make sense against the trade site.
- [ ] "Any base type" searches every base of the item's class.
- [ ] Open on trade site opens the browser with the same modifiers and filters.
- [ ] Esc closes the window and the game has the focus again (you can move at once).
      Ctrl+Alt+D again closes it too. Clicking in the game closes it.
- [ ] A unique: its modifiers are listed off; turning one on narrows to that roll.
- [ ] A skill gem: Gem level is on with the gem's level.

## 5. Listings (part 2)

- [ ] On the **Price check** page, set **Listings to search** to Instant buyout. Ctrl+D
      shows "instant" next to merchant listings.
- [ ] Ctrl+Alt+D: under Listings pick Online, Listed in 3 days and One per seller, then
      Search. The listings change and each seller shows once, with their account name.
- [ ] Compare the cheapest instant price with the trade site.

## 6. Totals, pages and Recent (part 3)

- [ ] A rare with two or more resistances: the first line reads "+N total Elemental
      Resistance" (ivory) and the single resistances are off. Check N adds up, and that
      the cheapest listings are close to the trade site's own "total resistance" search.
- [ ] Wiki and poe2db open the item's page in the browser.
- [ ] Price check three items with Ctrl+Alt+D, then pick the first one under Recent: it
      shows again at once, with no new search.
