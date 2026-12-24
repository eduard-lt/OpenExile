// Every pinnacle boss with a key: its pieces, where they come from and what the boss drops.
// Sources and open questions: docs/BOSSES-TEST.md. No Vue here, so it is tested with `npm test`.
import type { GlyphName } from "../glyphs.ts";
import type { MechanicId } from "../list.ts";

export interface Piece {
  /** The game's own item name, which also finds its price. */
  name: string;
  /** The name on its tile, where the picture and the boss say the rest. */
  short: string;
  from: string;
  glyph: GlyphName;
  /** How many one fight takes. */
  count: number;
}

export interface Boss {
  id: string;
  name: string;
  glyph: GlyphName;
  /** The tab it belongs to: its colour, and the way there. Left out for the two Arbiters. */
  mechanic?: MechanicId;
  pieces: Piece[];
  /** Where the key goes. */
  place: string;
  /** Atlas points for a kill, where known. */
  points?: number;
  /** Two or three short lines: from nothing to the key. */
  how: string[];
  /** Uniques only this boss drops, most wanted first by how rare they are. */
  drops: string[];
}

export type ShelfId = "pieces" | "single";
export const shelves: { id: ShelfId; name: string; bosses: Boss[] }[] = [
  {
    id: "pieces",
    name: "Keys in pieces",
    bosses: [
      {
        id: "ash", name: "Arbiter of Ash", glyph: "flame", place: "Burning Monolith",
        pieces: [
          { name: "Ancient Crisis Fragment", short: "Ancient", from: "Iron Citadel", glyph: "shard", count: 1 },
          { name: "Faded Crisis Fragment", short: "Faded", from: "Copper Citadel", glyph: "shard", count: 1 },
          { name: "Weathered Crisis Fragment", short: "Weathered", from: "Stone Citadel", glyph: "shard", count: 1 },
        ],
        how: [
          "Look for beams in the fog: blue is Iron, orange Copper, red Stone.",
          "Citadels need a Tier 15 Waystone.",
          "More Waystone chance on that Waystone can drop extra fragments.",
        ],
        drops: ["Sacred Flame", "Prism of Belief", "Solus Ipse", "Sine Aequo", "Morior Invictus"],
      },
      {
        id: "divinity", name: "Arbiter of Divinity", glyph: "tower", place: "Origin Tower",
        pieces: [
          { name: "Origin Spark", short: "Spark", from: "Patriarch Halls", glyph: "flame", count: 1 },
          { name: "Origin Cradle", short: "Cradle", from: "Matriarch Halls", glyph: "well", count: 1 },
        ],
        how: [
          "Beat the Arbiter of Ash first.",
          "Both Halls show a smooth orange beam. You can lose them for good, so go in prepared.",
          "Join the two in the Origin Tower, then take the Core to the top.",
        ],
        drops: ["Immaculate Adherence", "The Ordained", "Opportunity", "Decree of Flight"],
      },
      {
        id: "sevira", name: "Sevira", glyph: "conquerors", mechanic: "conquerors", place: "Sanguar Sanctuary",
        pieces: [
          { name: "Sevira's First Signet", short: "First", from: "Rathmire Castle", glyph: "ring", count: 1 },
          { name: "Sevira's Second Signet", short: "Second", from: "Lazarin Castle", glyph: "ring", count: 1 },
          { name: "Sevira's Third Signet", short: "Third", from: "Morukoa Castle", glyph: "ring", count: 1 },
        ],
        how: [
          "The quest gives the first three once the castle lords and warlords are beaten.",
          "Later ones drop at the three clans' castles.",
        ],
        drops: ["Pale Sovereign's Demand", "Cradle of Blood", "Belmund's Bane", "Belmund's Bandolier"],
      },
      {
        id: "trialmaster", name: "The Trialmaster", glyph: "chaos", mechanic: "chaos", place: "Temple of Chaos",
        pieces: [
          { name: "Cowardly Fate", short: "Cowardly", from: "Uxmal", glyph: "skull", count: 1 },
          { name: "Deadly Fate", short: "Deadly", from: "Bahlak", glyph: "skull", count: 1 },
          { name: "Victorious Fate", short: "Victorious", from: "Chetza", glyph: "skull", count: 1 },
        ],
        how: [
          "Take a level 75 Ultimatum through all 10 rounds.",
          "The round 10 boss drops its own Fate. The door is beside your reward.",
        ],
        drops: ["The Adorned", "Hateforge", "Mahuxotl's Machination", "Zerphi's Genesis"],
      },
    ],
  },
  {
    id: "single",
    name: "One-item keys",
    bosses: [
      {
        id: "xesht", name: "Xesht", glyph: "breach", mechanic: "breach", place: "Monastery of the Keepers", points: 3,
        pieces: [{ name: "Breachlord Sac", short: "Breachlord Sac", from: "Tul and Esh", glyph: "heart", count: 1 }],
        how: [
          "300 Breach Splinters grow a Breachstone at the Genesis Tree.",
          "It opens a Hive Fortress. Beat Tul and Esh there.",
        ],
        drops: ["Controlled Metamorphosis", "Hand of Wisdom and Action", "Skin of the Loyal", "Xoph's Blood"],
      },
      {
        id: "tangmazu", name: "Tangmazu", glyph: "delirium", mechanic: "delirium", place: "Withered Willow", points: 3,
        pieces: [{ name: "Raven's Reflection", short: "Raven's Reflection", from: "Simulacrum", glyph: "delirium", count: 1 }],
        how: ["300 Simulacrum Splinters make a Simulacrum.", "Clear all 7 waves: the last one always drops the key."],
        drops: ["Split Personality", "The Raven's Flock", "Horror's Flight", "The Auspex"],
      },
      {
        id: "king", name: "King in the Mists", glyph: "crown", mechanic: "ritual", place: "Realmgate",
        pieces: [{ name: "An Audience with the King", short: "Audience", from: "Ritual Tribute", glyph: "cards", count: 1 }],
        how: ["Offer spare Tribute to the King after each Ritual.", "He drops the Head of the King: that starts the way to the Bodach."],
        drops: ["Pragmatism", "From Nothing", "The Burden of Shadows", "Ingenuity"],
      },
      {
        id: "bodach", name: "The Bodach", glyph: "skull", mechanic: "ritual", place: "Caer Tarth", points: 3,
        pieces: [{ name: "Call of the Shadows", short: "Call of the Shadows", from: "Rite maps", glyph: "feather", count: 5 }],
        how: [
          "Give the Head of the King to Aoife in Caer Tarth.",
          "Run the five Rite maps. The last altar of each gives one Call.",
        ],
        drops: ["Periphery", "Liminal Coil", "Sylvan's Effigy", "Forgotten Warden"],
      },
      {
        id: "kulemak", name: "Vessel of Kulemak", glyph: "abyss", mechanic: "abyss", place: "Well of Souls", points: 3,
        pieces: [{ name: "Kulemak's Invitation", short: "Invitation", from: "Tasgul, Vandroth", glyph: "tablet", count: 1 }],
        how: [
          "Follow an Abyss into the Depths and beat Tasgul or Vandroth.",
          "Letting the Vessel revive makes it harder and its ring better.",
        ],
        drops: ["Grip of Kulemak"],
      },
      {
        id: "aberration", name: "The Aberration", glyph: "expedition", mechanic: "expedition", place: "Ruins of Kingsmarch", points: 6,
        pieces: [{ name: "The Triskelion Reforged", short: "Triskelion", from: "Olroth", glyph: "triskelion", count: 1 }],
        how: [
          "Open islands with Logbooks until you find Olroth.",
          "Reforge his Shattered Triskelion at the Verisium Anvil.",
        ],
        drops: ["Twisted Empyrean", "The Unleashed", "Eventide Petals", "Eyes of the Runefather"],
      },
    ],
  },
];

export const bosses: Boss[] = shelves.flatMap((shelf) => shelf.bosses);

/** How many of each piece the player has, by the piece's name. */
export type Owned = Record<string, number>;

const has = (owned: Owned, piece: Piece) => Math.min(owned[piece.name] ?? 0, piece.count);

/** Pieces a boss still needs; a stack counts each of its items. */
export function missing(boss: Boss, owned: Owned): { piece: Piece; count: number }[] {
  return boss.pieces
    .map((piece) => ({ piece, count: piece.count - has(owned, piece) }))
    .filter(({ count }) => count > 0);
}

/** A tap adds one; a tap on a full piece takes it all away again. */
export function tapped(owned: Owned, piece: Piece): Owned {
  const now = has(owned, piece);
  return { ...owned, [piece.name]: now >= piece.count ? 0 : now + 1 };
}

/** The key was used: its pieces are gone. */
export function spent(owned: Owned, boss: Boss): Owned {
  const left = { ...owned };
  for (const { name } of boss.pieces) delete left[name];
  return left;
}

/** Bosses whose key is complete, and those whose key is begun, nearest to done first. */
export function progress(owned: Owned): { ready: Boss[]; begun: Boss[] } {
  const left = (boss: Boss) => missing(boss, owned).reduce((sum, { count }) => sum + count, 0);
  return {
    ready: bosses.filter((boss) => left(boss) === 0),
    begun: bosses
      .filter((boss) => left(boss) > 0 && boss.pieces.some((piece) => has(owned, piece) > 0))
      .sort((a, b) => left(a) - left(b)),
  };
}

export type Prices = Record<string, number>;

/** What a list of pieces costs, or nothing when one of them has no price. */
export function cost(pieces: { piece: Piece; count: number }[], prices: Prices): number | null {
  let sum = 0;
  for (const { piece, count } of pieces) {
    const price = prices[piece.name];
    if (price == null) return null;
    sum += price * count;
  }
  return sum;
}

export const wholeKey = (boss: Boss) => boss.pieces.map((piece) => ({ piece, count: piece.count }));

/** The dearest drops with a price, dearest first, each with its boss. */
export function dearestDrops(prices: Prices, count = 6): { name: string; boss: Boss; price: number }[] {
  return bosses
    .flatMap((boss) => boss.drops.map((name) => ({ name, boss, price: prices[name] })))
    .filter(({ price }) => price != null)
    .sort((a, b) => b.price - a.price)
    .slice(0, count);
}
