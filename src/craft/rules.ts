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
  | "essence"
  | "desecrate"
  | "transmute"
  | "augment"
  | "regal"
  | "alchemy"
  | "exalt"
  | "chaos"
  | "annul"
  | "fracture"
  | "reset";

export type Grade = "lesser" | "normal" | "greater" | "perfect" | "gnawed" | "preserved" | "ancient";

export const GRADE_NAMES: Record<Grade, string> = {
  lesser: "Lesser",
  normal: "Normal",
  greater: "Greater",
  perfect: "Perfect",
  gnawed: "Gnawed",
  preserved: "Preserved",
  ancient: "Ancient",
};

/** Item level above which a Gnawed bone no longer works. */
export const GNAWED_MAX_ILVL = 64;
/** An item holds at most this many desecrated modifiers (revealed or not). */
export const MAX_DESECRATED = 1;
/** Options shown when a desecrated modifier is revealed. */
export const REVEAL_OPTIONS = 3;

export interface Currency {
  id: CurrencyId;
  name: string;
  /** What it does, in a few words. */
  effect: string;
  /** Versions of this currency, with the minimum modifier level each one rolls. */
  grades?: Partial<Record<Grade, number>>;
  checked: boolean;
}

export const CURRENCIES: Currency[] = [
  {
    id: "essence",
    name: "Essence",
    effect:
      "Lesser, normal and Greater: magic to rare, adds the essence's modifier. Perfect: on a rare, removes a random modifier and adds the essence's modifier. Pick the modifier the essence names.",
    grades: { lesser: 0, normal: 0, greater: 0, perfect: 0 },
    checked: false,
  },
  {
    id: "desecrate",
    name: "Abyssal bone",
    effect:
      "On a rare: adds a hidden desecrated modifier (one per item); on a full item it first removes a random modifier. Reveal it at the Well of Souls: pick one of three, ordinary modifiers or a lord's. Gnawed bones only up to item level 64; Ancient bones roll level 40 and up.",
    grades: { gnawed: 0, preserved: 0, ancient: 40 },
    checked: false,
  },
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
  | "sinistralCrystallisation"
  | "dextralCrystallisation"
  | "sinistralNecromancy"
  | "dextralNecromancy"
  | "abyssalEchoes"
  | "blackblooded"
  | "liege"
  | "sovereign"
  | "light"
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
  {
    id: "sinistralCrystallisation",
    name: "Omen of Sinistral Crystallisation",
    on: "essence",
    effect: "A Perfect Essence removes a prefix only.",
    checked: false,
  },
  {
    id: "dextralCrystallisation",
    name: "Omen of Dextral Crystallisation",
    on: "essence",
    effect: "A Perfect Essence removes a suffix only.",
    checked: false,
  },
  { id: "sinistralNecromancy", name: "Omen of Sinistral Necromancy", on: "desecrate", effect: "The bone adds a prefix.", checked: false },
  { id: "dextralNecromancy", name: "Omen of Dextral Necromancy", on: "desecrate", effect: "The bone adds a suffix.", checked: false },
  {
    id: "abyssalEchoes",
    name: "Omen of Abyssal Echoes",
    on: "desecrate",
    effect: "Lets you reroll the three reveal options once.",
    checked: false,
  },
  {
    id: "blackblooded",
    name: "Omen of the Blackblooded",
    on: "desecrate",
    effect: "One reveal option is a Kurgal modifier. Weapons and jewellery only.",
    checked: false,
  },
  { id: "liege", name: "Omen of the Liege", on: "desecrate", effect: "One reveal option is an Amanamu modifier. Weapons and jewellery only.", checked: false },
  {
    id: "sovereign",
    name: "Omen of the Sovereign",
    on: "desecrate",
    effect: "One reveal option is an Ulaman modifier. Weapons and jewellery only.",
    checked: false,
  },
  { id: "light", name: "Omen of Light", on: "annul", effect: "Removes only the desecrated modifier.", checked: false },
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
  "Essence-only modifiers (the essence list is not in the game data we use: pick the matching pool modifier)",
  "Omen of Putrefaction and Corrupted Essences",
  "Divine Orb values and Vaal Orb corruption",
  "Catalysts and Omen of Catalysing Exaltation",
];
