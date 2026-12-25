// Builds the bone picker's data file (Mechanics, Abyss): the modifiers that only a bone can
// add, for each kind of item. Reads the crafting simulator's file, so run it after
// `npm run craft-data`, then: `npm run abyss-data`.
// The output is committed and shipped with the app; the app never downloads it.
//
// REPOE_DIR=/path/to/poe2/data reads a local copy instead of the website.

import { readFile, writeFile } from "node:fs/promises";

const SOURCE = "https://repoe-fork.github.io/poe2";
const LOCAL = process.env.REPOE_DIR;

async function fetchJson(name) {
  if (LOCAL) return JSON.parse(await readFile(`${LOCAL}/${name}.json`, "utf8"));
  const response = await fetch(`${SOURCE}/${name}.min.json`);
  if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
  return response.json();
}

const craft = JSON.parse(await readFile("src/data/craft-data.json", "utf8"));
const [mods, baseItems] = await Promise.all([fetchJson("mods"), fetchJson("base_items")]);

/** "[Rarity|Rare] Monsters" -> "Rare Monsters", on one line. */
const plain = (text) => text.replace(/\[([^\]|]*\|)?([^\]]*)\]/g, "$2").replaceAll("\n", ", ");

const DEFENCES = {
  str_armour: "Armour",
  dex_armour: "Evasion",
  int_armour: "Energy Shield",
  str_dex_armour: "Armour and Evasion",
  str_int_armour: "Armour and Energy Shield",
  dex_int_armour: "Evasion and Energy Shield",
};
const WORN = ["Helmets", "Body Armours", "Gloves", "Boots"];

const defenceOf = new Map();
for (const base of Object.values(baseItems)) {
  const tag = (base.tags ?? []).find((t) => t in DEFENCES);
  if (tag && base.name) defenceOf.set(base.name, DEFENCES[tag]);
}

// Each modifier once; the items point at it.
const list = [];
const at = new Map();
function keep(id, side, text, source) {
  if (!at.has(id)) {
    at.set(id, list.length);
    list.push({ side, text, from: source });
  }
  return at.get(id);
}

// Every class, and for worn armour every defence, with the pool most of its bases share.
const kinds = [];
for (const cls of craft.classes) {
  if (cls.group === "Other") continue;
  const byKind = new Map();
  for (const base of cls.bases) {
    const defence = WORN.includes(cls.name) ? defenceOf.get(base.name) : "";
    if (defence === undefined) continue;
    const pools = byKind.get(defence) ?? new Map();
    pools.set(base.pool, (pools.get(base.pool) ?? 0) + 1);
    byKind.set(defence, pools);
  }
  for (const [defence, pools] of byKind) {
    const [pool] = [...pools].sort((a, b) => b[1] - a[1])[0];
    const own = craft.pools[pool].desecrated.map((n) => {
      const mod = craft.mods[n];
      if (!mod.lord) throw new Error(`No lord for ${mod.id}`);
      if (mod.level !== 65) throw new Error(`${mod.id} needs level ${mod.level}: the picker's levels assume 65`);
      return keep(mod.id, mod.kind, mod.text.replaceAll("\n", ", "), mod.lord.toLowerCase());
    });
    kinds.push({ cls: cls.name, ...(defence ? { defence } : {}), mods: own });
  }
}

// Altered Collarbones (Breach) and Preserved Vertebrae (Waystones).
const special = { Amulets: [], Rings: [], Belts: [], Waystones: [] };
const TAGS = { amulet: "Amulets", ring: "Rings", belt: "Belts" };
for (const [id, mod] of Object.entries(mods)) {
  if (mod.domain !== "desecrated" || !mod.text) continue;
  const weights = mod.spawn_weights ?? [];
  if (weights.some((s) => s.tag === "breach_desecration" && s.weight > 0)) {
    const barred = new Set(weights.filter((s) => s.weight === 0).map((s) => s.tag));
    for (const [tag, cls] of Object.entries(TAGS)) {
      if (!barred.has(tag)) special[cls].push(keep(id, mod.generation_type, plain(mod.text), "breach"));
    }
  } else if (weights.some((s) => s.tag === "map" && s.weight > 0)) {
    special.Waystones.push(keep(id, mod.generation_type, plain(mod.text), "waystone"));
  }
}

const out = {
  notice: craft.notice,
  source: craft.source,
  mods: list,
  kinds,
  special,
};
await writeFile("src/data/abyss-mods.json", JSON.stringify(out) + "\n");
console.log(`${list.length} modifiers, ${kinds.length} kinds of item, game version ${craft.version}`);
