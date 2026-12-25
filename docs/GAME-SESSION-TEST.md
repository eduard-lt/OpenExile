# One game session: test everything new

One build holds the smart check key, the 1.0.1 item data and the Mechanics pages. Do the steps
in order and stop where you like: the most important come first. Nothing here has been tried in
the game yet, so write down whatever is wrong, even small things.

Play in windowed or windowed fullscreen.

## 1. Back up, then install

- [ ] Quit OpenExile completely: **Ctrl+Shift+F6** with the game active, or from the tray icon.
      Closing the window is not enough.
- [ ] Press **Win+R** and copy these two folders somewhere safe. The first has your settings,
      searches, notes and **My builds**; the second has your Temple board, guides and crafting.
      - `%APPDATA%\io.github.eduard-lt.openexile`
      - `%LOCALAPPDATA%\io.github.eduard-lt.openexile`
- [ ] Run the installer. The version is still 0.1.0, so it may offer to reinstall or uninstall:
      choose reinstall, and never tick the box that deletes the app's data.

To go back: quit the app, install the old version and put **both** folders back. The old version
can't read a crafting item saved by the new one.

## 2. Is everything still there? (no game needed)

- [ ] Your saved searches, notes, favorites and hotkeys.
- [ ] **Mechanics** in the left rail opens 18 pictures. Under **Temple** and **Ritual**, your
      board and watch list are as you left them.
- [ ] **My builds** (was Build lab) shows a card per build. The build from 23 December has all 5
      steps, and one added in the test build of 24 December is there too. The Skill tree page is
      gone on purpose: the tree is a tab of each build. More steps:
      [My builds](BUILD-LAB-TEST.md)
- [ ] The arrow beside **Mechanics** opens a list of all 18. Pin one and close the list: it stays
      visible, also after a restart. Which pictures are still hard to understand?
- [ ] **Crafting** opens. The item on the bench is empty once, because its old save no longer
      matches the new data. The base and the modifiers you want stay.
- [ ] Open **Breach**, **Delirium**, **Essences** and **Bosses and Keys**. Prices show.
      The names were checked on 24 December 2026: only the keys of Sevira, Tangmazu and the
      Aberration had none on poe2scout.

## 3. The check key, in your hideout

It is **F2** unless you changed it. First save a search on the **Waystones** page with one
modifier to avoid and one you want.

- [ ] A rare item: the price check shows. Press again: one you can click. Again: it closes.
- [ ] A currency item: the exchange price is on top.
- [ ] Three or four different waystones: **Avoid**, **Fits** or **Not wanted** is right.
      Copy the full text of any that says **Could not match**: that is the most useful thing
      you can send.
- [ ] A Tablet and a Relic: the same.
- [ ] Nothing under the mouse: the quick menu opens. Press Space at once: nothing is picked.
      Esc closes it and the game reacts at once.
- [ ] Press it, then switch to another program within a second: no menu appears there.

## 4. At the Map Device: questions the guides disagree on

Open **Mechanics, Waystones and Tablets** beside the game.

- [ ] A Waystone with **no** modifiers: is a Tablet slot open? (none or one)
- [ ] A Waystone with **one** modifier: how many revives does the map show? (4 or 5)

## 5. In maps, when you meet them

Open the mechanic's tab beside the game. No need to look for all of them.

- [ ] **Expedition:** open the reward list and press the check key. It lists what each is worth.
- [ ] **Expedition:** put a Remnant and a red flag in the **same** blast. Do those monsters get
      the rune? (guides disagree)
- [ ] **Ritual:** with the Favours open, press the check key: it marks the valuable ones. Would
      you do what **Buy, defer or reroll?** says?
- [ ] **Ritual:** what does deferring a Favour cost, and how much cheaper does it come back?
      (10% and 6%, or 15% and 10%)
- [ ] **Abyss:** copy a rare ring with **Ctrl+Alt+C** and paste it in **Bone picker**. Are the item
      and its free slots right?
- [ ] **Conquerors:** set the enemy in **Army picker** and use its four troops. Did you win, and
      did you have those troops?
- [ ] **Breach:** pick your Wombgift. Are the passives it names on your Genesis Tree?
- [ ] **Delirium:** does the fog on an Atlas map grow with every Rare you kill, or only when you
      finish a map? (guides disagree)
- [ ] **Temple Console:** move the mouse off the board and press **F2**. Do the rooms, tiers,
      Room Cards and Medallions match, and is the planner under **Temple** filled in? If not, take
      a screenshot. More steps: [Temple](TEMPLE-TEST.md)
- [ ] **Temple, only if you use an AI app:** connect it and ask "What should I build next in my
      Temple?" The answer matches the planner. How: **Connect an AI** in
      [Build lab](BUILD-LAB-TEST.md).
- [ ] **Temple:** when the Architect offers Terraforming Research, can you place one more room for
      each?

## 6. Trials, bosses and the Atlas, if you run them

- [ ] **Trial of Chaos:** add the three penalties on offer. Is the first one the one you would
      take?
- [ ] **Trial of the Sekhemas:** the same with the afflictions. How bad are Golden Smoke and
      Tradition's Demand really? (guides disagree)
- [ ] **Bosses and Keys:** tick the pieces you own. Do their names and places match the game?
- [ ] **Atlas Masters:** pick what you farm. Can you take the four options it shows?

## 7. Only if you happen to see it

- [ ] Do a Necromancy Omen and a lord's Omen both count on one bone? (players disagree)
- [ ] Which castle drops which of Sevira's Signets after the quest? (two weak sources)
- [ ] Does All-Seeing Eye show what the Smokes hide? (one guide says so)
- [ ] How many Atlas points does Tangmazu give? (2 or 3)
- [ ] Is there a Greed or a Tainted Shrine? Does a Rogue Exile's life bar show its uniques?

## Result

Note the date, the patch, and what was wrong. A line per problem is enough.

More detail on each part: [check key](SMART-KEY-TEST.md), [Mechanics](MECHANICS-TEST.md),
[Expedition](EXPEDITION-TEST.md), [Breach and Delirium](BREACH-DELIRIUM-TEST.md),
[Ritual](RITUAL-TEST.md), [Abyss](ABYSS-TEST.md), [Temple](TEMPLE-TEST.md),
[Conquerors](CONQUERORS-TEST.md), [map extras](EXTRAS-TEST.md), [Trials](TRIALS-TEST.md),
[Waystones and Tablets](WAYSTONES-TEST.md), [Bosses and Keys](BOSSES-TEST.md),
[Atlas Masters](MASTERS-TEST.md).
