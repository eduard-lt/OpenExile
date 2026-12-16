# Quick tools test

For favorites and the notes overlay (0.1 step 4, without trade links). Start the app as
usual and play in windowed or windowed fullscreen. Your settings file keeps everything
from before: presets, hotkeys and options.

Write down anything that looks wrong. Screenshots are fine.

## 1. Favorites in the main window

- [ ] Open the **Favorites** tab. With no favorites it says so.
- [ ] Add a favorite with a name and a link you use (a build guide, a poe.ninja page, a
      trade search you made on the trade site). It appears in the list.
- [ ] Add one with no name. The list shows the site name instead (such as `poe.ninja`).
- [ ] Try to add `poe.ninja` (no `https://`) or `file:///C:/`. It is refused with a
      message, and nothing is added.
- [ ] Click **Open**. The link opens in your default browser.
- [ ] **Edit** one: change the name or link and click Save. Cancel leaves it as it was.
- [ ] Move one with **↑** and **↓**.
- [ ] Click **Delete** once: it asks "Sure?". Click again to delete. Clicking elsewhere
      in between cancels.
- [ ] Close and start the app again. The favorites are still there, in the same order.

## 2. Favorites in game

- [ ] In game, press **F8**. Below the saved searches there is a **Favorites** section,
      in the same order as in the main window.
- [ ] Click a favorite. It opens in your browser and the browser comes to the front.
      Note whether the browser came to the front or only flashed in the taskbar.
- [ ] Back in the game, the list is closed and the hotkeys work again.
- [ ] With favorites but no saved searches, the list still shows the favorites (and says
      there are no saved searches).

## 3. Notes in the main window

- [ ] Open the **Notes** tab. With no notes it says so. Click **+ New note**.
- [ ] Type a name and some lines of text (a leveling route, for example). Switch to
      another tab and back: the text is kept.
- [ ] Add a second and third note. The first one is marked **in game**.
- [ ] Select another note and click **Show this one in game**. The mark moves.
- [ ] Move notes with ↑ and ↓: the **in game** mark stays on the same note.
- [ ] Delete a note (click Delete twice). The **in game** mark stays on the same note, or
      moves to a neighbour if you deleted the shown one.
- [ ] Close and start the app again. Notes and the chosen note are still there.

## 4. Notes over the game

- [ ] In game, press **F9**. The chosen note appears on the right side of the game,
      below the minimap, with its name and "1 of 3" style position.
- [ ] You can play normally while it is shown: clicks on the note reach the game (try
      clicking on the ground under it), and keys go to the game. The note never takes
      the focus.
- [ ] Press **F9** again. The note disappears.
- [ ] With the note shown, Alt+Tab to another program. The note disappears. Back in the
      game, it comes back.
- [ ] With no notes at all, F9 shows "No notes yet" and where to write them.
- [ ] A very long note is cut off at the bottom of the game (it cannot scroll, since it
      takes no clicks). Say whether that is a problem.
- [ ] Edit the shown note in the main window while it is on screen. The note in game
      updates.
- [ ] With the status overlay (F6) and the notes both on, they do not overlap.
- [ ] Open the F8 list while the note is shown: the note stays up.

## 5. Next note (optional key)

- [ ] On the **Hotkeys** page, set **Next note** to a key, such as Shift+F9.
- [ ] In game, with the notes shown, press it. The next note appears; after the last one
      it goes back to the first. The **in game** mark in the main window follows.
- [ ] With the notes hidden, the key does nothing.

## 6. Hotkeys and frame rate

- [ ] **Hotkeys** page: **Show or hide notes** shows F9, **Next note** shows "Not set".
      Change F9 to another key; the new key works and F9 no longer does.
- [ ] Outside the game, F9 works normally in other programs.
- [ ] The status overlay's key line lists the notes key.
- [ ] Frame rate with the notes hidden is the same as before (about 128 fps in the
      earlier measurement with the status overlay shown). With the note shown, note the
      frame rate too.
- [ ] If you had set F9 for another action before this version, the app now says the
      hotkeys could not be used and falls back to the defaults. Note if this happens.
