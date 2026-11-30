// Builds the small data files the regex builders need from the RePoE PoE2 export.
// Run by hand when the game updates: `node scripts/build-regex-data.mjs`.
// The output is committed and shipped with the app; the app never downloads it.
// See "Regex builder data" in docs/PLAN.md.

import { writeFile } from "node:fs/promises";

const SOURCE = "https://repoe-fork.github.io/poe2";
const OUT = new URL("../src/data/waystone-mods.json", import.meta.url);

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

// Waystone affixes spawn on the map_key_* tags (Waystone base items carry them).
const isWaystoneMod = (mod) =>
  mod.domain === "area" &&
  Boolean(mod.text) &&
  (mod.spawn_weights ?? []).some((s) => s.tag.startsWith("map_key") && s.weight > 0);

const [mods, version] = await Promise.all([fetchJson("mods.min.json"), gameVersion()]);

// One family per kind of modifier, across its tiers.
const families = new Map();
for (const [id, mod] of Object.entries(mods)) {
  if (!isWaystoneMod(mod)) continue;
  const lines = mod.text.split("\n").map(template);
  const key = `${mod.groups[0]}|${lines[0]}`;
  let family = families.get(key);
  if (!family) {
    family = {
      id: id.replace(/\d+$/, ""),
      kind: mod.generation_type,
      names: new Set(),
      lines,
    };
    families.set(key, family);
  }
  // Some tiers are stored as "unique" though the item shows them as a prefix or suffix.
  if (mod.generation_type === "prefix" || mod.generation_type === "suffix") {
    family.kind = mod.generation_type;
  }
  family.names.add(mod.name);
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
  families: [...families.values()]
    .map((family) => ({
      id: family.id,
      kind: family.kind,
      names: [...family.names].sort(),
      effects: family.lines.filter((line) => lineCount.get(line) === 1),
      bonuses: family.lines.filter((line) => lineCount.get(line) > 1),
    }))
    .sort((a, b) => a.kind.localeCompare(b.kind) || a.effects[0].localeCompare(b.effects[0])),
};

const missing = output.families.filter((family) => family.effects.length === 0);
if (missing.length) throw new Error(`No unique line for: ${missing.map((f) => f.id).join(", ")}`);

await writeFile(OUT, JSON.stringify(output, null, 2) + "\n");
console.log(`Wrote ${output.families.length} waystone modifier families (game ${version}).`);
