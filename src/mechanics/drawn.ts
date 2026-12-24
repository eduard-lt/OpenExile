// Facts that a tab prints on its own drawing instead of in list.ts. They live here so the
// page and the AI connection (src/ai/mechanics.ts) always say the same. No Vue here.

export const EXPEDITION_STEPS = [
  { do: "Click every Remnant and pick its reward", why: "If you skip this, the game picks for you." },
  { do: "Good rune in the first blasts", why: "Then the red flags. Big flags first: they can drop Logbooks." },
  { do: "Leave bad runes outside every circle", why: "Untouched, they do nothing." },
  { do: "Best reward last", why: "It is the longest fight, and nothing comes after it." },
];
export const EXPEDITION_MARKS = [
  { shape: "flags", name: "Red flags", means: "Monsters. Bigger = rarer." },
  { shape: "pillar", name: "Rune pillar", means: "A Remnant. Click it first." },
  { shape: "banner", name: "Banner", means: "Chest. Colour = rarity." },
  { shape: "cave", name: "Cave", means: "Blast it to open it." },
  { shape: "relic", name: "Relic, derrick", means: "Helps later blasts." },
] as const;
/** What the first to fourth Expedition Tablet on one map add. */
export const EXPEDITION_TABLETS = ["+1 Expedition", "+1 Remnant, 35% denser", "+1 Expedition", "+1 Remnant, 35% denser"];
export const EXPEDITION_PATH = [
  { name: "Expedition in a map", what: "Flags and chests drop Logbooks" },
  { name: "Logbook", what: "Opens a stretch of ocean" },
  { name: "Grand Expedition", what: "A whole map, 15 charges" },
  { name: "Olroth", what: "Drops the Shattered Triskelion" },
  { name: "The Aberration", what: "6 Atlas points" },
];
export const EXPEDITION_DOUBTS = [
  "Checked for patch 1.0.1 on 24 December 2026, from guides and patch notes. Not tested in the game yet.",
  "Guides disagree on whether a rune reaches monsters in its own blast, so give it a blast of its own.",
  "The value of small and big Remnants, and some rune effects, come from one guide.",
];

export const FOG_STOPS = [
  { name: "Mirror", text: "Walk through to start" },
  { name: "Stay in the fog", text: "4 to 5 seconds outside ends it" },
  { name: "Go far", text: "Further is harder and pays more" },
  { name: "Map boss", text: "Kill it in the fog: it can leave a Grand Mirror" },
];
export const FOG_SHARDS = [
  { kind: "rare", left: 55, top: 24, text: "Purple or teal: more Rares" },
  { kind: "unique", left: 66, top: 74, text: "Orange: Kosis or Omniphobia" },
  { kind: "mire", left: 79, top: 24, text: "Red: a side area with an amulet" },
];

/** How far a key goes, by its area level. */
export const SEKHEMAS_FLOORS = ["Rattlecage", "Hadi and Rafiq", "Ashar", "Zarokh"];
export const SEKHEMAS_KEYS = [
  { to: 1, levels: "24 to 44", gives: "1 floor" },
  { to: 2, levels: "45 to 59", gives: "2 floors" },
  { to: 3, levels: "60 to 74", gives: "3 floors, points 5 and 6" },
  { to: 4, levels: "75 and up", gives: "4 floors, points 7 and 8" },
];
export const CHAOS_KEYS = [
  { to: 4, levels: "39 to 59", gives: "4 rounds" },
  { to: 7, levels: "60 to 74", gives: "7 rounds" },
  { to: 10, levels: "75 and up", gives: "10 rounds, points 5 and 6" },
];
export const CHAOS_FATES = [
  { boss: "Uxmal", fate: "Cowardly Fate" },
  { boss: "Bahlak", fate: "Deadly Fate" },
  { boss: "Chetza", fate: "Victorious Fate" },
];
