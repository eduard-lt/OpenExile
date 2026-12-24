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
  /** From first click to reward. */
  picture: Stop[];
  /** Three to five short lines. */
  steps: string[];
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
    id: "expedition", name: "Expedition", shelf: "encounters", colour: "#7fb0b5",
    line: "Blow up a dig site in the right order",
    picture: [
      { glyph: "tablet", name: "Remnants", text: "Read their rewards first" },
      { glyph: "charge", name: "Charges", text: "They go off in the order you place them" },
      { glyph: "pack", name: "Monsters", text: "Carry runes from earlier blasts" },
      { glyph: "strongboxes", name: "Reward", text: "Pick one, then fight for it" },
    ],
    steps: [
      "Look at every Remnant before you place a charge.",
      "Blast a helpful Remnant early: its gold rune passes to later monsters.",
      "Put the best reward last.",
      "Go for big monster flags and gold chests. Take white chests only on the way.",
    ],
    numbers: [["15", "charges in a Grand Expedition"], ["T6+", "Waystone for a Grand Expedition"], ["T15", "most Remnants"]],
    leads: ["Logbook", "Olroth", "The Aberration"],
    prices: /expedition/i,
    doubts: ["No source gives the blast size or how far apart charges can be."],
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
    id: "conquerors", name: "Conquerors of Wraeclast", shelf: "encounters", colour: "#8ea3bf",
    line: "Match your army to the enemy",
    picture: [
      { glyph: "strongboxes", name: "Supplies", text: "Clear every cache" },
      { glyph: "shield", name: "Troops", text: "Hire with gold" },
      { glyph: "sword", name: "Battle", text: "You break the back line" },
      { glyph: "conquerors", name: "Castles", text: "More than 100, shared" },
    ],
    steps: [
      "Bring troops that counter the enemy: placement beats numbers.",
      "Put shield troops in front of archers and casters.",
      "Finish The Blood Lord's Promise early: it opens the castle war.",
      "Give commanders your spare Waystones: they run maps while you are away.",
      "Save Treasury metals for gear you will keep.",
    ],
    numbers: [["+100%", "damage from the right counter"], ["1,800+", "Power of endgame armies"], ["+50%", "Power of Veteran troops"]],
    doubts: ["Troop costs changed in 1.0.0c and need a check.", "Dead troops being gone for good comes from one guide."],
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
    id: "sekhemas", name: "Trial of the Sekhemas", shelf: "trials", colour: "#d1a877",
    line: "Do not get hit: Honour is your life",
    picture: [
      { glyph: "key", name: "Barya", text: "Its level sets the floors" },
      { glyph: "door", name: "Rooms", text: "Look one ahead" },
      { glyph: "heart", name: "Honour", text: "Zero ends the run" },
      { glyph: "sekhemas", name: "Ascendancy", text: "Points at the end" },
    ],
    steps: [
      "Relics: Honour resistance first, then maximum Honour.",
      "Take only afflictions that a later boon can cancel.",
      "Avoid afflictions that hide the map.",
      "Spend sacred water early, on boons that pay back.",
    ],
    numbers: [["75%", "Honour resistance to aim for"], ["60", "Barya level for 3 floors, points 5 and 6"], ["75", "Barya level for 4 floors, points 7 and 8"]],
    pages: [{ id: "relics", name: "Relic search" }],
  },
  {
    id: "chaos", name: "Trial of Chaos", shelf: "trials", colour: "#b583a6",
    line: "Pick the penalty that hurts you least",
    picture: [
      { glyph: "cards", name: "Three penalties", text: "Choose one each round" },
      { glyph: "pack", name: "Round", text: "Penalties stack" },
      { glyph: "bosses", name: "Boss", text: "Rounds 4, 7 and 10" },
      { glyph: "chaos", name: "Three Fates", text: "Open the Trialmaster" },
    ],
    steps: [
      "Skip penalties that hit what your build depends on.",
      "Lethal Rare Monsters is a good pick: it adds loot.",
      "Avoid Reduced Recovery, Damaged Defences and Reduced Resistances.",
      "Never let Stalking Shade reach 7 Ruin: it ends the run.",
    ],
    numbers: [["60", "key level for 7 rounds"], ["75", "key level for 10 rounds, points 5 and 6"], ["3", "Fates for points 7 and 8"]],
    leads: ["Uxmal, Bahlak, Chetza", "Three Fates", "The Trialmaster"],
    prices: /ultimatum|soul core/i,
  },
  {
    id: "waystones", name: "Waystones and Tablets", shelf: "atlas", colour: "#7fa8a0",
    line: "More modifiers, fewer revives", tool: "Searches",
    picture: [
      { glyph: "waystones", name: "Waystone", text: "Opens a map" },
      { glyph: "bar", name: "Modifiers", text: "More reward, fewer revives" },
      { glyph: "tablet", name: "Tablets", text: "Add encounters, 10 uses" },
      { glyph: "bosses", name: "Powerful boss", text: "Drops the next tier" },
    ],
    steps: [
      "Match your Tablets to the mechanic you farm.",
      "Use an Overseer Tablet to make the boss Powerful.",
      "Trade three Waystones of one tier for one of the next.",
      "Read a Waystone with six modifiers twice: one death ends the map.",
    ],
    numbers: [["3", "modifiers open the second Tablet slot"], ["6", "modifiers open the third, with no revives"], ["T16", "is area level 80"]],
    pages: [{ id: "waystones", name: "Waystone search" }, { id: "tablets", name: "Tablet search" }],
    doubts: ["Whether an empty Tablet slot adds random encounters: only one guide says so."],
  },
  {
    id: "masters", name: "Atlas Masters", shelf: "atlas", colour: "#a9a6d0",
    line: "One Master at a time, free to switch",
    picture: [
      { glyph: "map", name: "Pick a goal", text: "What do you farm?" },
      { glyph: "waystones", name: "Doryani", text: "Stronger Waystones, denser maps" },
      { glyph: "monster", name: "Hilda", text: "Harder monsters, bigger rewards" },
      { glyph: "strongboxes", name: "Jado", text: "Uniques and Strongboxes" },
    ],
    steps: ["Start with Doryani: a good general choice.", "Switch whenever your goal changes: it costs nothing.", "Fill all four passives of the Master you use."],
    numbers: [["4", "passives active"], ["12", "to choose from, each Master"]],
  },
  {
    id: "bosses", name: "Bosses and Keys", shelf: "atlas", colour: "#b98f86",
    line: "Which key opens which fight",
    picture: [
      { glyph: "map", name: "Farm", text: "Each boss has its own source" },
      { glyph: "key", name: "Key", text: "Use it or sell it" },
      { glyph: "bosses", name: "Boss", text: "Gives Atlas points" },
      { glyph: "coin", name: "Loot", text: "What the boss drops" },
    ],
    steps: ["Check the price of a key before you use it.", "Get the Atlas points from every league boss.", "Three Crisis Fragments open the Arbiter of Ash."],
    numbers: [["3", "Atlas points from most league bosses"], ["6", "from the Aberration"], ["T15", "maps for the Citadels"]],
    prices: /fragment|vault/i,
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
