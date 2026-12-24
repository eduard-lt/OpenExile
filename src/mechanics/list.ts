// Every mechanic with a tab, in the order the overview shows them. Facts come from the
// mechanics study of 2026-12-24 (player guides and PoE2DB, patch 1.0 to 1.0.1), in our own
// words; none is tested in the game yet. No Vue here, so it is tested with `npm test`.
import type { GlyphName } from "./glyphs.ts";

export type MechanicId =
  | "expedition" | "breach" | "delirium" | "ritual" | "abyss" | "temple" | "conquerors"
  | "essences" | "azmeri" | "strongboxes" | "shrines" | "exiles" | "circles"
  | "sekhemas" | "chaos"
  | "waystones" | "masters" | "bosses";

export type ShelfId = "encounters" | "extras" | "trials" | "atlas";

/** One stop in the picture: what you see, and a few words on it. */
export interface Stop {
  glyph: GlyphName;
  name: string;
  text: string;
}

export interface Mechanic {
  id: MechanicId;
  name: string;
  shelf: ShelfId;
  /** Used only in this mechanic's own pictures (DESIGN.md, "Mechanic colours"). */
  colour: string;
  /** One short line for the tile and under the title. */
  line: string;
  /** What the tab can do besides explain, shown on the tile. */
  tool?: string;
  /** From first click to reward. Left out when the page draws its own (ExpeditionPage.vue). */
  picture?: Stop[];
  /** Two to five short lines. Left out when the page brings its own. */
  steps?: string[];
  /** Numbers worth knowing: the number, then what it is. */
  numbers?: [string, string][];
  /** From the mechanic to its boss. */
  leads?: string[];
  /** Words that find the mechanic's price list among poe2scout's categories. */
  prices?: RegExp;
  /** Pages of the app that help with it. */
  pages?: { id: string; name: string }[];
  /** What is not certain yet. */
  doubts?: string[];
}

export const shelves: { id: ShelfId; name: string }[] = [
  { id: "encounters", name: "Big encounters" },
  { id: "extras", name: "Map extras" },
  { id: "trials", name: "Trials" },
  { id: "atlas", name: "Atlas" },
];

export const mechanics: Mechanic[] = [
  {
    id: "expedition", name: "Expedition", shelf: "encounters", colour: "#7fb0b5", tool: "Practice",
    line: "Blow up a dig site in the right order",
  },
  {
    id: "breach", name: "Breach", shelf: "encounters", colour: "#b08ac9",
    line: "Kill fast enough to fill the bar",
    picture: [
      { glyph: "breach", name: "Touch the hand", text: "The ring opens" },
      { glyph: "bar", name: "Fill the bar", text: "Kill fast, up to 100%" },
      { glyph: "crown", name: "Rares appear", text: "Sometimes Vruun too" },
      { glyph: "tree", name: "Genesis Tree", text: "Turn Wombgifts into items" },
    ],
    steps: [
      "Clear the edge of the ring first, then the centre.",
      "Spend Hiveblood before you reach the cap.",
      "Grow Lavish Wombgifts for steady currency and Catalysts.",
      "Move Genesis Tree points as often as you like: it is free.",
    ],
    numbers: [["100k", "Hiveblood cap"], ["300", "Splinters for a Revelatory Wombgift"], ["+1", "Breach for each Breach Tablet"]],
    leads: ["Breachstone", "Hive Fortress", "Tul and Esh", "Xesht"],
    prices: /breach/i,
  },
  {
    id: "delirium", name: "Delirium", shelf: "encounters", colour: "#b9b4ab",
    line: "Outrun the fog to the map boss",
    picture: [
      { glyph: "delirium", name: "Mirror", text: "Walk through to start" },
      { glyph: "fog", name: "Fog", text: "Leave it and it ends" },
      { glyph: "monster", name: "Further in", text: "Harder, and better loot" },
      { glyph: "bosses", name: "Map boss", text: "Kill it inside the fog" },
    ],
    steps: [
      "Keep moving, and choose open maps.",
      "Kill the map boss in the fog: it can leave fog on nearby maps.",
      "Raise that fog bank with cheap maps.",
      "Save your best Waystones for 200%.",
    ],
    numbers: [["4 to 5 s", "outside the fog ends it"], ["300", "Splinters for a Simulacrum"], ["3 = 1", "equal Emotions make the next grade"]],
    leads: ["Simulacrum", "Raven's Reflection", "Tangmazu"],
    prices: /delirium/i,
    doubts: ["Guides disagree on the Atlas points from Tangmazu: 3 or 2."],
  },
  {
    id: "ritual", name: "Ritual", shelf: "encounters", colour: "#b9637a", tool: "Prices",
    line: "Earn Tribute, then spend it well",
    picture: [
      { glyph: "ritual", name: "Clear the circle", text: "More monsters, more Tribute" },
      { glyph: "pack", name: "Fight them again", text: "The altar brings them back" },
      { glyph: "cards", name: "Favours", text: "Buy, defer or reroll" },
      { glyph: "crown", name: "The King", text: "Give him what is left" },
    ],
    steps: [
      "Finish every altar on the map before you spend.",
      "Buy or defer the valuable Favours, then reroll.",
      "Keep 1,000 to 1,500 Tribute after the last reroll to defer once more.",
      "Offer what is left to the King. Tribute is lost when you leave.",
    ],
    numbers: [["3", "altars in a map"], ["+1", "altar for each extra Ritual Tablet"], ["79", "area level for the rarest Omens"]],
    leads: ["Audience with the King", "Head of the King", "Five Rite maps", "The Bodach"],
    doubts: ["What deferring costs: guides say 10% to 15% of the price."],
  },
  {
    id: "abyss", name: "Abyss", shelf: "encounters", colour: "#86b06a",
    line: "Close the fissures, open the pit",
    picture: [
      { glyph: "abyss", name: "Fissures", text: "Kill what stands beside them" },
      { glyph: "pack", name: "Pit", text: "A bigger wave comes out" },
      { glyph: "bone", name: "Trove", text: "Bones to craft with" },
      { glyph: "well", name: "Well of Souls", text: "Pick one of three modifiers" },
    ],
    steps: [
      "Kill Rares that spawned there next to a fissure: they return with better loot.",
      "Pull Void Rares out of their black cloud first.",
      "Use Omen of Abyssal Echoes to see a second set of choices.",
      "Omen of Light and an Orb of Annulment let you try again.",
    ],
    numbers: [["1", "death locks you out of the Depths"], ["64", "highest item level for Gnawed bones"], ["40+", "modifier level from Ancient bones"]],
    leads: ["Tasgul or Vandroth", "Kulemak's Invitation", "Vessel of Kulemak"],
    prices: /abyss/i,
  },
  {
    id: "temple", name: "Temple", shelf: "encounters", colour: "#c98f55", tool: "Planner",
    line: "Lay out rooms, then run them",
    picture: [
      { glyph: "gem", name: "Crystals", text: "From Vaal Beacons in maps" },
      { glyph: "cards", name: "Room cards", text: "Lay them out from the Entrance" },
      { glyph: "temple", name: "Neighbours", text: "The right ones raise a room's tier" },
      { glyph: "bosses", name: "Atziri", text: "At the end of the road" },
    ],
    steps: [
      "Choose one goal: loot rooms, or a straight road to Atziri.",
      "Copy your board and cards into the planner below.",
      "Protect the room that matters with a Medallion: rooms are lost after each run.",
      "Take Atziri's Medallion before you leave.",
    ],
    numbers: [["6", "crystals a run"], ["60", "crystals you can store"], ["6", "Medallions you can store"]],
    doubts: ["Crystals a run and Atziri's Medallion come from one guide each.", "The planner's rules still need a check on patch 1.0."],
  },
  {
    id: "conquerors", name: "Conquerors of Wraeclast", shelf: "encounters", colour: "#8ea3bf", tool: "Army picker",
    line: "Match your army to the enemy",
    steps: [
      "When it starts, run past the front and kill their back row yourself.",
      "Losing? Reattempt the battle: you start again with all your troops.",
      "Finish The Blood Lord's Promise early: it opens the castle war.",
      "Give commanders spare Waystones: they run maps while you play.",
      "Save Treasury metals for gear you will keep: they lock in a random new modifier.",
    ],
    numbers: [["x2", "damage from the right counter"], ["1,800", "Power, the least an endgame enemy has"], ["+50%", "Power of Veteran troops, Elite +100%"]],
    leads: ["Found your stronghold", "Defend your lands", "Beat the three Sanguar clans", "Sevira"],
    doubts: [
      "Troops, tags and battles are the game's own data, from PoE2DB. The picker counts bonuses; it does not play out the battle.",
      "When a troop joins in the campaign comes from one guide. That outposts hire out every faction is our reading.",
      "The game draws the field at a slant, with 2 to 4 columns, says one player tool.",
    ],
  },
  {
    id: "essences", name: "Essences", shelf: "extras", colour: "#7fa3d9",
    line: "Free the monster, take its Essences",
    picture: [
      { glyph: "essences", name: "Crystal", text: "Shows its Essences" },
      { glyph: "monster", name: "Monster", text: "Free it and kill it" },
      { glyph: "gem", name: "Essence", text: "One modifier you can count on" },
      { glyph: "sword", name: "Your gear", text: "Magic becomes rare" },
    ],
    steps: [
      "Use Lesser to Greater Essences on a magic item.",
      "Use Perfect ones on a rare: they replace a random modifier.",
      "A Vaal Orb on the monster is a gamble. Skip it when a good Greater Essence shows.",
      "Omens of Crystallisation choose which side a Perfect Essence replaces.",
    ],
    numbers: [["72", "area level for Perfect Essences"]],
    prices: /essence/i,
    pages: [{ id: "craft", name: "Crafting" }],
    doubts: ["When to use a Vaal Orb comes from one guide."],
  },
  {
    id: "azmeri", name: "Azmeri Spirits", shelf: "extras", colour: "#8cc0a0",
    line: "Chase the wisp onto something big",
    picture: [
      { glyph: "azmeri", name: "Wisp", text: "Flees when you come near" },
      { glyph: "pack", name: "Packs", text: "Each one makes it stronger" },
      { glyph: "crown", name: "Rare or boss", text: "Gets possessed" },
      { glyph: "coin", name: "Reward", text: "Grows with the chase" },
    ],
    steps: [
      "Chase it through normal and magic packs first.",
      "Then drive it onto a Rare, a Rogue Exile or a boss.",
      "Do not leave it behind, or it fades.",
    ],
    doubts: ["The kinds of spirit and the tactics come from patch 0.5.2."],
  },
  {
    id: "strongboxes", name: "Strongboxes", shelf: "extras", colour: "#b39a78",
    line: "Survive the ambush, take the loot",
    picture: [
      { glyph: "strongboxes", name: "Box", text: "Read its name first" },
      { glyph: "coin", name: "Upgrade", text: "Only the good kinds" },
      { glyph: "pack", name: "Ambush", text: "Kill them all" },
      { glyph: "gem", name: "Loot", text: "The box unlocks" },
    ],
    steps: [
      "Spend currency only on Researcher's, Cartographer's and Ornate boxes.",
      "Kill everything that comes out: that unlocks the loot.",
      "Reopen Ventor's Contraption once or twice, then stop.",
    ],
    numbers: [["200", "gold to reopen Ventor's Contraption"], ["x10", "the price each time after"]],
  },
  {
    id: "shrines", name: "Shrines", shelf: "extras", colour: "#cdbb7c",
    line: "Save the good ones for the boss",
    picture: [
      { glyph: "shrines", name: "Shrine", text: "Read it, do not touch yet" },
      { glyph: "map", name: "Clear", text: "Find the boss first" },
      { glyph: "sword", name: "Touch", text: "The buff starts" },
      { glyph: "bosses", name: "Boss", text: "Fight while it lasts" },
    ],
    steps: ["Save a damage Shrine near the boss for the boss.", "Acceleration also makes your skills 60% faster."],
    numbers: [["45 s", "each buff lasts"], ["12", "kinds"], ["+40%", "movement speed from Acceleration"]],
  },
  {
    id: "exiles", name: "Rogue Exiles", shelf: "extras", colour: "#c08a9b",
    line: "They drop the uniques they wear",
    picture: [
      { glyph: "exiles", name: "Exile", text: "Fights like a player" },
      { glyph: "sword", name: "Real uniques", text: "Look at what it wears" },
      { glyph: "abyss", name: "Make it stronger", text: "Next to an Abyss fissure" },
      { glyph: "gem", name: "Loot", text: "Drops what it wore" },
    ],
    steps: [
      "Kill it beside an Abyss fissure and it returns stronger.",
      "Or drive an Azmeri Spirit onto it first.",
      "Be careful: if it kills you, it leaves.",
    ],
    numbers: [["+300%", "chance to meet them with Fellow Outcasts"]],
    doubts: ["The basics come from an April 2025 guide."],
  },
  {
    id: "circles", name: "Summoning Circles", shelf: "extras", colour: "#9d8fd0",
    line: "Call a boss when you are ready",
    picture: [
      { glyph: "circles", name: "Circle", text: "Activate it" },
      { glyph: "bosses", name: "Boss", text: "One comes out" },
      { glyph: "circles", name: "More runes", text: "Start the same circle again" },
    ],
    steps: ["Do circles inside a Ritual altar before the altar.", "Take Serle's Legacy on the Atlas to see many more."],
    numbers: [["+300%", "chance of circles with Serle's Legacy"], ["10%", "chance to make a nearby map boss Powerful"]],
  },
  {
    // SekhemasPage.vue draws the picture and brings the tool.
    id: "sekhemas", name: "Trial of the Sekhemas", shelf: "trials", colour: "#d1a877",
    line: "Do not get hit: Honour is your life", tool: "Affliction picker",
    steps: [
      "Relics first: 75% Honour resistance, then more Honour.",
      "Pick rooms by affliction first, then by reward.",
      "Spend Sacred Water on boons early. What is left at the end buys keys.",
      "Kill Hadi and Rafiq on floor 2 together.",
    ],
    pages: [{ id: "relics", name: "Relic search" }],
    doubts: [
      "Effects are from the game's data. How bad each affliction is, is our own judgement from three guides.",
      "Guides disagree on Golden Smoke and Tradition's Demand. Only one says All-Seeing Eye lifts the Smokes.",
    ],
  },
  {
    // ChaosPage.vue draws the picture and brings the tool.
    id: "chaos", name: "Trial of Chaos", shelf: "trials", colour: "#b583a6",
    line: "Pick the penalty that hurts you least", tool: "Penalty picker",
    steps: [
      "Tick your build below, then compare the three on offer.",
      "Taking the same penalty again makes it stronger.",
      "All three bad? Leave with your loot.",
      "Rounds 4, 7 and 10 are bosses: keep them simple.",
    ],
    leads: ["Uxmal, Bahlak, Chetza", "Three Fates", "The Trialmaster"],
    prices: /ultimatum|soul core/i,
    doubts: ["Effects are from the game's data. How bad each penalty is, is our own judgement from three guides."],
  },
  {
    id: "waystones", name: "Waystones and Tablets", shelf: "atlas", colour: "#7fa8a0",
    line: "More modifiers, fewer revives", tool: "Map planner",
    picture: [
      { glyph: "waystones", name: "Waystone", text: "Opens a map" },
      { glyph: "bar", name: "Modifiers", text: "More reward, fewer revives" },
      { glyph: "tablet", name: "Tablets", text: "Add encounters, 10 uses" },
      { glyph: "bosses", name: "Powerful boss", text: "Can drop the next tier" },
    ],
    steps: [
      "Use Tablets of the mechanic you farm.",
      "Add an Overseer Tablet to climb tiers.",
      "Three Waystones of a tier make one of the next.",
      "Dying a lot? Stop at five modifiers.",
    ],
    numbers: [["10-25%", "more Waystones from each modifier"], ["+1", "area level for each tier, from 65"], ["T16", "only by corrupting a T15"]],
    pages: [{ id: "waystones", name: "Waystone search" }, { id: "tablets", name: "Tablet search" }],
    doubts: [
      "Guides disagree on two spots: revives with one modifier (4 or 5), and whether a Waystone with none opens a slot.",
      "How much a second Abyss or Temple Tablet adds is not known.",
    ],
  },
  {
    // MastersPage.vue draws the picture and brings the tool.
    id: "masters", name: "Atlas Masters", shelf: "atlas", colour: "#a9a6d0",
    line: "One Master at a time, free to switch", tool: "Goal picker",
    steps: [
      "Meet all three: each is good at something else.",
      "Their four tasks open four rows. Each gives a point to spend in any open row.",
      "Set all three up once, then switch before a map. It costs nothing.",
    ],
    numbers: [["4", "options active, any rows"], ["36", "options, 12 for each Master"], ["0", "cost to switch or change them"]],
    doubts: [
      "Options are from the game's data and patch notes. Which to take is our choice from four guides.",
      "The Waystone tiers for Hilda's beasts come from one guide. No option adds Expeditions.",
    ],
  },
  {
    // BossesPage.vue brings the tool and the drops.
    id: "bosses", name: "Bosses and Keys", shelf: "atlas", colour: "#b98f86",
    line: "Which key opens which fight", tool: "Key checklist",
    picture: [
      { glyph: "map", name: "Farm", text: "Each boss has its own source" },
      { glyph: "key", name: "Key", text: "Use it, or sell it" },
      { glyph: "bosses", name: "Boss", text: "The quest version comes first" },
      { glyph: "coin", name: "Loot", text: "Uniques nothing else drops" },
    ],
    steps: [
      "Follow each quest first: it hands you a key to an easier version of the boss.",
      "After that, every fight costs a key and the boss is harder.",
      "Look at the price before you use a key: selling it can pay more.",
      "League bosses also give points for their part of the Atlas tree.",
    ],
    numbers: [["3", "Atlas points from a league boss"], ["6", "from the Aberration"], ["T15", "Waystone for a Citadel"]],
    doubts: [
      "Which castle drops which Signet after the quest comes from two player sites.",
      "How often a boss drops each unique is not published.",
    ],
  },
];

export function mechanic(id: string): Mechanic | undefined {
  return mechanics.find((entry) => entry.id === id);
}

/** The main window's page id of a mechanic. The rail marks "mechanics" for all of them. */
export function pageOf(id: MechanicId): string {
  return `mechanics/${id}`;
}

/** The mechanic a page id opens, if it is one. */
export function mechanicOfPage(page: string): MechanicId | undefined {
  return page.startsWith("mechanics/") ? mechanic(page.slice("mechanics/".length))?.id : undefined;
}

/** The currency price lists a mechanic's words match, two at most: each one is a request. */
export function listsFor<T extends { kind: string; id: string; label: string }>(words: RegExp, categories: T[]): T[] {
  return categories.filter((c) => c.kind === "currency" && words.test(`${c.id} ${c.label}`)).slice(0, 2);
}

/** The dearest items with a price, dearest first. */
export function dearest<T extends { price: number | null }>(items: T[], count = 5): T[] {
  return items
    .filter((item) => item.price != null)
    .sort((a, b) => b.price! - a.price!)
    .slice(0, count);
}
