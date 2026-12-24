# Penpot designs

Pages are drawn in [Penpot](https://penpot.app) before they are built. `mechanics-layout.mjs`
draws the Mechanics overview and the layout every mechanic shares, with the pictures and texts
from `src/mechanics/`, and writes a `.penpot` file.

```sh
npm install --no-save @penpot/library
node design/penpot/mechanics-layout.mjs mechanics-layout.penpot
node design/penpot/mechanics-list.mjs mechanics-list.penpot # rail list, pins, pictures
```

Import the file at design.penpot.app: Dashboard, project menu, Import Penpot files. The boards
use Source Sans, because Penpot has no Segoe UI.
