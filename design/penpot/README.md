# Penpot designs

Pages are drawn in [Penpot](https://penpot.app) before they are built. `mechanics-layout.mjs`
draws the Mechanics overview and the layout every mechanic shares, with the pictures and texts
from `src/mechanics/`, and writes a `.penpot` file. `trials.mjs` does the same for the two Trial tabs.

```sh
npm install --no-save @penpot/library
node design/penpot/mechanics-layout.mjs mechanics-layout.penpot
```

`waystones.mjs` draws the Waystones and Tablets tab the same way.

`conquerors.mjs` draws the Conquerors of Wraeclast tab the same way, with the army picker's own
answers.

`extras.mjs` draws the six map extras (Essences, Azmeri Spirits, Strongboxes, Shrines, Rogue
Exiles, Summoning Circles) the same way, from the tables in `src/mechanics/extras/`.

Import the file at design.penpot.app: Dashboard, project menu, Import Penpot files. The boards
use Source Sans, because Penpot has no Segoe UI.
