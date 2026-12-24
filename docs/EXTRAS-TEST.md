# Map extras test

Six tabs under **Mechanics**: Essences, Azmeri Spirits, Strongboxes, Shrines, Rogue Exiles and
Summoning Circles. They read nothing from the game and send nothing. The facts are in
`src/mechanics/extras/`, the design in `design/penpot/extras.mjs`. Nothing below has been tested
in the game yet.

## Where the facts come from (2026-12-24, patch 1.0.1)

| Rule | Source | How sure |
|---|---|---|
| What each Essence adds, and to which item | PoE2DB | Game data; that "Armour" includes Shields and Foci is our reading |
| Lesser to Greater go on a magic item, Perfect and corrupted on a rare | PoE2DB, guides | Game data |
| Vaal Orb on the monster: 25% extra, 1% better, 35% other, 4% nothing, 35% breaks out | Two guides, same figures | **Weak**: neither says how it was counted |
| Use, sell or corrupt | Guides | Our advice, built from them |
| What each spirit gives its Rare | PoE2DB | Game data |
| Kill the touched monsters before the Rare | Guides | Guides agree; the bars show the idea, not real amounts |
| Map bosses only with an Atlas passive or a Tablet | PoE2DB | Game data |
| What each Strongbox holds | PoE2DB | Game data |
| Researcher's, Cartographer's and Ornate are worth orbs | Three guides | Guides agree |
| Ventor's Contraption: 200 gold, then 950 to 1,050% more each time | PoE2DB | Game data; the later prices are worked out from it |
| Shrine effects and 45 seconds | PoE2DB | Game data |
| Which shrine to save for the boss | None | Our judgement |
| Greed and Tainted Shrines | PoE2DB | In the data, **missing from the guides' lists** |
| A Rogue Exile drops its full set, and leaves if you die | Guides | Guides agree |
| Its life bar shows the uniques it wears | One guide, April 2025 | **Weak** |
| Not every exile near an Abyss comes back stronger | Patch notes 1.0.0 | Official |
| More circles on one map become runes of a single circle | Patch notes | Official |
| Delirium fog waits at the start and at the boss's death | Patch notes 0.5.3 | Official |
| Do the circle before the Ritual altar | Guides | Guides agree |

Links: PoE2DB for [Essences](https://poe2db.tw/us/Essence),
[Azmeri Spirits](https://poe2db.tw/us/Azmeri_Spirit), [Strongboxes](https://poe2db.tw/us/Strongbox),
[Shrines](https://poe2db.tw/us/Shrine), [Rogue Exiles](https://poe2db.tw/us/Rogue_Exile) and
[Summoning Circles](https://poe2db.tw/us/Summoning_Circle);
[corruption outcomes](https://maxroll.gg/poe2/resources/corruption-outcomes),
[Strongbox farming](https://maxroll.gg/poe2/currency/buried-strongbox-farming-strategy) and
[patch notes](https://maxroll.gg/poe2/news/) as copied by Maxroll.

## In the app

- [ ] **Essences:** pick an item. Every Essence that fits shows what it adds, split by magic and
      rare item. Switch to **In my bag**: the advice changes.
- [ ] **Azmeri Spirits:** switch between **Good chase** and **Common mistake**.
- [ ] **Rogue Exiles** and **Summoning Circles:** click each choice. The picture changes.
- [ ] **Strongboxes** and **Shrines:** can you find a name in a second or two, beside the game?
- [ ] Is each one clear without the small text? Note what is not.

## In the game

- [ ] Use a Greater Essence on a magic item: is the modifier the one the tab shows?
- [ ] Corrupt ten Essence monsters and count what happens. Does the bar look right?
- [ ] Meet a Greed or a Tainted Shrine, or a shrine that is not in the list. Write down its name.
- [ ] Reopen Ventor's Contraption once: does it ask for about 2,000 gold more?
- [ ] Look at a Rogue Exile's life bar: does it show the uniques it wears?
- [ ] A map with two circles: do you see one circle and one rune?

## Result

Note the date, the patch, and anything that is wrong.
