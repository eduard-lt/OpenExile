// Liquid Emotions: what each does on a Waystone and on a jewel, and which three an amulet
// needs. Read from PoE2DB on 2026-12-24 (patch 1.0.1). No Vue here, so it is tested with
// `npm test`.

export type Jewel = "ruby" | "sapphire" | "emerald";
export type Use = "waystone" | Jewel;

export interface Emotion {
  /** One letter in instil.json. */
  letter: string;
  short: string;
  name: string;
  /** How Delirious one makes the players, in percent. */
  delirious: number;
  /** What else it adds to the map. */
  map: string;
  jewel: Record<Jewel, string>;
}

const e = (letter: string, short: string, grade: string, delirious: number, map: string, ruby: string, sapphire: string, emerald: string): Emotion =>
  ({ letter, short, name: `${grade}Liquid ${short}`, delirious, map, jewel: { ruby, sapphire, emerald } });

/** From cheapest to dearest grade: three of one make one of the next at the Reforging Bench. */
export const EMOTIONS: Emotion[] = [
  e("a", "Ire", "Diluted ", 7, "+20% Magic Monsters", "12-18% Armour", "12-18% maximum Energy Shield", "12-18% Evasion"),
  e("b", "Guilt", "Diluted ", 9, "+8% pack size", "8-12% Fire Damage", "8-12% Cold Damage", "8-12% Lightning Damage"),
  e("c", "Greed", "Diluted ", 10, "+8% item rarity", "8-12% Physical Damage", "8-12% Chaos Damage", "8-12% Elemental Damage"),
  e("d", "Paranoia", "", 12, "+15% Rare Monsters", "8-12% Attack Damage", "2-4% Cast Speed", "2-4% Attack Speed"),
  e("e", "Envy", "", 15, "+30% Waystones", "4-6% of Mana costs paid with Life", "8-12% Spell Damage", "3-5% Cooldown Recovery"),
  e("f", "Disgust", "", 18, "+30% Tablets", "6-9% Life Regeneration", "1-2% Mana on Kill", "1-2% Life on Kill"),
  e("g", "Despair", "", 20, "+30% Splinter stack size", "1 Rage on Melee Hit", "6-9% Skill Effect Duration", "8-12% Ailment Magnitude"),
  e("h", "Fear", "Concentrated ", 22, "Rares can get one more modifier", "12-18% Critical Damage", "12-18% Critical Damage", "12-18% Critical Damage"),
  e("i", "Suffering", "Concentrated ", 25, "Uniques get one more modifier", "+1-2 maximum Rage", "4-6% Area of Effect", "1-2% Movement Speed"),
  e("j", "Isolation", "Concentrated ", 50, "", "+1% maximum Fire Resistance", "+1% maximum Cold Resistance", "+1% maximum Lightning Resistance"),
];

const SUFFIXES = "+40-60% effect of prefixes or suffixes";
const ROOM = "Room for one more modifier";
/** Rare drops from Uniques killed in the fog; they do not come from the bench. */
export const POTENT: (Emotion & { from: string })[] = [
  { ...e("k", "Melancholy", "Potent ", 50, "", "Hits Debilitate (needs all three colours)", "Hits Expose to elements (needs all three colours)", "Hits Blind (needs all three colours)"), from: "Humanoids" },
  { ...e("l", "Ferocity", "Potent ", 50, "", SUFFIXES, SUFFIXES, SUFFIXES), from: "Beasts" },
  { ...e("m", "Contempt", "Potent ", 50, "", ROOM, ROOM, ROOM), from: "Constructs" },
];

const ALL = [...EMOTIONS, ...POTENT];
export const emotion = (letter: string): Emotion => ALL.find((one) => one.letter === letter)!;

/** What one does in the chosen place. */
export function effectOf(one: Emotion, use: Use): string {
  if (use !== "waystone") return one.jewel[use];
  return one.map || "Nothing else";
}

/** Prices by item name, in one currency. */
export type Prices = ReadonlyMap<string, number>;

export interface Upgrade {
  verdict: "reforge" | "sell" | "even";
  /** What one of the next grade is worth against three of this one, in percent. */
  gain: number;
}

/** Closer than this is not worth the clicks, and prices move that much in an hour. */
const EVEN = 8;

/** Reforge three into one of the next grade, or sell them as they are? */
export function upgrade(index: number, prices: Prices): Upgrade | undefined {
  const one = prices.get(EMOTIONS[index]?.name ?? "");
  const next = prices.get(EMOTIONS[index + 1]?.name ?? "");
  if (!one || !next) return undefined;
  const gain = Math.round((next / (3 * one) - 1) * 100);
  return { verdict: gain > EVEN ? "reforge" : gain < -EVEN ? "sell" : "even", gain };
}

/** Name, three letters in order, and what it does (instil.json). */
export type Passive = [name: string, recipe: string, effect: string];

/** Quick searches, so nobody has to guess the game's wording. */
export const IDEAS = [
  { name: "Critical hits", query: "Critical Hit Chance" },
  { name: "Life", query: "maximum Life" },
  { name: "Movement Speed", query: "increased Movement Speed" },
  { name: "Minions", query: "Minions" },
  { name: "Resistances", query: "Resistance" },
];

/** What the three cost together; unknown when one has no price. */
export function costOf(recipe: string, prices: Prices): number | undefined {
  let sum = 0;
  for (const letter of recipe) {
    const price = prices.get(emotion(letter).name);
    if (price == null) return undefined;
    sum += price;
  }
  return sum;
}

/** Every word must be in the name or the effect. Names first, then the exact phrase, then the cheapest. */
export function findPassives(passives: Passive[], query: string, prices: Prices): Passive[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const phrase = words.join(" ");
  const rank = ([name, , effect]: Passive) =>
    words.every((word) => name.toLowerCase().includes(word)) ? 0 : effect.toLowerCase().includes(phrase) ? 1 : 2;
  // Without prices the letters still order from low grade to high.
  const grade = ([, recipe]: Passive) => [...recipe].reduce((sum, letter) => sum + 3 ** (letter.charCodeAt(0) - 97), 0);
  const cost = (passive: Passive) => costOf(passive[1], prices) ?? Infinity;
  return passives
    .filter(([name, , effect]) => words.every((word) => `${name} ${effect}`.toLowerCase().includes(word)))
    .sort((a, b) => {
      const [x, y] = [cost(a), cost(b)];
      return rank(a) - rank(b) || (x === y ? grade(a) - grade(b) : x - y);
    });
}
