// Temple of Atziri room rules (roadmap part 4a). Everything the planner knows about the
// game lives in this one file, so a patch that changes a rule is a data edit here.
//
// Sources, read 2026-12-16, in our own words: poe2db "Atziri's Temple" and "Room Upgrades"
// (room families, tier names, which rooms upgrade which), poe2temple.blog's guide (grid,
// neighbour counts, Generator range, forbidden neighbours), mobalytics and akrpg cheat
// sheets, and the 0.5.0 patch notes (Tier 4 from the Temple Atlas, rooms that cannot be
// removed become Paths). Read again for patch 1.0.1 on 2026-12-24: tiers, upgraders and
// room effects are the same; new is the extra placement for Terraforming Research. The sources disagree in places; every value marked `checked:
// false` is our best reading and must be checked by the owner in the game.

/** A room family. The game names each tier differently: the Room Card shows the Tier 1 name. */
export interface RoomType {
  id: RoomId;
  /** Family name used by guides, for example "Smithy". */
  family: string;
  /** Group of rooms that join and raise each other; sets the room's colour on the board. */
  wing: WingId;
  /** Name per tier, Tier 1 first. Tier 1 is the name on the Room Card. */
  tiers: string[];
  /** What the room does, in a few words. */
  effect: string;
  /** How the room gains tiers. */
  upgrade: Upgrade;
  /** Room needs a Generator in range to do anything (warned, not enforced). */
  needsPower?: boolean;
  /** Most of this room the temple may hold. */
  limit?: number;
  /**
   * What a new card of this room may be placed next to: at least one neighbour joined to
   * the Entrance must be one of these. "path" covers Paths and the Entrance.
   */
  connects: Link[];
  /** Restricted room: only offered after the Architect is killed. */
  restricted?: boolean;
  /** Value per goal, 0 to 3, before the tier is applied. */
  value: Record<GoalId, number>;
  /** True once the owner has checked this room's rules in the game. */
  checked: boolean;
}

export const VAULTS = {
  currency: ["Kishara's Vault", "Currency chests"],
  lineage: ["Vault of Reverence", "Lineage Support Gem"],
  augments: ["Jiquani's Vault", "Rune cache"],
  tablets: ["Tablet Research Vault", "Tablet corruption"],
  uniques: ["Ancient Reliquary Vault", "Unique item"],
  extraction: ["Extraction Chamber", "Extraction workbench"],
  terraforming: ["Terraforming Research", "Adds a biome bonus; on offer, it allows one more placement"],
};

export type RoomId =
  | keyof typeof VAULTS
  | "garrison"
  | "commander"
  | "armoury"
  | "generator"
  | "synthflesh"
  | "surgeon"
  | "golem"
  | "smithy"
  | "alchemy"
  | "thaumaturge"
  | "corruption"
  | "sacrificial"
  | "spymaster"
  | "royal"
  | "other";

export type WingId = "barracks" | "forge" | "flesh" | "arcane" | "power" | "special";

/** Rooms that join and raise each other, so the board reads as a few neighbourhoods. */
export const WINGS: { id: WingId; name: string; help: string }[] = [
  { id: "barracks", name: "Barracks", help: "Garrison, Commander, Armoury, Spymaster: monster packs and rare monsters." },
  { id: "forge", name: "Forge", help: "Smithy and Golem Works: item rarity in chests, forging benches. Need power." },
  { id: "flesh", name: "Flesh", help: "Synthflesh Lab and Flesh Surgeon: experience, limb device. The Lab needs power." },
  { id: "arcane", name: "Arcane", help: "Alchemy Lab, Thaumaturge, Corruption and Sacrificial Chamber: rarity, gems, corruption." },
  { id: "power", name: "Power", help: "Generator: powers rooms in range. Place on a Path. Thaumaturge and Sacrificial Chamber can raise it." },
  { id: "special", name: "Special", help: "Royal Access Chamber, vaults and other rooms the planner does not rate." },
];

/** What a room may join: a room family or a Path (the Entrance counts as a Path). */
export type Link = RoomId | "path";

export type Upgrade =
  /** Tier 1 plus one for each threshold that the count of upgraders reaches. */
  | {
      kind: "count";
      by: RoomId[];
      /** Generators powering the room count too, up to this many (exiledb's 1.0 sheet). */
      power?: number;
      steps: number[];
    }
  /**
   * Tier 1 plus one for each different upgrader next to it (one kind: Tier 2, both: Tier
   * 3). Tier 4 needs both kinds and a third upgrader.
   */
  | { kind: "kinds"; by: RoomId[] }
  /** Matches the highest-tier neighbour of this type (Tier 1 with none). */
  | { kind: "follow"; from: RoomId }
  /** Raised in the game by an action, not by neighbours: the player sets the tier. */
  | { kind: "manual"; how: string }
  | { kind: "none" };

export type GoalId = "loot" | "xp" | "craft" | "balanced" | "rush";

export const GOALS: { id: GoalId; name: string; help: string }[] = [
  {
    id: "rush",
    name: "Rush to Atziri",
    help: "A straight road three tiles wide from the Entrance to Atziri, spare rooms on the edges.",
  },
  { id: "loot", name: "Loot and currency", help: "Item rarity, rare chests and equipment rooms." },
  { id: "xp", name: "Experience", help: "Monster packs, experience and monster effectiveness." },
  { id: "craft", name: "Crafting benches", help: "Forge, gem cutting, soul core and limb devices." },
  { id: "balanced", name: "Balanced", help: "A bit of everything." },
];

function v(loot: number, xp: number, craft: number): Record<GoalId, number> {
  const balanced = Math.round(((loot + xp + craft) / 3) * 10) / 10;
  // When rushing, a room is mostly worth its place on the road: a third of its usual value.
  return { loot, xp, craft, balanced, rush: Math.round(balanced * 3.3) / 10 };
}

export const ROOMS: RoomType[] = [
  {
    id: "garrison",
    wing: "barracks",
    connects: ["path", "commander", "armoury", "synthflesh", "spymaster"],
    family: "Garrison",
    tiers: ["Guardhouse", "Barracks", "Hall of War", "Warrior Assembly"],
    effect: "More monster packs",
    upgrade: { kind: "kinds", by: ["commander", "armoury"] },
    value: v(1, 2.5, 0),
    checked: false,
  },
  {
    id: "commander",
    wing: "barracks",
    connects: ["path", "garrison"],
    family: "Commander",
    tiers: ["Commander's Chamber", "Commander's Hall", "Commander's Headquarters", "Commander's Station"],
    effect: "Stronger rare monsters; may drop Medallions",
    upgrade: { kind: "count", by: ["garrison"], steps: [2, 3, 4] },
    value: v(1.5, 2, 0),
    checked: false,
  },
  {
    id: "armoury",
    wing: "barracks",
    connects: ["path", "smithy", "alchemy", "garrison"],
    family: "Armoury",
    tiers: ["Depot", "Arsenal", "Gallery", "Royal Reserves"],
    effect: "Equipment chests; rare equipment from Tier 3",
    upgrade: { kind: "kinds", by: ["smithy", "alchemy"] },
    value: v(2, 1.5, 0.5),
    checked: false,
  },
  {
    id: "generator",
    wing: "power",
    connects: ["path"],
    family: "Generator",
    tiers: ["Dynamo", "Shrine of Empowerment", "Solar Nexus", "Infinite Horizon"],
    effect: "Powers connected Paths and the rooms they face",
    upgrade: { kind: "kinds", by: ["thaumaturge", "sacrificial"] },
    value: v(0.5, 1, 0.5),
    checked: false,
  },
  {
    id: "synthflesh",
    wing: "flesh",
    connects: ["path", "surgeon", "garrison"],
    family: "Synthflesh Lab",
    tiers: ["Prosthetic Research", "Synthflesh Sanctum", "Crucible of Transcendence", "Supremacy of Function"],
    effect: "More monster experience",
    upgrade: { kind: "count", by: ["surgeon"], power: 1, steps: [1, 2, 3] },
    needsPower: true,
    value: v(0.5, 3, 0),
    checked: false,
  },
  {
    id: "surgeon",
    wing: "flesh",
    connects: ["path", "synthflesh"],
    family: "Flesh Surgeon",
    tiers: ["Surgeon's Ward", "Surgeon's Theatre", "Surgeon's Symphony", "Surgical Glory"],
    effect: "Limb modification device from Tier 3",
    upgrade: { kind: "follow", from: "synthflesh" },
    value: v(1, 1, 2.5),
    checked: false,
  },
  {
    id: "golem",
    wing: "forge",
    connects: ["path", "smithy"],
    family: "Golem Works",
    tiers: ["Workshop", "Automaton Lab", "Stone Legion", "Precision of Science"],
    effect: "Upgrades Smithy; boosts Spymaster",
    upgrade: { kind: "count", by: [], power: 2, steps: [1, 2, 3] },
    needsPower: true,
    value: v(0.5, 0.5, 1),
    checked: false,
  },
  {
    id: "smithy",
    wing: "forge",
    connects: ["path", "golem", "armoury"],
    family: "Smithy",
    tiers: ["Bronzeworks", "Chamber of Iron", "Golden Forge", "Immaculate Forge"],
    effect: "Chest item rarity; forging benches",
    upgrade: { kind: "count", by: ["golem"], power: 1, steps: [1, 2, 3] },
    needsPower: true,
    value: v(3, 0.5, 3),
    checked: false,
  },
  {
    id: "alchemy",
    wing: "arcane",
    connects: ["path", "thaumaturge", "armoury"],
    family: "Alchemy Lab",
    tiers: ["Chamber of Souls", "Core Machinarium", "Grand Phylactory", "Decorous Phylactory"],
    effect: "Dropped item rarity; Soul Core Infuser from Tier 3",
    upgrade: { kind: "count", by: ["thaumaturge"], steps: [1, 2, 3] },
    value: v(3, 0.5, 2),
    checked: false,
  },
  {
    id: "thaumaturge",
    wing: "arcane",
    connects: ["path", "sacrificial", "alchemy", "corruption"],
    family: "Thaumaturge",
    tiers: ["Thaumaturge's Laboratory", "Cuttery", "Cathedral", "Culmination"],
    effect: "Stronger temple rooms; gem cutting and gem corrupting",
    upgrade: { kind: "follow", from: "sacrificial" },
    value: v(1.5, 1.5, 3),
    checked: false,
  },
  {
    id: "corruption",
    wing: "arcane",
    connects: ["path", "sacrificial", "thaumaturge"],
    family: "Corruption Chamber",
    tiers: ["Crimson Hall", "Catalyst of Corruption", "Locus of Corruption", "Rapture of Corruption"],
    effect: "Monster modifier chance; Tier 3 destabilises on use",
    upgrade: { kind: "kinds", by: ["thaumaturge", "sacrificial"] },
    value: v(1.5, 1.5, 0.5),
    checked: false,
  },
  {
    id: "sacrificial",
    wing: "arcane",
    connects: ["path", "generator", "corruption", "thaumaturge"],
    family: "Sacrificial Chamber",
    tiers: ["Altar of Sacrifice", "Hall of Offerings", "Apex of Oblation", "Empyrean of Blood"],
    effect: "Rare chests and a unique item; grants Sacrifice Room cards",
    upgrade: { kind: "manual", how: "the Sacrifice Room card: it removes a dead end anywhere in the temple" },
    limit: 1,
    value: v(3, 0.5, 1.5),
    checked: false,
  },
  {
    id: "spymaster",
    wing: "barracks",
    connects: ["path", "garrison"],
    family: "Spymaster",
    tiers: ["Spymaster's Study", "Hall of Shadows", "Omnipresent Panopticon", "Espionage Core"],
    effect: "Boosts Golem Works",
    upgrade: { kind: "manual", how: "defeating other Spymasters in the game" },
    value: v(1, 1, 0.5),
    checked: false,
  },
  {
    id: "royal",
    wing: "special",
    connects: ["path"],
    family: "Royal Access Chamber",
    limit: 1,
    tiers: ["Royal Access Chamber"],
    effect: "Opens Atziri's chamber once it is done; placed after killing the Architect",
    upgrade: { kind: "none" },
    restricted: true,
    value: { loot: 0, xp: 0, craft: 0, balanced: 0, rush: 2 },
    checked: false,
  },
  ...Object.entries(VAULTS).map(([id, [family, effect]]): RoomType => ({
    id: id as keyof typeof VAULTS, family, effect, wing: "special", tiers: [family],
    connects: ["path"], restricted: true, upgrade: { kind: "none" }, checked: false, value: v(0, 0, 0),
  })),
  {
    id: "other",
    wing: "special",
    connects: ["path"],
    family: "Other room",
    tiers: ["Other room"],
    effect: "Placeholder for an unlisted room",
    upgrade: { kind: "none" },
    value: v(0, 0, 0),
    checked: true,
  },
];

export const ROOM = new Map(ROOMS.map((room) => [room.id, room]));

/** A few letters per room, for the small board tiles. */
export const SHORT: Record<RoomId, string> = {
  garrison: "Gar",
  commander: "Cmd",
  armoury: "Arm",
  generator: "Gen",
  synthflesh: "Syn",
  surgeon: "Surg",
  golem: "Golem",
  smithy: "Smith",
  alchemy: "Alch",
  thaumaturge: "Thau",
  corruption: "Corr",
  sacrificial: "Sac",
  spymaster: "Spy",
  royal: "Royal",
  currency: "Cur", lineage: "Gem", augments: "Rune", tablets: "Tab", uniques: "Uni", extraction: "Ext", terraforming: "Terra",
  other: "Room",
};

/** How a room gains tiers, in plain words. */
export function upgradeText(room: RoomType): string {
  const up = room.upgrade;
  if (room.id === "commander") return "Two adjacent Garrisons or Transcendent Barracks give Tier II. Three give Tier III.";
  const name = (id: RoomId) => ROOM.get(id)!.family;
  switch (up.kind) {
    case "kinds":
      return `Tier 2 with a ${name(up.by[0])} or a ${name(up.by[1])} next to it, Tier 3 with both.`;
    case "follow":
      return `Matches the highest-tier ${name(up.from)} next to it.`;
    case "manual":
      return `Raised by ${up.how}.`;
    case "none":
      return "Does not gain tiers.";
    case "count": {
      const sources = [];
      if (up.by.length) sources.push("Each adjacent " + up.by.map(name).join(" or ") + " adds one tier.");
      if (up.power) sources.push(up.power === 1 ? "A powered Path adds one tier, once." : "Each Generator reaching this room adds one tier, up to two.");
      return sources.join(" ");
    }
  }
}

/** What a room may be placed next to, in plain words. */
export function joinsText(room: RoomType): string {
  if (room.restricted) return "Place on a green Architect reward tile. Connect by Path later.";
  const names = room.connects.map((link) => (link === "path" ? "Path" : ROOM.get(link)!.family));
  return names.join(", ");
}

/** Tier as the game writes it on the board: I, II, III, IV. */
export const ROMAN = ["I", "II", "III", "IV"];

/** The line under a room's name in the game's tooltip, for example "Smithy Tier 2". */
export function tierTitle(room: RoomType, tier: number): string {
  return room.tiers.length > 1 ? `${room.family} Tier ${tier}` : room.family;
}

/**
 * Any name the game shows (a card's Tier 1 name, a higher tier's name such as "Chamber
 * of Iron", or the family) to the room and the tier that name stands for.
 */
export function findRoom(name: string): { room: RoomType; tier: number } | undefined {
  const wanted = name.trim().toLowerCase().replace(/\s+/g, " ");
  if (!wanted) return undefined;
  for (const room of ROOMS) {
    const k = room.tiers.findIndex((tier) => tier.toLowerCase() === wanted);
    if (k >= 0) return { room, tier: k + 1 };
    if (room.family.toLowerCase() === wanted) return { room, tier: 1 };
  }
  return undefined;
}

/** Room Card name (Tier 1 name) or family name to a room, case and spaces ignored. */
export function roomByName(name: string): RoomType | undefined {
  const wanted = name.trim().toLowerCase();
  return ROOMS.find(
    (room) => room.family.toLowerCase() === wanted || room.tiers.some((tier) => tier.toLowerCase() === wanted),
  );
}

/** Two neighbours that may not stand next to one room: at most `max` of `near` next to `room`. */
export interface Crowding {
  room: RoomId;
  near: RoomId;
  max: number;
}

export const CROWDING: Crowding[] = [
  { room: "garrison", near: "armoury", max: 1 },
  { room: "garrison", near: "synthflesh", max: 1 },
  { room: "garrison", near: "spymaster", max: 1 },
  { room: "armoury", near: "alchemy", max: 1 },
  { room: "corruption", near: "thaumaturge", max: 1 },
];

/** Two rooms that may not both stand next to one room. */
export interface Clash {
  room: RoomId;
  a: RoomId;
  b: RoomId;
}

export const CLASHES: Clash[] = [{ room: "garrison", a: "spymaster", b: "commander" }];

/**
 * Two rooms are joined (monsters and players walk through) when either lists the other in
 * `connects`, or when one is a Generator and the other raises it.
 */
export function linked(a: Link, b: Link): boolean {
  if (a === "path" || b === "path") return true;
  if (ROOM.get(a)?.connects.includes(b) || ROOM.get(b)?.connects.includes(a)) return true;
  if (a === "generator" || b === "generator") {
    const other = ROOM.get(a === "generator" ? b : a)!;
    const up = ROOM.get("generator")!.upgrade;
    return up.kind === "kinds" && up.by.includes(other.id);
  }
  return false;
}

/** A Garrison next to one of these becomes another kind of barracks. */
export const GARRISON_TURNS: { near: RoomId; into: string; tiers: string[]; upgrade: Upgrade }[] = [
  { near: "synthflesh", into: "Transcendent Barracks", tiers: ["Guardhouse", "Steelflesh Quarters", "Collective Legion", "Chamber of the Perfected"], upgrade: { kind: "count", by: ["synthflesh"], power: 1, steps: [1, 2, 3] } },
  { near: "spymaster", into: "Legion Barracks", tiers: ["Guardhouse", "Viper's Loyals", "Elite Legion", "Unmatched Legionnaires"], upgrade: { kind: "kinds", by: ["armoury", "spymaster"] } },
];

/** Generator reach by Generator tier, in steps along the grid (across plus up). */
export const GENERATOR_RANGE = [3, 4, 5, 6];

/** Rush goal weights: a road tile, a step still to go to Atziri, reaching Atziri, an edge blocker. */
export const RUSH = { road: 1.2, step: 1.5, reached: 8, architect: 3, blocker: 0.6 };

/** Grid side. Guides describe a 9 by 9 diamond. */
export const SIZE = 9;

/** Highest tier without and with the Temple Atlas "Transcendent Progress" passive. */
export const MAX_TIER = 3;
export const MAX_TIER_ATLAS = 4;

/** "Efficient Arteries" Temple Atlas passive: rooms with four room neighbours get this much more. */
export const ARTERIES_BONUS = 0.2;

/** How much each tier is worth against Tier 1. Tier 3 unlocks most room devices. */
export const TIER_WORTH = [1, 2.2, 3.6, 4.5];

/** Assumptions kept separate from the in-game glossary rules. */
export const TO_CHECK = [
  "Generator range is estimated at 3, 4, 5 and 6 steps, counting the receiving room. The fourth range is extrapolated.",
  "Copy each Path exactly as shown. The planner uses matching exits and assumes a new Path needs another Path or the Entrance.",
  "Crowding limits, special room connections and the extra neighbours needed for Tier IV are estimates. Set the observed tier in the inspector if it differs.",
  "Sacrifice Room targets connected dead ends. Protected rooms are excluded from suggestions. Check the highlighted targets in the game.",
  "Scores compare layouts for your goal. They do not predict drops, room loss or random rewards.",
];

// Base values per room, before duplicate-room penalties, Atlas and effect modifiers.
// https://poe2db.tw/us/Atziris_Temple
const standard = [10, 25, 35, 40];
const chest = [15, 30, 45, 50];
const effect = [8, 15, 22, 25];
const baseMods: Partial<Record<RoomId, [string, number[]]>> = {
  garrison: ["monster packs", [8, 12, 16, 20]],
  commander: ["rare monster effectiveness", standard],
  armoury: ["humanoid effectiveness", standard],
  generator: ["construct effectiveness", standard],
  smithy: ["more chest item rarity", chest],
  sacrificial: ["rare chests", chest],
  synthflesh: ["monster experience", [10, 20, 30, 35]],
  surgeon: ["unique monster effectiveness", [10, 20, 30, 35]],
  alchemy: ["monster drop rarity", standard],
  golem: ["Spymaster effect", effect],
  spymaster: ["Golem Works effect", effect],
  thaumaturge: ["temple room effect", effect],
  corruption: ["rare modifier chance", standard],
};

export function roomModifier(room: RoomId, tier: number, becomes?: string) {
  if (becomes) return "+" + standard[tier-1] + "% " + (becomes === "Legion Barracks" ? "rare" : "magic") + " packs";
  const mod = baseMods[room];
  return mod ? "+" + mod[1][tier-1] + "% " + mod[0] : "";
}
