// Strongboxes, Shrines, Azmeri Spirits, Summoning Circles: the facts behind their pictures. What
// each kind does is the game's own data (PoE2DB, patch 1.0.1). The lane is our own judgement.
import type { ExtraArtName } from "./glyphs.ts";

export interface Kind {
  name: string;
  /** What it does, in a few words. */
  gives: string;
  art: ExtraArtName;
}
export interface Lane {
  id: string;
  name: string;
  art: ExtraArtName;
  /** `avoid` red is only for a lane that can hurt. */
  tone?: "ok" | "avoid";
  kinds: Kind[];
}

export const BOX_LANES: Lane[] = [
  {
    id: "spend", name: "Worth your orbs", art: "coins", tone: "ok",
    kinds: [
      { name: "Researcher's", gives: "Currency", art: "coins" },
      { name: "Cartographer's", gives: "Waystones and Tablets", art: "waystones" },
      { name: "Ornate", gives: "Rarer items", art: "star" },
    ],
  },
  {
    id: "open", name: "Open as it is", art: "strongboxes",
    kinds: [
      { name: "Jeweller's", gives: "Rings, amulets, jewels", art: "ring" },
      { name: "Blacksmith's", gives: "Weapons", art: "hammer" },
      { name: "Armourer's", gives: "Armour", art: "body" },
      { name: "Arcane", gives: "Wands, staves, foci, sceptres", art: "wand" },
      { name: "Large", gives: "More of everything", art: "bag" },
      { name: "Strongbox", gives: "A bit of everything", art: "strongboxes" },
    ],
  },
];

export const NAMED_BOXES: (Kind & { todo: string })[] = [
  { name: "Ventor's Contraption", gives: "Reopens 4 times, for gold", todo: "Stop after one or two", art: "gear" },
  { name: "The Rain Festival Beetle", gives: "Full of jewels, and it runs", todo: "Kill it fast", art: "beetle" },
  { name: "Ogham's Legacy", gives: "One monster, back 3 to 6 times, stronger each time", todo: "Only with a strong build", art: "stele" },
  { name: "Ixchel's Torment", gives: "A corrupted unique", todo: "Expect Trial of Chaos monsters", art: "corrupt" },
];

/** Gold to open a box that can be reopened, first opening first. `more` is the increase each time, in %. */
export function reopenCosts([low, high]: readonly [number, number], first = 200, openings = 4): number[] {
  const step = 1 + (low + high) / 200;
  return Array.from({ length: openings }, (_, i) => Math.round(first * step ** i));
}
export const VENTOR = [950, 1050] as const;
export const GILDED = [250, 350] as const;
export function shortGold(gold: number): string {
  return gold < 1000 ? String(gold) : `${(gold / 1000).toFixed(gold < 10_000 ? 1 : 0).replace(/\.0$/, "")}k`;
}

export const SHRINE_SECONDS = 45;
export const SHRINE_LANES: Lane[] = [
  {
    id: "boss", name: "Save it for the boss", art: "bosses", tone: "ok",
    kinds: [
      { name: "Diamond", gives: "Every hit is critical", art: "gem" },
      { name: "Meteoric", gives: "50% extra Fire, meteors", art: "fire" },
      { name: "Freezing", gives: "50% extra Cold, ice shards", art: "ice" },
      { name: "Tempest", gives: "50% extra Lightning, bolts", art: "bolt" },
      { name: "Divine", gives: "Nothing can damage you", art: "halo" },
      { name: "Enduring", gives: "+50% Life, double defences", art: "shield" },
      { name: "Resistance", gives: "+50% resistances, +10% maximum", art: "beams" },
    ],
  },
  {
    id: "now", name: "Touch it and run", art: "pack",
    kinds: [
      { name: "Acceleration", gives: "+60% skill, +40% movement speed", art: "speed" },
      { name: "Gloom", gives: "What you kill explodes", art: "burst" },
      { name: "Seeking", gives: "+100% Rarity of items", art: "star" },
      { name: "Enlightening", gives: "+100% Experience", art: "rise" },
      { name: "Replenishing", gives: "10% Life and Mana a second", art: "heart" },
    ],
  },
  {
    id: "think", name: "Think first", art: "eye", tone: "avoid",
    kinds: [
      { name: "Greed", gives: "Kills drop only gold", art: "gold" },
      { name: "Tainted", gives: "All drops are corrupted", art: "corrupt" },
    ],
  },
];

export interface Spirit {
  family: string;
  art: ExtraArtName;
  animals: string;
  danger: string;
  drops: string;
}
export const SPIRITS: Spirit[] = [
  { family: "Wild", art: "strong", animals: "Bear, Boar, Ox", danger: "Tougher", drops: "Drops Strength items" },
  { family: "Vivid", art: "quick", animals: "Wolf, Stag, Cat", danger: "Faster", drops: "Drops Dexterity items" },
  { family: "Primal", art: "wise", animals: "Owl, Serpent, Primate", danger: "Hits harder", drops: "Drops Intelligence items" },
  { family: "Sacred", art: "sacred", animals: "Fox, Rabbit", danger: "All of that", drops: "Drops much rarer items" },
];

/** One step of the chase: the packs it touched, and whether they died before the Rare. */
export const CHASES = {
  good: { packs: 3, killed: true, title: "Packs first, Rare last", why: "Each touched monster you kill makes the Rare worth more." },
  mistake: { packs: 1, killed: false, title: "Straight onto the Rare", why: "Few monsters touched, none killed: hardly any extra loot." },
} as const;
export type Chase = keyof typeof CHASES;

/** A pick on the Atlas tree that changes this mechanic most. */
export interface AtlasPick {
  name: string;
  gives: string;
  art: ExtraArtName;
  /** One of its options: which to take. */
  choose?: boolean;
  /** Works in areas of this level and up. */
  level?: number;
}
export type ExtraId = "essences" | "azmeri" | "strongboxes" | "shrines" | "exiles" | "circles";
export const ATLAS: Record<ExtraId, AtlasPick[]> = {
  essences: [
    { name: "Crystalline Overgrowth", gives: "+30% chance of Perfect Essences", art: "gem", level: 70 },
    { name: "Corrupted Lattices", gives: "a Vaal Orb always changes the Essences and never frees the monster", art: "lock", choose: true, level: 75 },
    { name: "Intensifying Energies", gives: "37% chance that a Vaal Orb counts twice", art: "corrupt", level: 75 },
  ],
  azmeri: [
    { name: "Light of the Draíocht", gives: "Spirits can possess map bosses, and can be Sacred", art: "bosses" },
    { name: "Viridi's Sacrifice", gives: "50% higher limit, and magic monsters count for more", art: "rise", level: 70 },
    { name: "On the Wind", gives: "spirits no longer fade, or wait in brambles until you free them", art: "hourglass", choose: true, level: 70 },
  ],
  strongboxes: [
    { name: "Treasured Caches", gives: "+300% chance of Strongboxes", art: "strongboxes" },
    { name: "Symbiotic Strongboxes", gives: "No basic boxes. 15% can be opened twice", art: "same", level: 70 },
    { name: "Bardiyan Craftsmanship", gives: "Room for two more modifiers on a rare box", art: "plus" },
  ],
  shrines: [
    { name: "Scattered Relics", gives: "+300% chance of Shrines", art: "shrines" },
    { name: "Seasonal Blessing", gives: "Buffs are 50% stronger and 50% longer", art: "hourglass" },
    { name: "Fabled Showdown", gives: "your buffs may start again at the boss", art: "bosses", choose: true, level: 70 },
  ],
  exiles: [
    { name: "Fellow Outcasts", gives: "+300% chance to meet them", art: "exiles" },
    { name: "Dressed in Fineries", gives: "+20% chance that they wear uniques", art: "star" },
    { name: "Legendary Duels", gives: "weapons, armour or jewellery uniques", art: "cards", choose: true, level: 70 },
  ],
  circles: [
    { name: "Serle's Legacy", gives: "+300% chance of circles. 10% make a nearby map boss Powerful", art: "circles" },
    { name: "Energised Runes", gives: "10% chance of a second boss", art: "bosses" },
    { name: "Blood on the Stones", gives: "Powerful bosses, or guards at the runes", art: "crown", choose: true },
  ],
};

export function isExtra(id: string | undefined): id is ExtraId {
  return !!id && id in ATLAS;
}

export interface ChaseStop extends Pick<Kind, "name" | "art"> {
  todo: string;
  /** Extra loot so far, in % of the bar. */
  loot: number;
  mark?: "killed" | "alive";
  missed?: boolean;
  /** The wisp came here from the stop before. */
  joined?: boolean;
}
/** The wisp, three packs and the Rare, as one chase went. */
export function chaseStops(chase: Chase): ChaseStop[] {
  const { packs, killed } = CHASES[chase];
  const loot = (touched: number) => (killed ? 8 + touched * 22 : 6 + Math.min(touched, 1) * 6);
  return [
    { name: "Wisp", art: "azmeri", todo: "Steer it", loot: loot(0) },
    ...[1, 2, 3].map((n): ChaseStop => {
      const touched = n <= packs;
      return {
        name: "Pack", art: "pack", loot: loot(Math.min(n, packs)), missed: !touched, joined: touched,
        todo: !touched ? "Missed" : killed ? "Kill it" : "Still alive",
        mark: !touched ? undefined : killed ? "killed" : "alive",
      };
    }),
    { name: "Rare", art: "crown", todo: "Kill it last", loot: loot(packs) + (killed ? 24 : 2), joined: packs === 3 },
  ];
}
