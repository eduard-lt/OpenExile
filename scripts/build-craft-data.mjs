// Builds the crafting simulator's data file from the RePoE PoE2 export: which prefixes and
// suffixes can roll on each base, with their tiers, item levels and text.
// Run by hand when the game updates: `npm run craft-data`.
// The output is committed and shipped with the app; the app never downloads it.
// See "Crafting simulator" in docs/PLAN.md.
//
// RePoE's spawn weights for PoE2 are only 1 (can roll) or 0 (cannot): the real weights are
// kept on GGG's servers. Weights come from src/data/craft-weights.json instead.
//
// REPOE_DIR=/path/to/poe2/data reads a local copy (the repoe-fork/poe2 repository's data
// folder) instead of the website.

import { readFile, writeFile } from "node:fs/promises";

const SOURCE = "https://repoe-fork.github.io/poe2";
const LOCAL = process.env.REPOE_DIR;

const NOTICE =
  "Game data belongs to Grinding Gear Games and is not covered by OpenExile's GPL-3.0 license. " +
  "Extracted by RePoE (https://github.com/repoe-fork/repoe, code under MIT).";

async function fetchJson(name) {
  if (LOCAL) return JSON.parse(await readFile(`${LOCAL}/${name}.json`, "utf8"));
  const response = await fetch(`${SOURCE}/${name}.min.json`);
  if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
  return response.json();
}

async function gameVersion() {
  if (LOCAL) return (await readFile(`${LOCAL}/../version.txt`, "utf8").catch(() => "unknown")).trim();
  const response = await fetch(`${SOURCE}/`);
  const match = /PoE2 version ([\d.]+)/.exec(await response.text());
  return match ? match[1] : "unknown";
}

/** "[Rarity|Magic and Rare] Monsters" -> "Magic and Rare Monsters" */
function plain(line) {
  return line.replace(/\[([^\]|]*\|)?([^\]]*)\]/g, "$2");
}

/** "(60-56)% reduced" -> "(56-60)% reduced": RePoE keeps the stat's sign order. */
function ordered(line) {
  return line.replace(/\((-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)\)/g, (all, a, b) =>
    Number(a) > Number(b) ? `(${b}-${a})` : all,
  );
}

// Item classes the simulator covers, in the order shown, with the group they belong to.
const CLASSES = [
  ["Weapons", ["One Hand Swords", "Two Hand Swords", "One Hand Axes", "Two Hand Axes", "One Hand Maces",
    "Two Hand Maces", "Daggers", "Claws", "Spears", "Flails", "Quarterstaves", "Bows", "Crossbows",
    "Talismans", "Traps", "Wands", "Staves", "Sceptres"]],
  ["Off hand", ["Quivers", "Foci", "Bucklers", "Targes", "Crest Shields", "Tower Shields"]],
  ["Armour", ["Helmets", "Body Armours", "Gloves", "Boots"]],
  ["Jewellery", ["Amulets", "Rings", "Belts"]],
  ["Other", ["Jewels", "Charms", "Life Flasks", "Mana Flasks"]],
];

const [mods, modsByBase, baseItems, version] = await Promise.all([
  fetchJson("mods"),
  fetchJson("mods_by_base"),
  fetchJson("base_items"),
  gameVersion(),
]);

// Desecrated modifiers (Abyssal bones); most belong to one of three Abyssal lords. They roll
// on a base when the first of their spawn tags that the base has carries a weight above 0.
const LORDS = { kurgal_mod: "Kurgal", amanamu_mod: "Amanamu", ulaman_mod: "Ulaman" };
const desecrated = Object.entries(mods).filter(
  ([, mod]) =>
    mod.domain === "desecrated" &&
    (mod.generation_type === "prefix" || mod.generation_type === "suffix"),
);
const lordOf = (mod) => LORDS[(mod.spawn_weights ?? []).find((s) => s.tag in LORDS)?.tag];

function rollsOn(mod, tags) {
  for (const s of mod.spawn_weights ?? []) if (tags.has(s.tag)) return s.weight > 0;
  return false;
}

const usedMods = new Set();
const pools = [];
const poolIndex = new Map();
const classes = [];

for (const [group, names] of CLASSES) {
  for (const name of names) {
    const sets = modsByBase[name];
    if (!sets) {
      console.warn(`No mod pools for ${name}`);
      continue;
    }
    const bases = [];
    for (const [tagKey, set] of Object.entries(sets)) {
      const released = set.bases
        .map((id) => baseItems[id])
        .filter((base) => base && base.release_state === "released" && base.name);
      if (!released.length) continue;
      const pool = { prefix: [], suffix: [], desecrated: [] };
      for (const kind of ["prefix", "suffix"]) {
        for (const tiers of Object.values(set.mods[kind] ?? {})) {
          for (const id of Object.keys(tiers)) {
            pool[kind].push(id);
            usedMods.add(id);
          }
        }
        pool[kind].sort();
      }
      if (!pool.prefix.length && !pool.suffix.length) continue;
      const tags = new Set(tagKey.split(","));
      for (const [id, mod] of desecrated) {
        if (rollsOn(mod, tags)) {
          pool.desecrated.push(id);
          usedMods.add(id);
        }
      }
      pool.desecrated.sort();
      const key = JSON.stringify(pool);
      if (!poolIndex.has(key)) {
        poolIndex.set(key, pools.length);
        pools.push(pool);
      }
      for (const base of released) {
        bases.push({ name: base.name, level: base.drop_level, pool: poolIndex.get(key) });
      }
    }
    if (!bases.length) continue;
    // One entry per name: the same name can appear under two tag sets (rare, but seen).
    const byName = new Map();
    for (const base of bases) if (!byName.has(base.name)) byName.set(base.name, base);
    classes.push({
      name,
      group,
      bases: [...byName.values()].sort((a, b) => a.level - b.level || a.name.localeCompare(b.name)),
    });
  }
}

// Mods as arrays to keep the file small: index in `mods`, referenced from pools.
const ids = [...usedMods].sort();
const at = new Map(ids.map((id, n) => [id, n]));
const outMods = ids.map((id) => {
  const mod = mods[id];
  return {
    id,
    name: mod.name,
    kind: mod.generation_type,
    family: mod.type,
    groups: mod.groups,
    level: mod.required_level,
    tags: mod.implicit_tags ?? [],
    text: ordered(plain(mod.text ?? "")),
    ...(mod.domain === "desecrated" ? { lord: lordOf(mod) } : {}),
  };
});

const out = {
  notice: NOTICE,
  source: `${SOURCE}/ (game version ${version})`,
  version,
  mods: outMods,
  pools: pools.map((pool) => ({
    prefix: pool.prefix.map((id) => at.get(id)),
    suffix: pool.suffix.map((id) => at.get(id)),
    desecrated: pool.desecrated.map((id) => at.get(id)),
  })),
  classes,
};

await writeFile("src/data/craft-data.json", JSON.stringify(out) + "\n");
console.log(
  `craft-data.json: ${classes.length} item classes, ${pools.length} pools, ${outMods.length} mods (game ${version})`,
);
