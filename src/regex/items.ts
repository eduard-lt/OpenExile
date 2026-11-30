import relicData from "../data/relic-mods.json" with { type: "json" };
import tabletData from "../data/tablet-mods.json" with { type: "json" };
import waystoneData from "../data/waystone-mods.json" with { type: "json" };
import { leastShared, shortestUnique } from "./search.ts";

/** Shape of the files written by scripts/build-regex-data.mjs. */
interface ItemData {
  notice: string;
  source: string;
  bases: string[];
  families: {
    id: string;
    kind: string;
    section: string;
    names: string[];
    effects: string[];
    bonuses: string[];
  }[];
}

export interface ItemMod {
  id: string;
  section: string;
  names: string[];
  effects: string[];
  /** Search piece that finds this modifier and nothing else on this kind of item. */
  token: string;
  /**
   * Modifiers the piece also finds. Only when this modifier's text sits word for word
   * inside theirs, as "additional Azmeri Spirit" inside "additional Azmeri Spirits".
   */
  alsoMatches: string[];
}

export interface SearchItem {
  id: string;
  title: string;
  mods: ItemMod[];
  notice: string;
  source: string;
}

/** Text on any item, in the advanced description. */
const COMMON_TEXT = [
  "Rarity: Normal",
  "Rarity: Magic",
  "Rarity: Rare",
  "Rarity: Unique",
  "Item Level: #",
  "Unidentified",
  "Corrupted",
  "Mirrored",
  'Prefix Modifier "#" (Tier: #)',
  'Suffix Modifier "#" (Tier: #)',
  "Implicit Modifier",
  "Unique Modifier",
  "Note:",
];

/**
 * Other text on each item that a search piece must not match. Written from memory of the
 * items, not checked against copied items yet (see docs/REGEX-TEST.md).
 */
const ITEM_TEXT: Record<string, string[]> = {
  waystones: [
    "Item Class: Waystones",
    "Waystone Tier: #",
    "Revives Available: #",
    "Item Quantity: +#%",
    "Item Rarity: +#%",
    "Waystone Drop Chance: +#%",
    "Monster Pack Size: +#%",
    "Magic Monsters: +#%",
    "Rare Monsters: +#%",
    "Area Level: #",
    "Monster Level: #",
    "Can be used in a Map Device, allowing you to enter a Map. Waystones can only be used once.",
  ],
  tablets: [
    "Item Class: Tablet",
    "Uses Remaining: #",
    "Can be used in a completed Tower to influence surrounding Maps. Tablets are consumed once placed into a Tower.",
  ],
  relics: [
    "Item Class: Relics",
    "Place this item on the Relic Altar at the start of the Trial of the Sekhemas",
    "Requires: Level #",
  ],
};

function prepare(id: string, title: string, data: ItemData): SearchItem {
  const mods = data.families.map((family) => {
    const others = data.families.filter((other) => other !== family);
    const fixed = [...COMMON_TEXT, ...ITEM_TEXT[id], ...data.bases, ...family.bonuses];
    const otherText = others.map((other) => [...other.names, ...other.effects, ...other.bonuses]);

    const unique = shortestUnique(family.effects, [...fixed, ...otherText.flat()]);
    const found = unique
      ? { piece: unique, shared: [] }
      : leastShared(family.effects, fixed, otherText);
    if (!found) throw new Error(`No search piece for ${title} modifier ${family.id}`);
    return {
      id: family.id,
      section: family.section,
      names: family.names,
      effects: family.effects,
      token: found.piece,
      alsoMatches: found.shared.map((index) => others[index].effects[0]),
    };
  });
  return { id, title, mods, notice: data.notice, source: data.source };
}

export const searchItems: SearchItem[] = [
  prepare("waystones", "Waystones", waystoneData),
  prepare("tablets", "Tablets", tabletData),
  prepare("relics", "Relics", relicData),
];
