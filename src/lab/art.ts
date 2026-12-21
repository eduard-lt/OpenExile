import data from "./art/catalog.json";
import type { Character } from "./character.ts";

const gems: Record<string,number> = data.g;
const bases: Record<string,number> = data.b;
const uniques: Record<string,number> = data.u;

export function gemCell(gem?: { artId?: string; id?: string }) {
  return gems[gem?.artId ?? ""] ?? gems[gem?.id ?? ""];
}

export function itemCell(item?: Character["inventory"][number], emptySlot = "") {
  if (!item) return bases["Metadata/Items/" + silhouettes[emptySlot]];
  const unique = item.rarity === "UNIQUE" ? uniques[item.title ?? ""] : undefined;
  return unique ?? bases[item.baseId ?? ""];
}

// Equipment for empty slots is displayed dimmed and never counted as equipped.
const silhouettes: Record<string,string> = {
  "Weapon 1": "Weapons/OneHandWeapons/OneHandSwords/FourOneHandSword1",
  "Weapon 2": "Armours/Shields/FourShieldStr1",
  Helmet: "Armours/Helmets/FourHelmetStr1",
  "Body Armour": "Armours/BodyArmours/FourBodyStr1",
  Amulet: "Amulets/FourAmulet1",
  "Ring 1": "Rings/FourRing1",
  "Ring 2": "Rings/FourRing10",
  Gloves: "Armours/Gloves/FourGlovesDexInt2",
  Belt: "Belts/FourBelt1",
  Boots: "Armours/Boots/FourBootsDex1",
  "Flask 1": "Flasks/FourFlaskLife1",
  "Flask 2": "Flasks/FourFlaskMana1",
  "Charm 1": "Flasks/FourCharm1",
  "Charm 2": "Flasks/FourCharm2",
  "Charm 3": "Flasks/FourCharm3",
};

// Column, row, width, and height in the inventory.
export const layout: Record<string, [number, number, number, number]> = {
  "Weapon 1": [1,2,4,8], Helmet: [8,1,4,4], "Weapon 2": [15,2,4,8],
  "Body Armour": [8,5,4,6], Amulet: [12,5,2,2],
  "Ring 1": [6,8,2,2], "Ring 2": [12,8,2,2],
  Gloves: [4,10,4,4], Belt: [8,11,4,3], Boots: [12,10,4,4],
  "Flask 1": [3,14,2,4], "Flask 2": [15,14,2,4],
  "Charm 1": [7,15,2,2], "Charm 2": [9,15,2,2], "Charm 3": [11,15,2,2],
};
