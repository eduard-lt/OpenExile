# Search builder test

For the waystone, tablet and relic builders (0.1 step 3). Do sections 1 to 5 with
waystones, then 6 and 7. Start the app as usual and open the
**Waystones** page in the main window. Use a stash tab with a mix of rare waystones, some
identified and some not.

Write down what each search highlights. Screenshots are fine.

## 1. Basic match

- [ ] Pick one modifier you can see on a waystone, press **Want**, **Copy**, paste into the
      stash "Highlight Items" box. Only waystones with that modifier light up.
- [ ] Do the same with **Avoid**. Every waystone without that modifier lights up.

## 2. Several modifiers (tests `|`, not tested before)

- [ ] **Want** two modifiers, "need all" off: waystones with either one light up.
- [ ] Same two, "need all" on: only waystones with both light up.
- [ ] **Avoid** two modifiers: waystones with either one stay dark.
- [ ] One **Avoid** and one **Want** together.

## 3. False matches

- [ ] **Avoid** every modifier (113 characters). Only waystones with no modifiers
      should light up: normal or unidentified ones. Note any rare that lights up and its
      modifiers. Unidentified ones lighting up is expected.
- [ ] Check these three pieces in particular, they span two words: "ed m" (increased
      Monster Damage), "r li" (more Monster Life), "er e" (Monster Elemental Resistances).

## 4. Other boxes and limits

- [ ] Paste one search into a vendor's search box. Same result as the stash?
- [ ] Type a search longer than 250 characters into the stash box. Is it cut off or refused?

## 5. One copied waystone

- [ ] Hover a rare, identified waystone and press Ctrl+Alt+C, paste the text into the chat.
      The builder guesses the waystone's other text (tier, revives, drop chance lines);
      a real copy lets it check against the actual text.

## 6. Tablets

Open the **Tablets** page, with a stash tab of tablets of different kinds.

- [ ] **Want** one prefix and one suffix you can see: the right tablets light up.
- [ ] "Map contains X additional Azmeri Spirit" says it also finds the Overseer
      "…Azmeri Spirits" modifier. Check that it does, so the warning is true.
- [ ] Many tablet pieces span two words, such as "e g" (Experience gain). Avoid all
      prefixes: note any tablet that stays dark though it has none of them.
- [ ] Paste a tablet copied with Ctrl+Alt+C into the chat.

## 7. Relics

Open the **Relics** page, at the Relic Altar or with relics in the stash.

- [ ] **Want** "Monsters deal X% reduced Damage": the page warns it also finds "Rare
      Monsters deal…". Check both light up.
- [ ] **Avoid** every modifier (186 characters): only relics without modifiers light up.
- [ ] Paste a relic copied with Ctrl+Alt+C into the chat.

## 8. Presets

- [ ] Choose some modifiers, type a name, **Save preset**. Close OpenExile fully (Quit in
      the tray) and start it again: the preset is still listed.
- [ ] **Clear**, then **Load** the preset: the same modifiers are marked and the search
      text matches.
- [ ] Save again under the same name with other modifiers: it replaces the old one.
- [ ] **Delete** removes it.

## 9. Campaign and vendor (gear)

At a vendor with gear for sale. These searches use `( )`, `[ ]`, `|` and `\d`, which have
not been tried in the game yet.

- [ ] **Campaign**: want Movement Speed, paste into the vendor search: boots with
      movement speed light up.
- [ ] **Campaign**: want Fire Resistance and Maximum Life, "need all" off: items with
      either light up.
- [ ] **Vendor**: Fire Resistance at least 20. Items with +20% or more light up; one with
      a lower roll stays dark, even if its range goes above 20 (such as `+15(12-24)%`).
- [ ] **Vendor**: Maximum Life at least 30 on an item with a low roll and a high one.
- [ ] **Vendor**: want Adds Physical Damage: only weapons or rings with added physical
      damage light up, not ones with added fire or cold damage.
- [ ] Note any item that lights up without the stat, with its text (Ctrl+Alt+C).
