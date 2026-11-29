# Overlay test: in-game checklist

0.1 build order, step 1. About 10 minutes.

Written for the first version. In the app shell the overlay starts hidden (press F6) and
hotkeys can be changed; see [SHELL-TEST.md](SHELL-TEST.md).

## Run it

1. Start Path of Exile 2 in **windowed fullscreen**.
2. Run `src-tauri\target\release\openexile.exe`. The overlay appears once the game is
   the active window.

| Key | What it does |
|---|---|
| F6 | In the game: show or hide the overlay |
| F7 | Over a hovered item: send one Ctrl+C, show the item text |
| Ctrl+Shift+F6 | Quit |

The keys are fixed for this test and are taken from other programs while it runs.

**What happens to your clipboard on F7:** its current content is saved in memory, the
game copies the item, the item text is read once, and the saved content is put back.
Nothing is stored or sent anywhere. Windows clipboard history (Win+V), if enabled, will
still list the item.

## Checks

Mark each one pass or fail, and write what you saw for any failure.

### Overlay

- [ ] A panel appears in the top-left corner of the game
- [ ] Alt+Tab to another app: the overlay disappears. Back to the game: it returns
- [ ] Click a window on the second monitor: the overlay disappears until you click the game
- [ ] Hidden with F6, then Alt+Tab away and back: it stays hidden
- [ ] F6 hides it and F6 shows it again
- [ ] Frame rate, standing still with V-Sync and frame cap off: write the number with the
      overlay shown, hidden with F6, and with OpenExile closed

### Focus

- [ ] After F6, the game still reacts to keys and skills without clicking it first
- [ ] Holding a movement or skill input while pressing F6 does not leave it stuck or cut it off
- [ ] Alt+Tab away and back works as before

### Click-through

- [ ] Clicking **through the panel** acts in the game (move, attack, open a chest)
- [ ] Inventory and stash items under the panel can be hovered, picked up and placed
- [ ] The mouse cursor looks and behaves like the game's own cursor over the overlay

### Item copy (F7)

- [ ] Inventory item: its text appears in the overlay
- [ ] Stash item, equipped item, item on the ground or in a vendor window: note which work
- [ ] F7 with no item under the cursor: says the game copied nothing
- [ ] Copy a word in Notepad, F7 on an item, then paste: you get the word back
- [ ] Same with a screenshot (Win+Shift+S) and with a file copied in Explorer
- [ ] F7 while another window is active: nothing happens there

### Multiple monitors and display scaling

The overlay moves to the game when it reappears and when you press F7.

- [ ] Game on monitor 1: panel sits in its top-left corner
- [ ] Game moved to monitor 2, then F6 twice: panel sits in its corner there
- [ ] With different scaling on the two monitors (for example 150% and 100%): the whole
      panel is visible and readable on both, also with a long item
- [ ] After switching to windowed mode, then F6 twice: panel follows the game's corner

## If something fails

- **Nothing reacts to F6 or F7:** the panel may say another program already uses a key.
  Close other PoE tools and try again.
- **F7 says the game copied nothing on a real item:** check whether Ctrl+C on that item
  copies it when OpenExile is closed. Also check whether the game runs as administrator;
  Windows then blocks keys from a normal program.
- **Overlay not visible over the game:** check the game is not in exclusive fullscreen.

## Rebuild after a code change

```powershell
npm run tauri build -- --no-bundle
```

If this fails with `cargo ... program not found`, see the PATH note in
[PLAN.md](PLAN.md#overlay-test-result).
