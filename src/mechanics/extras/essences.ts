// Essences: which one fits an item, and what to do with one you found. Names, items and values
// are the game's own data (PoE2DB, patch 1.0.1); the advice is our own judgement from guides.
import type { ExtraArtName } from "./glyphs.ts";

export const SLOTS = {
  "one-hand": { name: "One-handed", art: "axe" },
  "two-hand": { name: "Two-handed", art: "hammer" },
  bow: { name: "Bow", art: "bow" },
  crossbow: { name: "Crossbow", art: "crossbow" },
  wand: { name: "Wand", art: "wand" },
  staff: { name: "Staff", art: "staff" },
  sceptre: { name: "Sceptre", art: "sceptre" },
  focus: { name: "Focus", art: "focus" },
  shield: { name: "Shield", art: "shield" },
  quiver: { name: "Quiver", art: "quiver" },
  helmet: { name: "Helmet", art: "helmet" },
  body: { name: "Body Armour", art: "body" },
  gloves: { name: "Gloves", art: "gloves" },
  boots: { name: "Boots", art: "boots" },
  belt: { name: "Belt", art: "belt" },
  amulet: { name: "Amulet", art: "amulet" },
  ring: { name: "Ring", art: "ring" },
} as const satisfies Record<string, { name: string; art: ExtraArtName }>;
export type Slot = keyof typeof SLOTS;

const ONE: Slot[] = ["one-hand", "bow"];
const TWO: Slot[] = ["two-hand", "crossbow"];
const MARTIAL: Slot[] = [...ONE, ...TWO];
const ARMOUR: Slot[] = ["helmet", "body", "gloves", "boots", "shield", "focus"];
const JEWELLERY: Slot[] = ["amulet", "ring"];
const WORN: Slot[] = [...ARMOUR, "belt", ...JEWELLERY];
const ALL = Object.keys(SLOTS) as Slot[];

/** Lesser to Greater go on a magic item, Perfect and corrupted ones on a rare. */
export type Grade = "greater" | "normal" | "perfect" | "corrupted";
export interface Fit {
  essence: string;
  grade: Grade;
  slots: readonly Slot[];
  effect: string;
}
const fit = (grade: Grade, essence: string, ...rows: [readonly Slot[], string][]): Fit[] =>
  rows.map(([slots, effect]) => ({ essence, grade, slots, effect }));

/** The best grade below Perfect for each item, then Perfect, then the ones from corruption. */
export const FITS: Fit[] = [
  ...fit("greater", "the Body", [["belt", "body", "helmet", "shield"], "+120 to 139 Life"], [["amulet", "boots", "gloves"], "+100 to 119 Life"]),
  ...fit("normal", "the Body", [["ring"], "+80 to 99 Life"]),
  ...fit("greater", "the Mind", [["belt", "boots", "gloves", "helmet"], "+80 to 89 Mana"], [JEWELLERY, "+90 to 104 Mana"]),
  ...fit("greater", "Enhancement", [ARMOUR, "+68 to 79% defences"]),
  ...fit("greater", "Insulation", [WORN, "+31 to 35% Fire Resistance"]),
  ...fit("greater", "Thawing", [WORN, "+31 to 35% Cold Resistance"]),
  ...fit("greater", "Grounding", [WORN, "+31 to 35% Lightning Resistance"]),
  ...fit("greater", "Ruin", [WORN, "+16 to 19% Chaos Resistance"]),
  ...fit("greater", "Opulence", [["boots", "gloves", "helmet", ...JEWELLERY], "+15 to 18% Rarity of Items"]),
  ...fit("greater", "Abrasion", [ONE, "16-24 to 28-42 Physical Damage"], [TWO, "21-32 to 36-54 Physical Damage"]),
  ...fit("greater", "Flames", [ONE, "35-44 to 56-71 Fire Damage"], [TWO, "51-64 to 77-98 Fire Damage"]),
  ...fit("greater", "Ice", [ONE, "31-38 to 47-59 Cold Damage"], [TWO, "42-53 to 64-81 Cold Damage"]),
  ...fit("greater", "Electricity", [ONE, "1-6 to 85-107 Lightning Damage"], [TWO, "1-8 to 117-149 Lightning Damage"]),
  ...fit("greater", "Haste", [["one-hand", "two-hand"], "+23 to 25% Attack Speed"], [["bow", "crossbow"], "+14 to 16% Attack Speed"]),
  ...fit("greater", "Seeking", [MARTIAL, "+37 to 46% Critical Hit Chance"], [["focus", "wand"], "+47 to 53% Spell Critical Hit Chance"], [["staff"], "+70 to 79% Spell Critical Hit Chance"]),
  ...fit("greater", "Battle", [[...MARTIAL, "gloves", "quiver"], "+237 to 346 Accuracy"]),
  ...fit("greater", "Sorcery", [["wand"], "42 to 46% more Spell Damage"], [["focus"], "18 to 19% more Spell Damage"], [["staff"], "67 to 76% more Spell Damage"]),
  ...fit("greater", "Alacrity", [["focus", "wand"], "+22 to 24% Cast Speed"], [["staff"], "+34 to 37% Cast Speed"]),
  ...fit("greater", "Command", [["sceptre"], "Allies near you: +75 to 89% Damage"]),
  ...fit("greater", "the Infinite", [ALL, "+25 to 27 of one Attribute"]),

  ...fit("perfect", "the Body", [["body"], "+8 to 10% maximum Life"]),
  ...fit("perfect", "the Mind", [["ring"], "+4 to 6% maximum Mana"]),
  ...fit("perfect", "Enhancement", [["amulet"], "+20 to 30% defences from all gear"]),
  ...fit("perfect", "Insulation", [["belt"], "26 to 30% of Fire Damage comes back as Life"]),
  ...fit("perfect", "Thawing", [["helmet"], "26 to 30% of Cold Damage comes back as Life"]),
  ...fit("perfect", "Grounding", [["gloves"], "26 to 30% of Lightning Damage comes back as Life"]),
  ...fit("perfect", "Ruin", [["body"], "10 to 15% of Physical hits taken as Chaos"]),
  ...fit("perfect", "Opulence", [["gloves"], "+10 to 15% Gold from kills"]),
  ...fit("perfect", "Abrasion", [ONE, "15 to 20% extra Damage as Physical"], [TWO, "25 to 33% extra Damage as Physical"]),
  ...fit("perfect", "Flames", [ONE, "15 to 20% extra Damage as Fire"], [TWO, "25 to 33% extra Damage as Fire"]),
  ...fit("perfect", "Ice", [ONE, "15 to 20% extra Damage as Cold"], [TWO, "25 to 33% extra Damage as Cold"]),
  ...fit("perfect", "Electricity", [ONE, "15 to 20% extra Damage as Lightning"], [TWO, "25 to 33% extra Damage as Lightning"]),
  ...fit("perfect", "Battle", [ONE, "+2 to all Attack Skills"], [TWO, "+3 to all Attack Skills"]),
  ...fit("perfect", "Haste", [MARTIAL, "20 to 25% chance of Onslaught on a kill"]),
  ...fit("perfect", "Seeking", [["body"], "Critical Hits hurt you 40 to 50% less"]),
  ...fit("perfect", "Sorcery", [["wand"], "+2 to all Spell Skills"], [["staff"], "+3 to all Spell Skills"]),
  ...fit("perfect", "Alacrity", [["focus", "wand"], "+18 to 20% Mana Cost Efficiency"], [["staff"], "+28 to 32% Mana Cost Efficiency"]),
  ...fit("perfect", "Command", [["sceptre"], "Auras are 15 to 20% stronger"]),
  ...fit("perfect", "the Infinite", [["amulet"], "+7 to 10% of one Attribute"]),

  ...fit(
    "corrupted", "Hysteria",
    [["helmet"], "+1 to all Minion Skills"], [["body"], "64-97 to 98-145 Physical Thorns"], [["gloves"], "+25 to 29% Critical Damage"],
    [["boots"], "+30% Movement Speed"], [["ring"], "+50 to 59% Mana Regeneration"], [["amulet"], "19 to 21% of Damage comes back as Life"],
    [["belt"], "+254 to 304 Stun Threshold"], [["shield"], "+20 to 24% Block chance"], [["quiver"], "+36 to 40% Bow Damage"],
    [["focus"], "+20 to 23% Energy Shield Recharge"],
  ),
  ...fit("corrupted", "Delirium", [["body"], "A random Notable Passive Skill"]),
  ...fit("corrupted", "Horror", [["gloves", "boots"], "Socketed Augments are 60% stronger"]),
  ...fit("corrupted", "Insanity", [["belt"], "Two Enchantments when you corrupt it"]),
];

export function essenceName({ essence, grade }: Fit): string {
  const lead = grade === "greater" ? "Greater " : grade === "perfect" ? "Perfect " : "";
  return `${lead}Essence of ${essence}`;
}

/** Everything an Essence can put on this item, by the item it needs. */
export function fitsFor(slot: Slot): { magic: Fit[]; rare: Fit[] } {
  const all = FITS.filter((row) => row.slots.includes(slot));
  const rare = (row: Fit) => row.grade === "perfect" || row.grade === "corrupted";
  return { magic: all.filter((row) => !rare(row)), rare: all.filter(rare) };
}

export type Place = "crystal" | "bag";
export type Found = "low" | "greater" | "top";
export const PLACES: { id: Place; name: string }[] = [
  { id: "crystal", name: "Still on the monster" },
  { id: "bag", name: "In my bag" },
];
export const FOUND: { id: Found; name: string; detail: string; art: ExtraArtName }[] = [
  { id: "low", name: "Lesser or normal", detail: "Nothing better in sight", art: "essences" },
  { id: "greater", name: "Greater", detail: "At least one", art: "gem" },
  { id: "top", name: "Perfect or corrupted", detail: "Hysteria, Horror, Delirium, Insanity", art: "corrupt" },
];

export interface Advice {
  art: ExtraArtName;
  /** Two or three words: what to do. */
  title: string;
  why: string;
  /** The item it goes on, once it is in the bag. */
  item?: "magic" | "rare";
}
export const ADVICE: Record<Place, Record<Found, Advice>> = {
  crystal: {
    low: { art: "corrupt", title: "Try a Vaal Orb", why: "Little to lose. The fight gets harder." },
    greater: { art: "sword", title: "Just free it", why: "A Vaal Orb can turn it into something you don't want." },
    top: { art: "sword", title: "Just free it", why: "It hardly gets better than this." },
  },
  bag: {
    low: { art: "bag", title: "Use it while you level", why: "Later, sell them in stacks.", item: "magic" },
    greater: { art: "axe", title: "Need its modifier? Use it", why: "If not, sell it.", item: "magic" },
    top: { art: "coins", title: "Check its price first", why: "Use it only on an item you will keep.", item: "rare" },
  },
};

/** What a Vaal Orb on the monster does, with the share two guides give (they name no source). */
export const VAAL: { art: ExtraArtName; name: string; share: number; tone: "good" | "fine" | "bad" }[] = [
  { art: "plus", name: "One more Essence", share: 25, tone: "good" },
  { art: "rise", name: "A better grade", share: 1, tone: "good" },
  { art: "same", name: "Other Essences", share: 35, tone: "fine" },
  { art: "still", name: "No change", share: 4, tone: "fine" },
  { art: "monster", name: "It breaks out at once", share: 35, tone: "bad" },
];
