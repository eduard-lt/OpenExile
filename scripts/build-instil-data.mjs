// Builds src/mechanics/delirium/instil.json: every passive an amulet can be instilled with,
// its three Liquid Emotions in order, and what it does. Read by hand from PoE2DB after a game
// update (`npm run instil-data`); the app itself never asks PoE2DB for it.

import { writeFile } from "node:fs/promises";

const PAGE = "https://poe2db.tw/us/Liquid_Emotions";
const USER_AGENT = "OpenExile/0.1.0 (+https://github.com/eduard-lt/OpenExile)";
/** The order of src/mechanics/delirium/emotions.ts; a recipe is three of these letters. */
const EMOTIONS = "Ire Guilt Greed Paranoia Envy Disgust Despair Fear Suffering Isolation Melancholy Ferocity Contempt".split(" ");
const LETTERS = "abcdefghijklm";

const response = await fetch(PAGE, { headers: { "User-Agent": USER_AGENT } });
if (!response.ok) throw new Error(`${PAGE}: HTTP ${response.status}`);
const html = await response.text();

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", "#039": "'", nbsp: " " };
const plain = (part) =>
  part
    .replace(/<br\s*\/?>/g, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&([\w#]+);/g, (all, name) => ENTITIES[name] ?? all)
    .replace(/—/g, "-")
    .replace(/\s+/g, " ")
    .trim();

const passives = new Map();
for (const card of html.split('<a class="PassiveSkills"').slice(1)) {
  const name = plain(card.slice(card.indexOf(">") + 1, card.indexOf("</a>")));
  const recipe = card.match(/Liquid Emotions<\/span>: <span class='text-type'>(.*?)<\/span>/s);
  if (!name || !recipe) continue;
  const code = plain(recipe[1]).split(", ").map((emotion) => LETTERS[EMOTIONS.indexOf(emotion)]).join("");
  if (!/^[a-m]{3}$/.test(code)) throw new Error(`${name}: unknown Emotion in "${plain(recipe[1])}"`);
  const effect = [...card.matchAll(/<div class="implicitMod">(.*?)<\/div>/gs)]
    .map((line) => plain(line[1]))
    // PoE2DB adds the game's internal names for some lines, such as "can see monster categories [1]".
    .filter((line) => !/\[-?\d+\]$/.test(line))
    .join("; ");
  passives.set(name + code, [name, code, effect]);
}
if (passives.size < 500) throw new Error(`Only ${passives.size} passives found: the page has changed.`);

const rows = [...passives.values()].sort((a, b) => a[0].localeCompare(b[0], "en"));
const data = {
  notice: "Game data belongs to Grinding Gear Games and is not covered by OpenExile's GPL-3.0 license.",
  source: `${PAGE}, ${new Date().toISOString().slice(0, 10)}`,
};
const head = JSON.stringify(data).slice(0, -1);
await writeFile(
  new URL("../src/mechanics/delirium/instil.json", import.meta.url),
  `${head},"passives":[\n${rows.map((row) => JSON.stringify(row)).join(",\n")}\n]}\n`,
);
console.log(`${rows.length} passives`);
