// Builds the small data files the regex builders need from the RePoE PoE2 export.
// Run by hand when the game updates: `npm run regex-data`.
// The output is committed and shipped with the app; the app never downloads it.
// See "Regex builder data" in docs/PLAN.md.

import { writeFile } from "node:fs/promises";

const SOURCE = "https://repoe-fork.github.io/poe2";

const NOTICE =
  "Game data belongs to Grinding Gear Games and is not covered by OpenExile's GPL-3.0 license. " +
  "Extracted by RePoE (https://github.com/repoe-fork/repoe, code under MIT).";

async function fetchJson(path) {
  const response = await fetch(`${SOURCE}/${path}`);
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return response.json();
}

async function gameVersion() {
  const response = await fetch(`${SOURCE}/`);
  const match = /PoE2 version ([\d.]+)/.exec(await response.text());
  return match ? match[1] : "unknown";
}

/** "[Rarity|Magic and Rare] Monsters" -> "Magic and Rare Monsters" */
function plain(line) {
  return line.replace(/\[([^\]|]*\|)?([^\]]*)\]/g, "$2");
}

/** Values change between items and tiers, so they become "#". */
function template(line) {
  return plain(line)
    .replace(/\(-?\d+(\.\d+)?--?\d+(\.\d+)?\)/g, "#")
    .replace(/\d+(\.\d+)?/g, "#");
}

const spawnTags = (mod) =>
  (mod.spawn_weights ?? []).filter((s) => s.weight > 0).map((s) => s.tag);

const kindOf = (mod) =>
  mod.generation_type === "prefix" || mod.generation_type === "suffix"
    ? mod.generation_type
    : "other";

const KIND_TITLES = { prefix: "Prefixes", suffix: "Suffixes", other: "Other" };

const [mods, baseItems, version] = await Promise.all([
  fetchJson("mods.min.json"),
  fetchJson("base_items.min.json"),
  gameVersion(),
]);

const released = Object.values(baseItems).filter((base) => base.release_state === "released");
const baseNames = (itemClass) =>
  [...new Set(released.filter((b) => b.item_class === itemClass).map((b) => b.name))].sort();

/** Tablet name for a tablet tag, such as "tower_augment_breach" -> "Breach Tablet". */
function tabletName(tag) {
  const base = released.find((b) => b.item_class === "TowerAugmentation" && b.tags.includes(tag));
  return base?.name;
}

const ITEMS = [
  {
    file: "waystone-mods.json",
    // Waystone affixes spawn on the map_key_* tags that Waystone base items carry.
    match: (mod) => mod.domain === "area" && spawnTags(mod).some((t) => t.startsWith("map_key")),
    bases: baseNames("Map").filter((name) => name.startsWith("Waystone")),
    section: (kind) => KIND_TITLES[kind],
  },
  {
    file: "tablet-mods.json",
    match: (mod) => mod.domain === "tablet" && spawnTags(mod).length > 0,
    bases: baseNames("TowerAugmentation"),
    // Tablet suffixes beyond the common ones belong to one kind of tablet.
    section: (kind, tags) => {
      if (kind !== "suffix") return KIND_TITLES[kind];
      const own = tags
        .filter((tag) => tag.startsWith("tower_augment_"))
        .map(tabletName)
        .find(Boolean);
      return own ? `Suffixes: ${own} only` : "Suffixes: any tablet";
    },
  },
  {
    file: "relic-mods.json",
    match: (mod) => mod.domain === "sanctum_relic" && spawnTags(mod).length > 0,
    bases: baseNames("Relic"),
    section: (kind) => KIND_TITLES[kind],
  },
];

function build(item) {
  // One family per kind of modifier, across its tiers.
  const families = new Map();
  for (const [id, mod] of Object.entries(mods)) {
    if (!mod.text || !item.match(mod)) continue;
    const lines = mod.text.split("\n").map(template);
    const key = `${mod.groups[0]}|${lines[0]}`;
    let family = families.get(key);
    if (!family) {
      family = { id: id.replace(/\d+$/, ""), kind: kindOf(mod), tags: [], names: new Set(), lines };
      families.set(key, family);
    }
    // Some tiers are stored as "unique" though the item shows them as a prefix or suffix.
    if (kindOf(mod) !== "other") family.kind = kindOf(mod);
    family.tags.push(...spawnTags(mod));
    if (mod.name) family.names.add(mod.name);
  }

  // Lines on several families (such as "#% more Waystones found in Area") are bonus lines.
  // Only lines unique to a family can identify it.
  const lineCount = new Map();
  for (const family of families.values()) {
    for (const line of new Set(family.lines)) lineCount.set(line, (lineCount.get(line) ?? 0) + 1);
  }

  const output = {
    notice: NOTICE,
    source: `${SOURCE}/ (game version ${version})`,
    bases: item.bases,
    families: [...families.values()]
      .map((family) => ({
        id: family.id,
        kind: family.kind,
        section: item.section(family.kind, family.tags),
        names: [...family.names].sort(),
        effects: family.lines.filter((line) => lineCount.get(line) === 1),
        bonuses: family.lines.filter((line) => lineCount.get(line) > 1),
      }))
      .sort(
        (a, b) =>
          a.section.localeCompare(b.section) || (a.effects[0] ?? "").localeCompare(b.effects[0] ?? ""),
      ),
  };

  const missing = output.families.filter((family) => family.effects.length === 0);
  if (missing.length) {
    throw new Error(`${item.file}: no unique line for ${missing.map((f) => f.id).join(", ")}`);
  }
  return output;
}

// Every stat line gear can roll, for the campaign and vendor builders: a search piece
// for one stat is checked against all the others.
const gearLines = new Set();
for (const mod of Object.values(mods)) {
  if (mod.domain !== "item" || !mod.text || spawnTags(mod).length === 0) continue;
  if (mod.generation_type !== "prefix" && mod.generation_type !== "suffix") continue;
  for (const line of mod.text.split("\n")) gearLines.add(template(line));
}
await writeFile(
  new URL("../src/data/gear-lines.json", import.meta.url),
  JSON.stringify(
    { notice: NOTICE, source: `${SOURCE}/ (game version ${version})`, lines: [...gearLines].sort() },
    null,
    2,
  ) + "\n",
);
console.log(`gear-lines.json: ${gearLines.size} stat lines (game ${version}).`);

for (const item of ITEMS) {
  const output = build(item);
  await writeFile(new URL(`../src/data/${item.file}`, import.meta.url), JSON.stringify(output, null, 2) + "\n");
  console.log(`${item.file}: ${output.families.length} modifier families (game ${version}).`);
}
