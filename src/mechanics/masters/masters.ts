// The three Atlas Masters: their 36 options, how each row opens, and which to take for a goal.
// Sources and open questions: docs/MASTERS-TEST.md. No Vue here, so it is tested with `npm test`.
import type { GlyphName } from "../glyphs.ts";

export type MasterId = "doryani" | "hilda" | "jado";
export type Row = 1 | 2 | 3 | 4;
export const ROWS: Row[] = [1, 2, 3, 4];

export interface Option {
  name: string;
  row: Row;
  /** What it does, in our own words. */
  effect: string;
}

export interface Master {
  id: MasterId;
  name: string;
  glyph: GlyphName;
  good: string;
  /** Where the first meeting is, seen from the start of the Atlas. */
  meet: string;
  /** The task that opens each row, first to last. */
  tasks: [string, string, string, string];
  /** Worth knowing while rows are still closed. */
  hint: string;
  /** In the game's order: three in each row. */
  options: Option[];
}

const rows = (list: [string, string][]): Option[] =>
  list.map(([name, effect], i) => ({ name, effect, row: (Math.floor(i / 3) + 1) as Row }));

export const masters: Master[] = [
  {
    id: "doryani", name: "Doryani", glyph: "waystones", good: "Stronger Waystones, safer maps",
    meet: "Cleanse a Corrupted Nexus",
    tasks: ["Corrupted Nexus", "Second Nexus", "Third Nexus", "Immured Fury"],
    hint: "A Nexus needs a Waystone with four or more modifiers.",
    options: rows([
      ["Stitch the Flesh", "One more revive in your maps, 6 at most"],
      ["Archaic Corruption", "Corrupting an Essence has a 13% chance to do it once more"],
      ["Evolutionary Pressure", "Each map modifier: +1% rarity, stronger monsters, more Rare modifiers"],
      ["Improved Calibration", "Waystone prefixes or suffixes 25% stronger"],
      ["Disengaged Safeties", "Every map is Irradiated: +1 area level"],
      ["Careful Procurement", "Magic packs: 35% chance of one more modifier"],
      ["Volatile Connection", "15% chance that a map is Cleansed or Corrupted"],
      ["Mechanical Guardians", "A Construct guards each Strongbox: more loot for each modifier"],
      ["Hidden Patterns", "Finished maps: 10% chance to open the maps nearby"],
      ["Dam the River", "Azmeri Spirits possess only at full strength"],
      ["Remnants of Greatness", "Map bosses: 20% chance of a machine that changes the biome nearby"],
      ["Head of the Snake", "Powerful map bosses: 5% to reveal a Citadel. Pinnacle bosses: 25% for one more unique, but no revives"],
    ]),
  },
  {
    id: "hilda", name: "Hilda", glyph: "monster", good: "Harder monsters, bigger rewards",
    meet: "Visit her campsite",
    tasks: ["Great Beast, any tier", "Great Beast, T5+", "Great Beast, T10+", "Great Beast, T15"],
    hint: "Talk to Hilda after each beast: she marks the next one.",
    options: rows([
      ["Breeding Season", "15% more Rares, with more modifiers"],
      ["Mighty Prey", "Map bosses: 25% chance to become Powerful"],
      ["Contagious Carrion", "Essences: 25% chance to jump to a unique monster"],
      ["Dangerous Game", "Rogue Exiles: 20% chance to flee to the next map with better gear"],
      ["Soul Eaters", "The more you kill, the stronger the map boss"],
      ["Will of the Draíocht", "Azmeri Spirits can't possess Rares, so bosses get them"],
      ["Call of the Spirits", "Possessed bosses can release their Spirits again"],
      ["Ancient Inscriptions", "Tablets 8% stronger for each kind on the map"],
      ["Lethal Adaptation", "Unique monsters with modifiers are 40% stronger"],
      ["Patient Battue", "25% chance that a map boss takes the place of a Rare"],
      ["Gutting and Skinning", "Pinnacle bosses: 5% chance of one more unique"],
      ["Claimed Territories", "The Overlord Atlas passives: 45% chance to add twice as much"],
    ]),
  },
  {
    id: "jado", name: "Jado", glyph: "strongboxes", good: "Uniques, Strongboxes, Tablets",
    meet: "Clear the Sealed Vault",
    tasks: ["Sealed Vault", "2nd map, T6+", "3rd map, T6+", "4th map, T6+"],
    hint: "In any order: Jade Isles, Sacred Reservoir, Derelict Mansion. Run out of revives and the map is gone.",
    options: rows([
      ["Trove Seekers", "Twice the Rare Chests, twice the chance of a unique Strongbox"],
      ["In The Wrong Hands", "Powerful map bosses drop one more unique"],
      ["Unexpected Missions", "Corrupted Waystones open a random map, with one more modifier"],
      ["Unforeseen Threats", "Finished maps: 5% chance to reveal an Anomaly nearby"],
      ["Mysterious Gifts", "Strongbox Rares: 5% chance of a Cryptic Key"],
      ["Secrets of the Azmeri", "Kill the possessed and their Spirit helps you, at half strength"],
      ["Partial Translations", "Tablets 0 to 40% stronger, at random"],
      ["Stolen Relics", "Unique Strongboxes can hold a Twilight Reliquary Key"],
      ["Long Days", "20% more chance of random extra encounters"],
      ["Keen Appraisal", "50% more exceptional items"],
      ["Untold Histories", "35% more Lineage Supports, but pinnacle bosses take 35% less damage"],
      ["Ancient Activations", "Powerful map bosses: 5% to add an Ancient modifier nearby"],
    ]),
  },
];

export const masterOf = (id: MasterId): Master => masters.find((master) => master.id === id)!;

export type GoalId =
  | "safer" | "allround" | "tablets" | "risk" | "uniques" | "boxes" | "essences" | "spirits" | "citadels" | "pinnacle";

export interface Goal {
  id: GoalId;
  name: string;
  glyph: GlyphName;
  master: MasterId;
  /** Best first. The ones past the fourth stand in while the last rows are closed. */
  want: string[];
  tip: string;
}

export const goals: Goal[] = [
  {
    id: "allround", name: "A bit of everything", glyph: "map", master: "hilda",
    want: ["Mighty Prey", "Breeding Season", "Ancient Inscriptions", "Patient Battue"],
    tip: "Mix your Tablets: each different kind makes all of them 8% stronger.",
  },
  {
    id: "safer", name: "Safer maps", glyph: "heart", master: "doryani",
    want: ["Stitch the Flesh", "Hidden Patterns", "Head of the Snake", "Careful Procurement"],
    tip: "Take Head of the Snake out before a pinnacle boss: you can't revive there.",
  },
  {
    id: "risk", name: "Full Waystones", glyph: "waystones", master: "doryani",
    want: ["Evolutionary Pressure", "Improved Calibration", "Disengaged Safeties", "Stitch the Flesh"],
    tip: "Best with six modifiers. Leave the Irradiated Tablet out: the two don't add up.",
  },
  {
    id: "tablets", name: "Three same Tablets", glyph: "tablet", master: "jado",
    want: ["Partial Translations", "In The Wrong Hands", "Long Days", "Keen Appraisal", "Trove Seekers"],
    tip: "For farming one mechanic with three of its Tablets.",
  },
  {
    id: "citadels", name: "Find Citadels", glyph: "bosses", master: "doryani",
    want: ["Head of the Snake", "Hidden Patterns", "Stitch the Flesh", "Improved Calibration"],
    tip: "Only Powerful map bosses count. An Overseer Tablet makes the boss Powerful.",
  },
  {
    id: "pinnacle", name: "Pinnacle bosses", glyph: "crown", master: "hilda",
    want: ["Gutting and Skinning", "Mighty Prey", "Breeding Season", "Ancient Inscriptions"],
    tip: "Only Gutting and Skinning counts here. Sure you won't die? Doryani's Head of the Snake gives 25%.",
  },
  {
    id: "uniques", name: "Uniques", glyph: "gem", master: "jado",
    want: ["In The Wrong Hands", "Trove Seekers", "Stolen Relics", "Ancient Activations"],
    tip: "Use an Overseer Tablet: it makes the map boss Powerful.",
  },
  {
    id: "boxes", name: "Strongboxes", glyph: "strongboxes", master: "jado",
    want: ["Trove Seekers", "Mysterious Gifts", "Stolen Relics", "Keen Appraisal"],
    tip: "Kill the Rares that guard a box: they can drop a Cryptic Key.",
  },
  {
    id: "essences", name: "Essences", glyph: "essences", master: "doryani",
    want: ["Archaic Corruption", "Evolutionary Pressure", "Stitch the Flesh", "Improved Calibration"],
    tip: "Only Archaic Corruption is about Essences, and only when you use a Vaal Orb. The rest helps any map.",
  },
  {
    id: "spirits", name: "Azmeri Spirits", glyph: "azmeri", master: "hilda",
    want: ["Will of the Draíocht", "Call of the Spirits", "Mighty Prey", "Patient Battue"],
    tip: "Chase the Spirit through packs and onto the map boss.",
  },
];

export const goalOf = (id: GoalId): Goal => goals.find((goal) => goal.id === id)!;

/**
 * What to take when the first `open` rows are open. Each row brings one point, and points may
 * go in any open row, so the best options that are open are taken until the points run out.
 */
export function picks(goal: Goal, open: number): Option[] {
  const { options } = masterOf(goal.master);
  return goal.want
    .map((name) => options.find((option) => option.name === name)!)
    .filter(({ row }) => row <= open)
    .slice(0, open)
    .sort((a, b) => a.row - b.row || options.indexOf(a) - options.indexOf(b));
}

/** The options a goal still waits for while rows are closed. */
export function later(goal: Goal, open: number): Option[] {
  const { options } = masterOf(goal.master);
  const wanted = goal.want.slice(0, 4);
  return options.filter(({ name, row }) => row > open && wanted.includes(name));
}
