# First release test

For the installer and documents of 0.1 (step 6). Use a Windows user where OpenExile has
not been installed with the installer before, if you can. Your settings file is kept
either way.

## 1. Get the installer

- [ ] Open the pull request's **Check** run on GitHub. It passes, and under
      **Artifacts** there is `OpenExile-installer`. Download and unzip it. Inside is
      `OpenExile_0.1.0_x64-setup.exe`.

## 2. Install

- [ ] Run the installer. Note what SmartScreen says (the installer is not signed yet),
      and whether **More info, Run anyway** gets past it.
- [ ] It does not ask for administrator rights.
- [ ] The license page shows GPL-3.0.
- [ ] After installing, OpenExile is in the Start menu and starts from there.
- [ ] The main window shows at the bottom: "This product isn't affiliated with or
      endorsed by Grinding Gear Games in any way."
- [ ] The version shown next to the name is 0.1.0.
- [ ] Your presets, favorites, notes and hotkeys from the development version are there
      (same settings file).

## 3. Quick run in game

The release build is optimized, so check the basics once more:

- [ ] F6 shows and hides the overlay. F7 copies an item. F8 and F9 open their lists.
- [ ] Note the frame rate with and without the overlay, as in the overlay test.

## 4. Uninstall

- [ ] Uninstall from Windows **Settings, Apps**. OpenExile is gone from the Start menu.
- [ ] Note whether `%APPDATA%\io.github.eduard-lt.openexile` is still there (it should
      be; the README says how to remove it).

## 5. Documents

- [ ] Read the README on the pull request's branch on GitHub. Anything wrong, unclear or
      missing for a new player?
- [ ] Read CONTRIBUTING.md the same way.

## 6. Making the release (only when you decide to)

Not part of this test. When 0.1 is ready: merge everything into `main`, then push a tag
`v0.1.0`. The **Release** workflow builds the installer into a **draft** release. Read
the draft on GitHub and click **Publish** yourself; nothing is public before that.
