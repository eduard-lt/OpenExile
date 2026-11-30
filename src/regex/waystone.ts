import data from "../data/waystone-mods.json" with { type: "json" };
import { shortestUnique } from "./search.ts";

/**
 * Other text on a waystone that a search piece must not match. Written from memory of the
 * item, not checked against a copied waystone yet (see docs/REGEX-TEST.md).
 */
const ITEM_TEXT = [
  "Item Class: Waystones",
  "Rarity: Normal",
  "Rarity: Magic",
  "Rarity: Rare",
  "Waystone (Tier #)",
  "Waystone Tier: #",
  "Revives Available: #",
  "Item Quantity: +#%",
  "Item Rarity: +#%",
  "Waystone Drop Chance: +#%",
  "Monster Pack Size: +#%",
  "Magic Monsters: +#%",
  "Rare Monsters: +#%",
  "Item Level: #",
  "Area Level: #",
  "Monster Level: #",
  "Unidentified",
  "Corrupted",
  "Mirrored",
  "Can be used in a Map Device, allowing you to enter a Map. Waystones can only be used once.",
  'Prefix Modifier "#" (Tier: #)',
  'Suffix Modifier "#" (Tier: #)',
  "Implicit Modifier",
  "Unique Modifier",
  "Note:",
];

export type Kind = "prefix" | "suffix" | "other";

export interface WaystoneMod {
  id: string;
  kind: Kind;
  names: string[];
  effects: string[];
  bonuses: string[];
  /** Search piece that finds this modifier and nothing else on a waystone. */
  token: string;
}

export const source = { notice: data.notice, source: data.source };

export const waystoneMods: WaystoneMod[] = data.families.map((family) => {
  const avoid = [
    ...ITEM_TEXT,
    ...family.bonuses,
    ...data.families
      .filter((other) => other !== family)
      .flatMap((other) => [...other.names, ...other.effects, ...other.bonuses]),
  ];
  const token = shortestUnique(family.effects, avoid);
  if (!token) throw new Error(`No search piece for waystone modifier ${family.id}`);
  const kind: Kind = family.kind === "prefix" || family.kind === "suffix" ? family.kind : "other";
  return { ...family, kind, token };
});
