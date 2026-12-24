# Penpot designs

Pages are drawn in [Penpot](https://penpot.app) before they are built. `mechanics-layout.mjs`
draws the Mechanics overview and the layout every mechanic shares, with the pictures and texts
from `src/mechanics/`, and writes a `.penpot` file. `trials.mjs` does the same for the two Trial tabs.

```sh
npm install --no-save @penpot/library
node design/penpot/mechanics-layout.mjs mechanics-layout.penpot
node design/penpot/mechanics-list.mjs mechanics-list.penpot # rail list, pins, pictures
```

`waystones.mjs` draws the Waystones and Tablets tab the same way.

`conquerors.mjs` draws the Conquerors of Wraeclast tab the same way, with the army picker's own
answers.

`breach-delirium.mjs` draws the Breach and Delirium tabs, with sample prices.

`abyss.mjs` draws the Abyss tab the same way, with the bone picker's own answers.

`atlas.mjs` draws the Bosses and Keys and the Atlas Masters tabs from the app's own lists.

`extras.mjs` draws the six map extras (Essences, Azmeri Spirits, Strongboxes, Shrines, Rogue
Exiles, Summoning Circles) the same way, from the tables in `src/mechanics/extras/`.

`ritual-temple.mjs` draws the Ritual tab and the Temple picture, with the helper's own answers. It
also needs `npm install --no-save svgpath`.

`temple-import.mjs` draws the overlay card and the planner after F2 reads the Temple Console, from
the owner's own reading (`src/temple/sample-reading.json`).

Import the file at design.penpot.app: Dashboard, project menu, Import Penpot files. The boards
use Source Sans, because Penpot has no Segoe UI.
