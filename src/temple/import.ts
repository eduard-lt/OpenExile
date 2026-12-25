// Fills the Temple planner from one reading of the Temple Console (src-tauri/src/temple_read.rs):
// the board, the Room Cards in hand and the Medallions. The reading replaces what the player
// copied by hand; what the picture cannot show (protected rooms, options, Architect marks)
// stays. Anything not recognised is named in `notes`, never guessed.
import { chooseOffer, newConsole, type ConsoleState } from "./architect.ts";
import {
  emptyBoard,
  isPath,
  planHand,
  roomStates,
  tileName,
  type Board,
  type Card,
  type Options,
  type PathShape,
  type Spot,
  type Tile,
} from "./board.ts";
import { CAPACITY, type Drop, type Medal } from "./medallions.ts";
import { ROOM, type RoomId } from "./rules.ts";

/** Mirrors `Tile` in src-tauri/src/temple_read.rs. */
export type SeenTile = { index: number } & (
  | { kind: "path"; shape: PathShape }
  | { kind: "room"; room: RoomId; tier: number | null }
  | { kind: "architect" }
  | { kind: "unknown" }
);

/** Mirrors `Taken` in src-tauri/src/temple.rs. */
export interface TempleReading {
  /** When the picture was taken, unix milliseconds. Tells one reading from the next. */
  at: number;
  /** Null when the board was not found on the picture. */
  board: { tiles: SeenTile[]; atziri: number | null } | null;
  /** From the top; null is a card the app did not recognise. */
  cards: (Card | null)[];
  medals: ({ medal: Medal; room: RoomId | null } | null)[];
  /** The 5 in "Medallions (5/6)", when it was read. */
  medal_count: number | null;
}

export interface Planner {
  board: Board;
  hand: Card[];
  medals: Drop[];
  architect: ConsoleState;
  tier4: boolean;
}

export interface Imported extends Planner {
  /** "4 rooms", "8 Paths" and so on: what was read. */
  found: string[];
  /** What the player still has to look at, in plain words. */
  notes: string[];
}

const count = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;

/** The Entrance is always the first tile inside the wall, in the same place. */
const ENTRANCE = emptyBoard().tiles.findIndex((tile) => tile.kind === "entrance");

/**
 * Sets a room's tier by hand only where the planner's own rules give another one than the
 * game shows, so every other room still grows with the next cards.
 */
function matchTiers(board: Board, seen: Map<number, number>, tier4: boolean): Board {
  const tiles = board.tiles.slice();
  const result = { ...board, tiles };
  const wrong = () => {
    const states = roomStates(result, { tier4 });
    return [...seen].filter(([i, tier]) => states.get(i)!.tier !== tier);
  };
  const setTier = (i: number, tier: number | undefined) => {
    const { tier: _, ...room } = tiles[i] as Extract<Tile, { kind: "room" }>;
    tiles[i] = tier === undefined ? room : { ...room, tier: Math.max(1, tier - Number(!!room.boosted)) };
  };
  const fixed: number[] = [];
  for (let left = wrong(); left.length && fixed.length < seen.size; left = wrong()) {
    const next = left.find(([i]) => !fixed.includes(i));
    if (!next) break;
    setTier(...next);
    fixed.push(next[0]);
  }
  // A room is often only wrong because of its neighbour: drop the tiers that are not needed.
  for (const i of fixed) {
    setTier(i, undefined);
    if (wrong().length) setTier(i, seen.get(i));
  }
  return result;
}

function readBoard(before: Board, seen: NonNullable<TempleReading["board"]>, tier4: boolean, notes: string[]): Board {
  const board = emptyBoard();
  if (seen.atziri !== null) board.atziri = seen.atziri;
  const tiers = new Map<number, number>();
  const unknown: number[] = [];
  const noTier: number[] = [];
  for (const tile of seen.tiles) {
    const i = tile.index;
    if (i === ENTRANCE) continue;
    if (tile.kind === "path") board.tiles[i] = { kind: "path", shape: tile.shape };
    else if (tile.kind === "architect") board.tiles[i] = { kind: "architect" };
    else if (tile.kind === "unknown") {
      board.tiles[i] = { kind: "room", room: "other" };
      unknown.push(i);
    } else {
      const old = before.tiles[i];
      const same = old.kind === "room" && old.room === tile.room ? old : undefined;
      board.tiles[i] = {
        kind: "room",
        room: tile.room,
        ...(same?.boosted ? { boosted: true } : {}),
        ...(same?.protected ? { protected: true } : {}),
      };
      if (tile.tier === null) noTier.push(i);
      else tiers.set(i, tile.tier);
    }
  }
  if (unknown.length) notes.push(`Not recognised, set ${unknown.length === 1 ? "it" : "them"} on the board: ${unknown.map(tileName).join("; ")}.`);
  if (noTier.length) notes.push(`Check the tier at ${noTier.map(tileName).join("; ")}.`);
  return matchTiers(board, tiers, tier4);
}

export function importReading(before: Planner, reading: TempleReading): Imported {
  const notes: string[] = [];
  const found: string[] = [];
  let { board, hand, medals, architect } = before;
  // Only the Temple Atlas passive gives Tier 4 rooms, so seeing one means the player has it.
  const tier4 = before.tier4 || !!reading.board?.tiles.some((tile) => tile.kind === "room" && tile.tier === 4);

  if (reading.board) {
    board = readBoard(before.board, reading.board, tier4, notes);
    const of = (kind: Tile["kind"]) => board.tiles.filter((tile) => tile.kind === kind).length;
    found.push(count(of("room"), "room"), count(of("path"), "Path"));
  } else notes.push("The board was not found, so it stays as it was. Move the mouse and any window off it, then press again.");

  const cards = reading.cards.filter((card): card is Card => card !== null);
  if (reading.cards.length) {
    const restricted = cards.filter((card) => ROOM.get(card as RoomId)?.restricted) as RoomId[];
    hand = cards.filter((card) => isPath(card) || !ROOM.get(card as RoomId)?.restricted);
    if (restricted.length) {
      architect = restricted.slice(0, 6).reduce((state, room, k) => chooseOffer(state, k, room), newConsole());
      architect.selected = 0;
    }
    found.push(count(cards.length, "Room Card"));
    const missed = reading.cards.flatMap((card, k) => (card === null ? [k + 1] : []));
    if (missed.length) notes.push(`Room Card ${missed.join(", ")} from the top was not recognised. Add it under Cards.`);
  } else notes.push("No Room Cards seen, so your cards stay as they were.");

  const read = reading.medals.filter((medal) => medal !== null);
  if (reading.medals.length || reading.medal_count === 0) {
    medals = read.slice(0, CAPACITY).map(({ medal, room }) => (room ? { medal, room } : { medal }));
    found.push(count(medals.length, "Medallion"));
    const there = Math.max(reading.medals.length, reading.medal_count ?? 0);
    if (there > read.length) notes.push(`${count(there - read.length, "Medallion")} not recognised. Add ${there - read.length === 1 ? "it" : "them"} above the board.`);
  } else notes.push("No Medallions seen, so yours stay as they were.");

  return { board, hand, medals, architect, tier4, found, notes };
}

/** Whether this is a reading as the app sends it, so a stray event cannot empty the planner. */
export function isReading(value: unknown): value is TempleReading {
  const reading = value as TempleReading | null;
  return !!reading && Number.isFinite(reading.at) && Array.isArray(reading.cards) && Array.isArray(reading.medals);
}

/** The first card to play and where, for the overlay. */
export function nextMove(planner: Planner, options: Options): Spot | undefined {
  return planner.hand.length ? planHand(planner.board, planner.hand, options).steps[0] : undefined;
}
