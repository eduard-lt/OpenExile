# Skill tree planner, step 1: test checklist

Step 1 sets up the Path of Building (PoB) engine. There is no tree to click yet. Back up
`%APPDATA%\io.github.eduard-lt.openexile\settings.json` first and restore it afterwards.

Tested in the cloud (Linux, 2026-12-17, PoB 0.26.0): download of 1,488 files (92 MB) in
14 s, the self-test, an update that reuses unchanged files, blank builds, a code round trip.
Not tested on Windows yet.

## First download

- [ ] Open **Skill tree** (Builds group). It says "Not downloaded yet" and offers
      **Download Path of Building**.
- [ ] Click it. The bar counts files, then "Testing the new copy". It ends with
      "Version 0.x.y, in ...\pob".
- [ ] `%APPDATA%\io.github.eduard-lt.openexile\pob` holds one version folder and
      `current.txt`.

## Engine

- [ ] **Try the engine**: pick a class, click **Open**. Life, mana and resistances show
      (level 1: resistances -50%). Note the time in ms.
- [ ] Paste a PoB code of a real build (Mobalytics or Maxroll "Copy PoB code", or from PoB
      itself) and click **Open code**. Class, ascendancy, level and the totals should match
      what PoB shows for that build.
- [ ] **Copy as Path of Building code**, then import that code into the real PoB: the same
      build opens.
- [ ] Paste nonsense and a pobb.in link: each gives a plain error, the app keeps working.
- [ ] No black console window appears at any point.

## Updates

- [ ] With "Update by itself" on, reopen the page: nothing downloads when you have the newest
      version. **Check for updates** says nothing new.
- [ ] Fake an old copy: close the app, rename the version folder to `0.0.1` and write
      `0.0.1` into `current.txt`, start the app, open the page. It updates by itself, and
      only changed files are downloaded.
- [ ] **Use the previous copy** goes back to the older folder.
- [ ] Turn "Update by itself" off, fake an old copy again: the page offers **Update to ...**
      instead of updating.
- [ ] Offline (Wi-Fi off): the page opens, the installed copy still calculates.
