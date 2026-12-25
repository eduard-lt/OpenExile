// "What do I do with this Wombgift?": what each kind grows into on the Genesis Tree, which
// passives to take for a goal, and from which Wombgift level it is worth it. Passives read from
// PoE2DB on 2026-12-24 (patch 1.0.1); levels and goals from one player guide. No Vue here, so
// it is tested with `npm test`.
import type { GlyphName } from "../glyphs.ts";

export interface TreePassive {
  name: string;
  /** Its number, such as "15%", or a word. */
  strength: string;
  does: string;
}

export interface Goal {
  id: string;
  name: string;
  /** From this Wombgift level on; left out when the level does not matter. */
  level?: number;
  passives: TreePassive[];
  /** Items with an exchange price it can make, with what they are for. */
  makes?: { item: string; use?: string }[];
  /** Said in place of prices when what grows has no fixed price. */
  result?: string;
}

export interface Womb {
  id: string;
  name: string;
  grows: string;
  glyph: GlyphName;
  goals: Goal[];
}

const take = (name: string, strength: string, does: string): TreePassive => ({ name, strength, does });
const CHECK = "No fixed price. Press the check key on what grows.";

export const CATALYSTS = [
  { item: "Flesh Catalyst", use: "Life" },
  { item: "Neural Catalyst", use: "Mana" },
  { item: "Carapace Catalyst", use: "Defences" },
  { item: "Adaptive Catalyst", use: "Attributes" },
  { item: "Reaver Catalyst", use: "Attack" },
  { item: "Sibilant Catalyst", use: "Caster" },
  { item: "Skittering Catalyst", use: "Speed" },
  { item: "Necrotic Catalyst", use: "Minions" },
  { item: "Xoph's Catalyst", use: "Fire" },
  { item: "Tul's Catalyst", use: "Cold" },
  { item: "Esh's Catalyst", use: "Lightning" },
  { item: "Uul-Netol's Catalyst", use: "Physical" },
  { item: "Chayula's Catalyst", use: "Chaos" },
];

export const WOMBS: Womb[] = [
  {
    id: "lavish", name: "Lavish", grows: "Currency", glyph: "coin",
    goals: [
      {
        id: "catalysts", name: "Catalysts", makes: CATALYSTS,
        passives: [
          take("Catalyst Chance", "15%", "to grow a Catalyst, each time you take it"),
          take("Complete Refinement", "Only", "Catalysts grow"),
          take("Enhanced Creation", "10%", "of them are for jewels"),
        ],
      },
      {
        id: "orbs", name: "Orbs",
        makes: ["Divine Orb", "Orb of Annulment", "Perfect Exalted Orb", "Perfect Chaos Orb", "Perfect Regal Orb", "Perfect Jeweller's Orb", "Chaos Orb", "Vaal Orb"].map((item) => ({ item })),
        passives: [
          take("Nurture Divinity", "+100%", "chance of a Divine Orb"),
          take("Cut Off the Lesser", "Only", "Greater and Perfect orbs grow"),
          take("Additional Item Chance", "20%", "for one more item, each time you take it"),
        ],
      },
      {
        id: "rare", name: "Rare finds",
        makes: ["Breachlord Sac", "Essence of the Breach", "Altered Collarbone", "Breach Splinter"].map((item) => ({ item })),
        passives: [
          take("Scavenge the Remains", "10%", "Breach Splinters"),
          take("Crystallised Form", "2%", "Essence of the Breach"),
          take("Curse of the Abyss", "2%", "Altered Collarbone"),
          take("Reappropriated Offspring", "0.3%", "Breachlord Sac"),
        ],
      },
    ],
  },
  {
    id: "signet", name: "Signet", grows: "Rings", glyph: "ring",
    goals: [
      {
        id: "caster", name: "Caster ring", level: 79, result: CHECK,
        passives: [
          take("First Working", "Opens", "caster modifiers"),
          take("Natural Weaving", "Always", "one caster modifier"),
          take("Overtaken by Power", "Always", "two of them"),
        ],
      },
      {
        id: "minion", name: "Minion ring", level: 79, result: CHECK,
        passives: [
          take("Hand in the Grave", "Opens", "minion modifiers"),
          take("Corpse's Clutch", "Always", "one minion modifier"),
          take("Buried Alive", "Always", "two of them"),
        ],
      },
      {
        id: "breach", name: "Breach Rings", result: "Vruun's head opens the Grasping Orchid: 60 Breach Rings grow into one Grasping Mail.",
        passives: [
          take("Otherworldly Clutch", "10%", "are Breach Rings"),
          take("Refined Grip", "5%", "of those are Refined"),
        ],
      },
    ],
  },
  {
    id: "ornate", name: "Ornate", grows: "Amulets", glyph: "amulet",
    goals: [
      {
        id: "bases", name: "Special amulet", level: 79, result: CHECK,
        passives: [
          take("Forms Beyond Understanding", "10%", "are Lament, Portent or Absent"),
          take("The Burden of Authority", "5%", "are Corona"),
          take("Additional Item Chance", "10%", "for one more amulet, each time you take it"),
        ],
      },
      {
        id: "wear", name: "One to wear", result: "Good for a gap in your own gear, rarely worth selling.",
        passives: [
          take("Scarred Flesh", "Always", "a Resistance"),
          take("Traits Foretold", "Always", "an Attribute"),
          take("Full of Vigor", "Always", "Life or Mana"),
        ],
      },
    ],
  },
  {
    id: "banded", name: "Banded", grows: "Belts", glyph: "belt",
    goals: [
      {
        id: "minion", name: "Minion belt", level: 65, result: CHECK,
        passives: [
          take("Stench of Carrion", "Opens", "minion modifiers"),
          take("Necrosis", "Always", "one minion modifier"),
          take("Wrapped in Dread", "Always", "two of them"),
        ],
      },
      {
        id: "caster", name: "Caster belt", level: 65, result: CHECK,
        passives: [
          take("Imperfect Sacrifice", "Opens", "caster modifiers"),
          take("Sorcerer's Scar", "Always", "one caster modifier"),
          take("Branded With Hexes", "Always", "two of them"),
        ],
      },
    ],
  },
  {
    id: "revelatory", name: "Revelatory", grows: "Breachstone", glyph: "breach",
    goals: [
      {
        id: "stone", name: "Breachstone", passives: [],
        makes: [{ item: "Breachstone", use: "Opens a Breach Stronghold" }, { item: "Breach Splinter", use: "300 make this Wombgift" }],
      },
    ],
  },
];

/** Everything with an exchange price a Wombgift can grow into. They are on five different price lists. */
export const MADE = [...new Set(WOMBS.flatMap(({ goals }) => goals.flatMap(({ makes = [] }) => makes.map(({ item }) => item))))];

/** The three answers to "What level is it?", by the lowest level in each. */
export const LEVELS = [
  { id: "low", name: "Under 65", level: 0 },
  { id: "mid", name: "65 to 78", level: 65 },
  { id: "high", name: "79 or more", level: 79 },
] as const;
export type LevelId = (typeof LEVELS)[number]["id"];

export interface Verdict {
  grow: boolean;
  title: string;
  text: string;
}

/** Grow it for this goal, or keep it for something its level is good enough for? */
export function verdict(goal: Goal, levelId: LevelId): Verdict {
  if (!goal.level) return { grow: true, title: "Grow it", text: "Any level is good enough for this." };
  const has = LEVELS.find((one) => one.id === levelId)!.level;
  if (has >= goal.level) return { grow: true, title: "Grow it", text: `Level ${goal.level} or more is what you want for this.` };
  return { grow: false, title: "Too low for this", text: `Look for level ${goal.level} or more. Use this one to open new passives: its level doesn't matter there.` };
}

export interface Priced {
  item: string;
  use?: string;
  price?: number;
}

/** What a goal can make, dearest first; without a price last. */
export function byPrice(goal: Goal, prices: ReadonlyMap<string, number>): Priced[] {
  return (goal.makes ?? [])
    .map((one) => ({ ...one, price: prices.get(one.item) }))
    .sort((a, b) => (b.price ?? -1) - (a.price ?? -1));
}

