# Waystones and Tablets test

The tab **Mechanics > Waystones and Tablets** has a map planner. It reads nothing from the
game and sends nothing. Its rules are in `src/mechanics/waystones/plan.ts`, its design in
`design/penpot/waystones.mjs`. Nothing below has been tested in the game yet.

## Where the numbers come from (2026-12-24, patch 1.0.1)

| Rule | Source | How sure |
|---|---|---|
| Six modifiers open all three Tablet slots; fewer open fewer | Patch notes 0.3.1 | Official |
| 3 to 5 modifiers open two slots | Six guides | Guides agree |
| No modifiers: one slot or none | Three guides or more on each side | **Disputed** |
| Every modifier lowers the revives | In-game help text (PoE2DB) | Official |
| Six modifiers leave no revive | Maxroll and four guides | Guides agree |
| Revives for 0 and 2 to 5 modifiers: 5, 4, 3, 2, 1 | Guide tables | Guides agree; 3 and 5 modifiers from one table |
| One modifier: 5 revives or 4 | One guide on each side | **Disputed** |
| Doryani's Stitch the Flesh: +1 revive, 6 at most | Patch notes 1.0.0, PoE2DB | Official |
| History of the Precursors: a fourth Tablet in cities, 25% weaker Tablet modifiers | PoE2DB, guides | Game data; that the slot is extra at every modifier count is our reading |
| Empty slots let random league content in, full slots do not | Patch notes 0.5.0 | Official |
| Tablets of one kind add up | Patch notes 0.5.0 | Official; amounts below |
| Expedition 1 to 4, a second Ritual altar | Patch notes 0.5.5 | Official |
| Delirium fog grows up to three Tablets | Patch notes 0.5.3 | Official |
| One more Breach for each Tablet | Two guides | Guides agree |
| How much a second Abyss or Temple Tablet adds | None | **Not known** |
| A second Overseer or Irradiated Tablet adds only its modifiers | One guide, for Irradiated | **Weak**; for Overseer our guess |
| Each Waystone modifier gives 10 to 25% more Waystones | Game data 1.0.1.2.2, all 102 modifiers that can roll | Game data |
| Tier 16 only by corrupting a Tier 15 | Maxroll, one guide | Guides agree |

Links: [0.3.1](https://maxroll.gg/poe2/news/0-3-1-patch-notes-show-drastic-changes-to-endgame),
[0.5.0](https://maxroll.gg/poe2/news/0-5-0-patch-notes-return-of-the-ancients),
[0.5.3](https://maxroll.gg/poe2/news/path-of-exile-2-0-5-3-patch-preview),
[0.5.5](https://maxroll.gg/poe2/news/0-5-5-forbidden-rites-patch-notes),
[1.0.0](https://maxroll.gg/poe2/news/path-of-exile-2-1-0-full-release-patch-notes) (patch notes as
copied by Maxroll),
[Maxroll tips](https://maxroll.gg/poe2/getting-started/atlas-tips-and-tricks),
[PoE2DB](https://poe2db.tw/us/Waystones),
[revive table](https://epiccarry.com/blogs/poe-2-atlas-tree/),
[Mapping guide](https://mgn.gg/poe2/endgame-mapping-guide),
[towers and Tablets](https://conquestcapped.com/guides/path-of-exile-2/precursor-towers/).

The three goals are our suggestions, built from those guides: stop at five modifiers when you
die often, and two Tablets of one mechanic plus an Overseer for full farming.

## In the app

- [ ] Click a column, a goal and a few Tablets. **Your map** changes at once.
- [ ] With every slot full, another Tablet takes the last slot. Clicking a slot empties it.
- [ ] Choose Ritual, then **Farm, but safer**: it keeps Ritual.
- [ ] The plan is still there after looking at another page.
- [ ] Is it clear without reading the small text? Note what is not.

## In the game

- [ ] Put a Waystone with **no** modifiers in the Map Device. Is a Tablet slot open?
- [ ] Open a map with **one** modifier. How many revives does it show?
- [ ] Check revives with three and five modifiers: 3 and 1?
- [ ] Two Abyss Tablets, then two Temple Tablets: how much more than with one?
- [ ] In a city with History of the Precursors: is there an extra slot below six modifiers too?

## Result

Note the date, the patch, and anything that is wrong.
