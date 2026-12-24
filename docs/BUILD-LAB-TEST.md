# Build lab, step 1: test checklist

Step 1 keeps builds with a history: import, save versions, branch, compare. Path of Building
must be downloaded first (Skill tree page). Back up
`%APPDATA%\io.github.eduard-lt.openexile\settings.json` first and restore it afterwards.

Tested in the cloud (Linux, 2026-12-18, PoB 0.26.0): the engine side of guide import
(passives by file id, Titan from `Warrior1`, gems, level, unknown ids reported), the item
list with a line PoB cannot read, the history rules (8 tests) and storage (3 tests). The page
was checked in a browser with made-up data. Not tested on Windows or with a real build yet.

## Import

- [ ] Open **Build lab** (Builds group). "No builds yet" shows, with the folder it saves to.
- [ ] Paste your own PoB code, optionally type a name, click **Add**. The build appears in
      **Your builds** with its ascendancy, level and passive count; the history has one
      version, "Imported from a Path of Building code".
- [ ] Paste a pobb.in link (and a Maxroll `maxroll.gg/poe2/pob/...` link if you have one).
      The button says **Download and add**; the note says where it came from.
- [ ] Paste a poe.ninja or Mobalytics link: a plain message says to copy the code instead.
- [ ] With a guide on the **Build tracker** page: pick it, type `30, 60, 90`, click **Add**.
      Three versions appear, "Guide at level 30/60/90". A yellow note says guide files have no
      rare gear. Copy the level-90 version's code into the real PoB: tree, ascendancy and
      gems should match the guide.

## Versions and branches

- [ ] Change the build in the real PoB (a few passives, a support gem), copy its code,
      paste it under **Save a new version** with a note, **Save version**. It shows on top
      of the history.
- [ ] **Compare** on the newest version: the passives you added and removed, the support
      you swapped, and DPS and life changes in green (better) or red (worse).
- [ ] Type a branch name (try "sandstorm"), **Create**. The branch picker shows it. Save a
      version on it. main's history does not show it.
- [ ] Compare a main version with a sandstorm version using **From** and **To**.
- [ ] **Make this the main build** on the branch: main gets a new version "Took
      "sandstorm"", and you are back on main.
- [ ] Delete a branch (two clicks). Rename and delete a build.
- [ ] Close and reopen the app: everything is still there.

## Explorer

- [ ] Open a build with damage, leave **Improve** on "Damage of the main skill", **Find
      supports**. Within a few seconds a list shows swaps such as "X instead of Y +12%".
      Pick one, set the same gem in the real PoB: its DPS change should match.
- [ ] **Use on a branch**: a branch "explorer" appears with a version "Explorer: X instead
      of Y (+12%)".
- [ ] Set **Next passive points** to 5, **Find passives**. A plan lists passives with the
      points on the way. **Save on a new branch**, copy its code into PoB: the passives are
      there and DPS matches.
- [ ] With **Keep resistances** and **Keep life** on, nothing in the plan lowers them.
- [ ] Try "Toughness" as the goal: the plan picks defensive passives.
- [ ] A support or passive from the plan that sounds wrong in game: note it. PoB only knows
      what it models.

## Honesty about the numbers

- [ ] For a build with an item PoB cannot fully read, the compare panel lists the slot and
      how many lines are not counted.
- [ ] DPS for an Impale build is lower than in game (PoB does not count Impale yet). Note
      what you see.

## Connect an AI (step 4)

1. Build lab, bottom: turn on **Allow AI apps on this PC**. The line under it should say
   "Listening on http://127.0.0.1:39217/mcp". If it names a port problem, pick another port.
2. Claude Code: copy the first setup, run it in a terminal, then `claude mcp list` should
   show `openexile` as connected. Claude Desktop: paste the second setup into its config,
   restart it, and look for the openexile tools in the tools menu.
3. Ask: "List my builds in OpenExile." Then: "Find 5 passive points for more damage on
   <build> and keep resistances." It should call explore and quote Path of Building's
   numbers. Ask it to save: a new branch "ai" appears in the build, its version marked
   "proposed by an AI", and your current branch stays selected.
4. While you are in **Edit** on the Build lab page, ask the AI for anything with the
   engine: it should say you are editing and wait.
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
