# Design preview

Look at every window of OpenExile in a normal browser, without Windows, Rust or the game.
The Rust side is faked with sample data (`preview/mock.ts`), so nothing here talks to the
game or the internet. None of this is part of the app.

```sh
npm ci
npm run dev
```

Then open:

| Address | Shows |
|---|---|
| http://localhost:1420/design/gallery/ | Every component in its states, and the page and overlay templates |
| http://localhost:1420/design/preview/main.html | The main window with sample settings |
| http://localhost:1420/design/preview/main.html?state=empty | The main window on first run |
| http://localhost:1420/design/preview/overlay.html?report=item | The status overlay after copying an item (also `report=trade`, `report=error`, `report=ready`, `report=price`, `report=unique` with the market line, `report=whisper` and `report=whisper-rare` for the trading helper, `report=favours` for the Ritual Favours) |
| http://localhost:1420/design/preview/notes.html?note=0 | The notes overlay (`note=2` is an empty note, `state=empty` has no notes) |
| http://localhost:1420/design/preview/presets.html | The saved searches list (`state=empty` for none) |

Main window extras: `?warning=1` shows the settings warning, `?taken=1` a hotkey taken by
another program. Resize the browser to check narrow windows (the app's minimum is 480 px).

The design rules are in [DESIGN.md](../DESIGN.md).
