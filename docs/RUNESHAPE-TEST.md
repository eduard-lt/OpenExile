# Runeshape reward prices test

For the dedicated **Runeshape prices** key (F2 in this setup). One key press takes one
picture of the game, reads the reward lines and lists their value in the overlay. Nothing
is sent to the game and the picture is not saved. Write down anything that looks wrong,
with a screenshot of the game (Windows' own Win+Shift+S) and of the overlay.

## 1. It reads the menu

- [ ] Open the **Runeshape Combinations** menu. Press **F2**. The overlay comes
      back with "5 rewards read. Most valuable: ..." and one line per reward, in the same
      order as the menu.
- [ ] Each line shows the count, the item, and its total (for "3x Regal Orb": three times
      the price of one, with "3 × 0.79 ex" beside it).
- [ ] The most valuable reward is the ivory line. Check it against the economy page.
- [ ] Gems keep their level: "Uncut Spirit Gem (Level 19)" is priced as level 19.
- [ ] The overlay did not show up in the reading (it hides for the picture, then comes
      back).

## 2. Named skill and support gems

- [ ] With trade searches enabled, point at a level 20 skill and press F2. Check
      the ask against available listings for that exact level in the selected league.
      An unlevelled row for the same skill stays separate and shows “any level” on a quote.
- [ ] Each press checks at most one uncached gem. Other rows say “Unchecked”.
      Scroll, then press F2 to realign the tags. A previous quote follows its gem
      for five minutes. The general check key closes the overlay.
- [ ] Turn trade searches off. No live lookup should run. Restore the original setting.
- [ ] A trade error or rate limit must not appear as “No listings”.

## 3. Different screens

- [ ] Change the menu (another rune combination) and press again: the list changes.
- [ ] Press with the menu closed. The overlay reports that it could not read rewards.
- [ ] Try the game in **Windowed Fullscreen** and in **Windowed**. If you use
      **Fullscreen**, note whether the app says the picture came out black.
- [ ] If you play at a resolution above 2560 pixels wide, note whether the lines still
      read correctly.

## 4. Odd cases

- [ ] A reward poe2scout has no price for shows "no price" and is never the ivory line.
- [ ] Move the mouse to pick a reward: the list stays until you press the show/hide key.
- [ ] Press the key while another program is in front: nothing happens.
- [ ] Hotkeys page: the key can be changed or removed.

## Result

Note the date, the league, the screen resolution, the lines as the menu shows them and
as the overlay read them, and any line that was missed or misread.
