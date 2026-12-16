// Temple of Atziri room rules (roadmap part 4a). Everything the planner knows about the
// game lives in this one file, so a patch that changes a rule is a data edit here.
//
// Sources, read 2026-12-16, in our own words: poe2db "Atziri's Temple" and "Room Upgrades"
// (room families, tier names, which rooms upgrade which), poe2temple.blog's guide (grid,
// neighbour counts, Generator range, forbidden neighbours), mobalytics and akrpg cheat
// sheets, and the 0.5.0 patch notes (Tier 4 from the Temple Atlas, rooms that cannot be
// removed become Paths). The sources disagree in places; every value marked `checked:
// false` is our best reading and must be checked by the owner in the game.

/** A room family. The game names each tier differently: the Room Card shows the Tier 1 name. */
export interface RoomType {
  id: RoomId;
  /** Family name used by guides, for example "Smithy". */
  family: string;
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
  /** Value per goal, 0 to 3, before the tier is applied. */
  value: Record<GoalId, number>;
  /** True once the owner has checked this room's rules in the game. */
  checked: boolean;
}

export type RoomId =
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
  | "other";

export type Upgrade =
  /** Tier 1 plus one for each threshold that the count of upgraders reaches. */
  | { kind: "count"; by: RoomId[]; power?: boolean; steps: number[] }
  /** Same tier as the best neighbour of this type (Tier 1 with none). */
  | { kind: "copy"; from: RoomId }
  /** Raised in the game by an action, not by neighbours: the player sets the tier. */
  | { kind: "manual"; how: string }
  | { kind: "none" };

export type GoalId = "loot" | "xp" | "craft" | "balanced";

export const GOALS: { id: GoalId; name: string; help: string }[] = [
  { id: "loot", name: "Loot and currency", help: "Item rarity, rare chests and equipment rooms." },
  { id: "xp", name: "Experience", help: "Monster packs, experience and monster effectiveness." },
  { id: "craft", name: "Crafting benches", help: "Forge, gem cutting, soul core and limb devices." },
  { id: "balanced", name: "Balanced", help: "A bit of everything." },
];

function v(loot: number, xp: number, craft: number): Record<GoalId, number> {
  return { loot, xp, craft, balanced: Math.round(((loot + xp + craft) / 3) * 10) / 10 };
}

export const ROOMS: RoomType[] = [
  {
    id: "garrison",
    family: "Garrison",
    tiers: ["Guardhouse", "Barracks", "Hall of War", "Warrior Assembly"],
    effect: "More monster packs",
    upgrade: { kind: "count", by: ["commander", "armoury"], steps: [1, 2, 3] },
    value: v(1, 2.5, 0),
    checked: false,
  },
  {
    id: "commander",
    family: "Commander",
    tiers: ["Commander's Chamber", "Commander's Hall", "Commander's Headquarters", "Commander's Station"],
    effect: "Stronger rare monsters; may drop Medallions",
    upgrade: { kind: "count", by: ["garrison"], steps: [2, 3, 4] },
    value: v(1.5, 2, 0),
    checked: false,
  },
  {
    id: "armoury",
    family: "Armoury",
    tiers: ["Depot", "Arsenal", "Gallery", "Royal Reserves"],
    effect: "Equipment chests; rare equipment from Tier 3",
    upgrade: { kind: "count", by: ["smithy", "alchemy"], steps: [1, 2, 3] },
    value: v(2, 1.5, 0.5),
    checked: false,
  },
  {
    id: "generator",
    family: "Generator",
    tiers: ["Dynamo", "Shrine of Empowerment", "Solar Nexus", "Infinite Horizon"],
    effect: "Powers rooms in range",
    upgrade: { kind: "count", by: ["thaumaturge", "sacrificial"], steps: [1, 2, 3] },
    value: v(0.5, 1, 0.5),
    checked: false,
  },
  {
    id: "synthflesh",
    family: "Synthflesh Lab",
    tiers: ["Prosthetic Research", "Synthflesh Sanctum", "Crucible of Transcendence", "Supremacy of Function"],
    effect: "More monster experience",
    upgrade: { kind: "count", by: ["surgeon"], power: true, steps: [1, 2, 3] },
    needsPower: true,
    value: v(0.5, 3, 0),
    checked: false,
  },
  {
    id: "surgeon",
    family: "Flesh Surgeon",
    tiers: ["Surgeon's Ward", "Surgeon's Theatre", "Surgeon's Symphony", "Surgical Glory"],
    effect: "Limb modification device from Tier 3",
    upgrade: { kind: "copy", from: "synthflesh" },
    value: v(1, 1, 2.5),
    checked: false,
  },
  {
    id: "golem",
    family: "Golem Works",
    tiers: ["Workshop", "Automaton Lab", "Stone Legion", "Precision of Science"],
    effect: "Upgrades Smithy; boosts Spymaster",
    upgrade: { kind: "count", by: [], power: true, steps: [1, 2, 3] },
    needsPower: true,
    value: v(0.5, 0.5, 1),
    checked: false,
  },
  {
    id: "smithy",
    family: "Smithy",
    tiers: ["Bronzeworks", "Chamber of Iron", "Golden Forge", "Immaculate Forge"],
    effect: "Chest item rarity; forging benches",
    upgrade: { kind: "count", by: ["golem"], power: true, steps: [1, 2, 3] },
    needsPower: true,
    value: v(3, 0.5, 3),
    checked: false,
  },
  {
    id: "alchemy",
    family: "Alchemy Lab",
    tiers: ["Chamber of Souls", "Core Machinarium", "Grand Phylactory", "Decorous Phylactory"],
    effect: "Dropped item rarity; Soul Core Infuser from Tier 3",
    upgrade: { kind: "count", by: ["thaumaturge"], steps: [1, 2, 3] },
    value: v(3, 0.5, 2),
    checked: false,
  },
  {
    id: "thaumaturge",
    family: "Thaumaturge",
    tiers: ["Thaumaturge's Laboratory", "Cuttery", "Cathedral", "Culmination"],
    effect: "Stronger temple rooms; gem cutting and gem corrupting",
    upgrade: { kind: "copy", from: "sacrificial" },
    value: v(1.5, 1.5, 3),
    checked: false,
  },
  {
    id: "corruption",
    family: "Corruption Chamber",
    tiers: ["Crimson Hall", "Catalyst of Corruption", "Locus of Corruption", "Rapture of Corruption"],
    effect: "Monster modifier chance; Tier 3 destabilises on use",
    upgrade: { kind: "count", by: ["thaumaturge", "sacrificial"], steps: [1, 2, 3] },
    value: v(1.5, 1.5, 0.5),
    checked: false,
  },
  {
    id: "sacrificial",
    family: "Sacrificial Chamber",
    tiers: ["Altar of Sacrifice", "Hall of Offerings", "Apex of Oblation", "Empyrean of Blood"],
    effect: "Rare chests and a unique item",
    upgrade: { kind: "manual", how: "sacrificing other rooms in the game" },
    limit: 1,
    value: v(3, 0.5, 1.5),
    checked: false,
  },
  {
    id: "spymaster",
    family: "Spymaster",
    tiers: ["Spymaster's Study", "Hall of Shadows", "Omnipresent Panopticon", "Espionage Core"],
    effect: "Boosts Golem Works",
    upgrade: { kind: "manual", how: "defeating other Spymasters in the game" },
    value: v(1, 1, 0.5),
    checked: false,
  },
  {
    id: "other",
    family: "Other room",
    tiers: ["Other room"],
    effect: "A vault, the Architect or any room the planner does not rate",
    upgrade: { kind: "none" },
    value: v(0, 0, 0),
    checked: true,
  },
];

export const ROOM = new Map(ROOMS.map((room) => [room.id, room]));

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
  { room: "garrison", near: "spymaster", max: 1 },
  { room: "corruption", near: "thaumaturge", max: 1 },
];

/** A Garrison next to one of these becomes another kind of barracks. */
export const GARRISON_TURNS: { near: RoomId; into: string }[] = [
  { near: "synthflesh", into: "Transcendent Barracks" },
  { near: "spymaster", into: "Legion Barracks" },
];

/** Generator reach by Generator tier, in steps along the grid (across plus up). */
export const GENERATOR_RANGE = [3, 4, 5, 6];

/** Grid side. Guides describe a 9 by 9 diamond. */
export const SIZE = 9;

/** Highest tier without and with the Temple Atlas "Transcendent Progress" passive. */
export const MAX_TIER = 3;
export const MAX_TIER_ATLAS = 4;

/** "Efficient Arteries" Temple Atlas passive: rooms with four room neighbours get this much more. */
export const ARTERIES_BONUS = 0.2;

/** How much each tier is worth against Tier 1. Tier 3 unlocks most room devices. */
export const TIER_WORTH = [1, 2.2, 3.6, 4.5];

/** Rules the owner should check in the game. Shown on the page. */
export const TO_CHECK: string[] = [
  "Room Cards show the Tier 1 name (Guardhouse is a Garrison, Bronzeworks a Smithy, Dynamo a Generator, Altar of Sacrifice a Sacrificial Chamber).",
  "A card may go on any empty tile next to the Entrance, a Path or a room that is joined to the Entrance.",
  "Garrison gains a tier per Commander or Armoury next to it (1, 2, 3).",
  "Commander needs 2 Garrisons next to it for Tier 2 and 3 for Tier 3.",
  "Armoury gains a tier per Smithy or Alchemy Lab next to it.",
  "Smithy and Synthflesh Lab gain a tier per Generator in range, and per Golem Works or Flesh Surgeon next to them.",
  "Golem Works gains a tier per Generator in range.",
  "Generator reach is 3, 4 and 5 tiles at Tier 1, 2 and 3, counted across plus up.",
  "Flesh Surgeon copies the tier of the best Synthflesh Lab next to it; Thaumaturge copies the best Sacrificial Chamber.",
  "Not allowed: a Garrison with 2 Armouries or 2 Spymasters next to it, a Corruption Chamber with 2 Thaumaturges next to it, a second Sacrificial Chamber.",
  "What is needed for Tier 4 after the Temple Atlas passive (the planner guesses one more neighbour).",
];
