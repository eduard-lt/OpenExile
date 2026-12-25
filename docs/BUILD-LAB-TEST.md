# My builds: test checklist

Path of Building must be downloaded first (My builds offers it; later it is in Settings). To be safe, copy the folder
`%APPDATA%\io.github.eduard-lt.openexile\builds` somewhere before the first test.

## Build page and history (2026-12-23)

Checked so far: history rules and storage with automated tests, the engine with one real build
(PoB 0.27.0, read only), and the page in a browser with made-up data. Not tested in the app yet.

- [ ] **My builds** shows a card per build. Your old builds are there with all their versions.
- [ ] Open one: gear, skills and Spirit show. The first time, the damage of each skill takes a
      few seconds; the next time it is immediate.
- [ ] Change five things (turn a skill off, a gem level, a support, an item, a passive). Each
      takes about a second and appears in **History**. There is no Save button.
- [ ] **Undo** twice, also right after a change while the skills are still being worked out.
- [ ] Change something now: a new branch starts, and the steps you undid are still there.
- [ ] Rename the branch, pin a step, **Compare with this**, then open another step: the bar at
      the top and **All stats** show the difference.
- [ ] Close the app and open it again: every step and branch is there.
- [ ] **More**: start a branch, copy a step to a new build, copy its code into the real PoB,
      use a branch as Main, delete a branch, add a build you changed in PoB as a step.
- [ ] Tick **Put on items I copy in game**, hover an item in game and press the copy key: it
      goes on, as a step.
- [ ] Your old AI respec says **Not possible in game**. On your import, **Passive tree**,
      **Move spent points**: the result keeps your point count and all campaign rewards.
- [ ] New build: a code, a link, a guide with levels `30, 60, 90`, and a class. Delete one.
- [ ] Compare damage per skill with poe.ninja, and life, energy shield, evasion, resistances
      and largest hits with the real PoB.
- [ ] **Settings** has **Connect an AI**, and an AI that was connected still works.

## Spirit and missing effects (2026-12-23)

- [ ] With Cospri's Will on, its Withering Presence is listed once and holds only the Spirit
      of its supports (18 with Clarity II). Spirit needed matches the game (131 of 159).
- [ ] Open the yellow line above the skills: it lists the missing effects, and below them what
      was skipped without changing the main skill, with the reason.

## Passive tree (2026-12-23)

Checked so far: random clicks on copies of two saved builds cost and returned exactly what the
tree announced (PoB 0.27.0), and the page in a browser with the real engine. Not tested in the
app yet.

- [ ] Open your build, **Passive tree**: it matches your tree in game, with weapon set I and II
      in their colours, and the point counts are right.
- [ ] Point at a passive a few steps away: the path lights up and the note says the points.
      Click: exactly that path is taken, for exactly those points. **Undo** takes it away.
- [ ] Point at a passive in the middle of your tree: what would go lights up red. Click, then
      **Undo**.
- [ ] Choose **Weapon set I** and take a passive, then the same number with **Weapon set II**:
      the second ones cost nothing.
- [ ] Pick an attribute above the tree and take a path: attribute passives get it. Shift+click
      changes one you have.
- [ ] Search "poison": the list and the tree show the matches. **Take** works from the list.
- [ ] **Compare with this** on an older step: new passives have a green ring, removed ones red.
- [ ] **Full window**, drag, scroll, click, Ctrl+Z, Esc.
- [ ] **Settings**, **Path of Building**: the version shows, **Check for updates** works.

## Finding improvements

- [ ] Open the main skill, **Find a better support**. Within a few seconds a list shows swaps
      such as "X instead of Y +12%". Pick one, set the same gem in the real PoB: its damage
      change should match. **Try it** adds a step; **Undo** takes it away.
- [ ] **Passive tree**, 5 points, **Spend new points**: a plan lists passives with the points on
      the way. **Try it**, copy its code into PoB: the passives are there and damage matches.
- [ ] With **Keep resistances** and **Keep life** on, nothing in the plan lowers them.
- [ ] Try "Toughness": the plan picks defensive passives.
- [ ] A support or passive that sounds wrong in game: note it. PoB only knows what it models.

## Honesty about the numbers

- [ ] For a build with an item PoB cannot fully read, **All stats** has a yellow button that
      lists the lines that are not counted.
- [ ] Open the main skill of an Impale build: **Impale per second, worked out by OpenExile**
      shows how many go in and out.
- [ ] **Also hit with** another skill: the damage at the top becomes "Damage, both skills" and
      a step is saved. **Always attack from Stealth** raises it if you have such passives.
- [ ] **Enemy armour is fully broken** raises hits and Impale, not poison.
- [ ] With **Whispers of the Damned** on, the main skill shows what it adds; turning the skill
      off removes it. In game: how many attacks does one shout empower on a boss, and do the
      two echoes of Echoing Cry empower more?
- [ ] Compare two steps with different choices: **All stats** says they do not compare fairly.
- [ ] **All stats** lists the passive lines OpenExile adds and the ones nobody counts.
- [ ] In game, on one strong enemy: does Viper Strike alone take out its own Impales, or only
      another skill? Does it ever take out two with one hit?

## Connect an AI (step 4)

1. Settings: turn on **Allow AI apps on this PC**. The line under it should say
   "Listening on http://127.0.0.1:39217/mcp". If it names a port problem, pick another port.
2. Claude Code: copy the first setup, run it in a terminal, then `claude mcp list` should
   show `openexile` as connected. Claude Desktop: paste the second setup into its config,
   restart it, and look for the openexile tools in the tools menu.
3. Ask: "List my builds in OpenExile." Then: "Find 5 passive points for more damage on
   <build> and keep resistances." It should call explore and quote Path of Building's
   numbers. Ask it to save: a new branch "ai" appears in the build, its step marked
   "By an AI", and you stay on the step you were on.
4. Change something on a build while the AI is working: both finish, one after the other.
5. Press **New secret**: the AI app should now fail with "Missing or wrong token" until you
   copy the setup again.
6. In a browser, open http://127.0.0.1:39217/mcp: it must not show your builds (you get
   "Missing or wrong token" or "Only POST").
7. The rest of the app (after an update, restart the AI app so it sees the new tools):
   - "Which mechanics does OpenExile know?" It should list 18.
   - "Trial of Chaos offers me Volatile Fiends, Random Projectiles and Chaotic Monsters, I play
     melee. Which one?" It should give the same order as the Trial of Chaos tab.
   - Fill in the Temple planner (or press F2 on the Temple Console), then "What should I build
     next in my Temple?" The move should match the planner's.
   - Copy an item with Ctrl+Alt+C, paste it to the AI and ask for the best next craft for a
     modifier you want.
   - "What is a Divine Orb worth?" It should say how old the price is, or tell you to open
     Mechanics, Bosses and Keys first. It must not download prices itself.
8. Turn the switch off: the AI app can no longer connect.
