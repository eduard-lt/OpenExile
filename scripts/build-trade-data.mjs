// Builds src-tauri/data/trade.json: the trade site's searchable modifier stats (explicit,
// implicit, enchant and rune) and its
// item base types and unique names, so the item trade search can build a search without
// asking the trade site for them each time. Run by hand after a game update:
// `npm run trade-data`. The output is committed and shipped with the app.
// See "Item trade search" in docs/PLAN.md.

import { mkdir, writeFile } from "node:fs/promises";

const SITE = "https://www.pathofexile.com/api/trade2/data";
const USER_AGENT = "OpenExile/0.1.0 (+https://github.com/eduard-lt/OpenExile)";
const NOTICE =
  "Game data belongs to Grinding Gear Games and is not covered by OpenExile's GPL-3.0 license. " +
  "Taken from the official trade site's item and stat lists.";

async function fetchJson(path) {
  const response = await fetch(`${SITE}/${path}`, { headers: { "User-Agent": USER_AGENT } });
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return response.json();
}

const stats = await fetchJson("stats");
const items = await fetchJson("items");

// The stat groups the price check matches modifier lines against (see trade.rs).
const GROUPS = ["explicit", "implicit", "enchant", "rune"];
const statList = stats.result
  .filter((group) => GROUPS.includes(group.id))
  .flatMap((group) => group.entries)
  // Stats with a fixed list of options (such as "Allocates #") cannot be matched from text.
  .filter((entry) => !entry.option)
  .map(({ id, text }) => [id, text]);

const bases = new Set();
const uniques = new Map();
for (const group of items.result) {
  for (const entry of group.entries) {
    if (entry.flags?.unique) uniques.set(`${entry.name}\n${entry.type}`, [entry.name, entry.type]);
    else bases.add(entry.type);
  }
}

const data = {
  notice: NOTICE,
  source: `${SITE}/stats and ${SITE}/items, ${new Date().toISOString().slice(0, 10)}`,
  stats: statList,
  bases: [...bases].sort(),
  uniques: [...uniques.values()],
};
const output = new URL("../src-tauri/data/trade.json", import.meta.url);
await mkdir(new URL(".", output), { recursive: true });
await writeFile(output, JSON.stringify(data) + "\n");
console.log(`${statList.length} stats, ${bases.size} bases, ${uniques.size} uniques`);
