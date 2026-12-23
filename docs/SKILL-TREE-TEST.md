# Path of Building engine: test checklist

The download, updates and going back, in **Settings**. The tree is in BUILD-LAB-TEST.md. Back up
`%APPDATA%\io.github.eduard-lt.openexile\settings.json` first and restore it afterwards.

Tested in the cloud (Linux, 2026-12-17, PoB 0.26.0): download of 1,488 files (92 MB) in
14 s, the self-test, an update that reuses unchanged files, blank builds, a code round trip.
Not tested on Windows yet.

## First download

- [ ] Open **My builds** (or **Settings**, **Path of Building**). It says "Not downloaded yet" and offers
      **Download Path of Building**.
- [ ] Click it. The bar counts files, then "Testing the new copy". It ends with
      "Version 0.x.y, in ...\pob".
- [ ] `%APPDATA%\io.github.eduard-lt.openexile\pob` holds one version folder and
      `current.txt`.

## Engine

- [ ] No black console window appears at any point.

## Updates

- [ ] With "Update by itself" on, restart the app and open **My builds**: nothing downloads when you have the newest
      version. **Check for updates** says nothing new.
- [ ] Fake an old copy: close the app, rename the version folder to `0.0.1` and write
      `0.0.1` into `current.txt`, start the app, open **My builds**. It updates by itself, and
      only changed files are downloaded.
- [ ] **Use the previous copy** goes back to the older folder.
- [ ] Turn "Update by itself" off, fake an old copy again: Settings offers **Update to ...**
      instead of updating.
- [ ] Offline (Wi-Fi off): My builds opens, the installed copy still calculates.
