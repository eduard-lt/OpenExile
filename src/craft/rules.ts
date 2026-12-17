// Crafting rules for the simulator (roadmap Part 5). Everything the simulator knows about
// how currency and omens behave lives in this file, so a patch that changes a rule is a
// data edit here.
//
// Sources, read 2026-12-17, in our own words: conquestcapped "PoE 2 Crafting Guide for
// Beginners" and "Mod Weights and Tiers Explained", mobalytics "Omen crafting", the
// poe2wiki currency pages. The sources disagree in places; every rule marked
// `checked: false` is our best reading and must be checked by the owner in the game.

export type Rarity = "normal" | "magic" | "rare";
export type Kind = "prefix" | "suffix";

/** Most prefixes (and most suffixes) an item may hold, by rarity. */
export const LIMITS: Record<Rarity, number> = { normal: 0, magic: 1, rare: 3 };
/** Jewels hold fewer affixes when rare. */
export const JEWEL_RARE_LIMIT = 2;
/** Fracturing needs a rare with at least this many modifiers. */
export const FRACTURE_MIN_MODS = 4;
/** Alchemy makes a rare with this many modifiers. */
export const ALCHEMY_MODS = 4;

export type CurrencyId =
  | "transmute"
  | "augment"
  | "regal"
  | "alchemy"
  | "exalt"
  | "chaos"
  | "annul"
  | "fracture"
  | "reset";

export type Grade = "normal" | "greater" | "perfect";

export interface Currency {
  id: CurrencyId;
  name: string;
  /** What it does, in a few words. */
  effect: string;
  /** Minimum modifier level for Greater and Perfect versions, when they exist. */
  grades?: Partial<Record<Grade, number>>;
  checked: boolean;
}

export const CURRENCIES: Currency[] = [
  {
    id: "transmute",
    name: "Orb of Transmutation",
    effect: "Normal to magic with one modifier.",
    grades: { normal: 0, greater: 44, perfect: 70 },
    checked: false,
  },
  {
    id: "augment",
    name: "Orb of Augmentation",
    effect: "Adds a modifier to a magic item with room.",
    grades: { normal: 0, greater: 44, perfect: 70 },
    checked: false,
  },
  {
    id: "regal",
    name: "Regal Orb",
    effect: "Magic to rare, keeps its modifiers and adds one.",
    grades: { normal: 0, greater: 35, perfect: 50 },
    checked: false,
  },
  {
    id: "alchemy",
    name: "Orb of Alchemy",
    effect: "Normal or magic to rare with four new modifiers.",
    checked: false,
  },
  {
    id: "exalt",
    name: "Exalted Orb",
    effect: "Adds a modifier to a rare with room.",
    grades: { normal: 0, greater: 35, perfect: 50 },
    checked: false,
  },
  {
    id: "chaos",
    name: "Chaos Orb",
    effect: "Removes a random modifier from a rare and adds a new one.",
    grades: { normal: 0, greater: 35, perfect: 50 },
    checked: false,
  },
  {
    id: "annul",
    name: "Orb of Annulment",
    effect: "Removes a random modifier.",
    checked: false,
  },
  {
    id: "fracture",
    name: "Fracturing Orb",
    effect: "Locks a random modifier on a rare with at least four. Fractured modifiers never change.",
    checked: false,
  },
  {
    id: "reset",
    name: "Start again",
    effect: "Back to a normal item (not a game action; the simulator's own reset).",
    checked: true,
  },
];

export type OmenId =
  | "sinistralExaltation"
  | "dextralExaltation"
  | "greaterExaltation"
  | "homogenisingExaltation"
  | "sinistralCoronation"
  | "dextralCoronation"
  | "homogenisingCoronation"
  | "sinistralAnnulment"
  | "dextralAnnulment"
  | "sinistralErasure"
  | "dextralErasure"
  | "whittling";

export interface Omen {
  id: OmenId;
  name: string;
  /** The currency whose next use it changes. */
  on: CurrencyId;
  effect: string;
  checked: boolean;
}

export const OMENS: Omen[] = [
  { id: "sinistralExaltation", name: "Omen of Sinistral Exaltation", on: "exalt", effect: "Adds a prefix only.", checked: false },
  { id: "dextralExaltation", name: "Omen of Dextral Exaltation", on: "exalt", effect: "Adds a suffix only.", checked: false },
  { id: "greaterExaltation", name: "Omen of Greater Exaltation", on: "exalt", effect: "Adds two modifiers.", checked: false },
  {
    id: "homogenisingExaltation",
    name: "Omen of Homogenising Exaltation",
    on: "exalt",
    effect: "Adds a modifier sharing a tag with one already on the item.",
    checked: false,
  },
  { id: "sinistralCoronation", name: "Omen of Sinistral Coronation", on: "regal", effect: "Adds a prefix only.", checked: false },
  { id: "dextralCoronation", name: "Omen of Dextral Coronation", on: "regal", effect: "Adds a suffix only.", checked: false },
  {
    id: "homogenisingCoronation",
    name: "Omen of Homogenising Coronation",
    on: "regal",
    effect: "Adds a modifier sharing a tag with one already on the item.",
    checked: false,
  },
  { id: "sinistralAnnulment", name: "Omen of Sinistral Annulment", on: "annul", effect: "Removes a prefix only.", checked: false },
  { id: "dextralAnnulment", name: "Omen of Dextral Annulment", on: "annul", effect: "Removes a suffix only.", checked: false },
  { id: "sinistralErasure", name: "Omen of Sinistral Erasure", on: "chaos", effect: "Removes a prefix only.", checked: false },
  { id: "dextralErasure", name: "Omen of Dextral Erasure", on: "chaos", effect: "Removes a suffix only.", checked: false },
  {
    id: "whittling",
    name: "Omen of Whittling",
    on: "chaos",
    effect: "Removes the modifier with the lowest level (not the lowest tier).",
    checked: false,
  },
];

export const CURRENCY = new Map(CURRENCIES.map((c) => [c.id, c]));
export const OMEN = new Map(OMENS.map((o) => [o.id, o]));

/** Not simulated yet; shown on the page so nobody thinks they were forgotten. */
export const NOT_YET = [
  "Essences (guaranteed modifiers)",
  "Desecration with Abyssal bones and its omens",
  "Divine Orb values and Vaal Orb corruption",
  "Catalysts and Omen of Catalysing Exaltation",
];
