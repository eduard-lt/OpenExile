// The Temple Console board and the "where do I place this card" search (roadmap part 4a).
// Plain rules, no AI: every legal tile is tried for every card, the whole board is scored
// again, and the best tiles win. The board is small (81 tiles), so this is instant.

import {
  ARTERIES_BONUS,
  CROWDING,
  GARRISON_TURNS,
  GENERATOR_RANGE,
  MAX_TIER,
  MAX_TIER_ATLAS,
  ROOM,
  SIZE,
  TIER_WORTH,
  type GoalId,
  type RoomId,
} from "./rules.ts";

/** What a tile holds. `off` is a tile that is not part of this temple's board. */
export type Tile =
  | { kind: "empty" }
  | { kind: "off" }
  | { kind: "entrance" }
  | { kind: "path" }
  | { kind: "room"; room: RoomId; tier?: number };

/** A card in hand: a room or a Path. */
export type Card = RoomId | "path";

export interface Board {
  /** SIZE * SIZE tiles, row by row. Row 0 is the top-left edge of the diamond. */
  tiles: Tile[];
}

export interface Options {
  goal: GoalId;
  /** Temple Atlas "Transcendent Progress": Tier 4 rooms. */
  tier4: boolean;
  /** Temple Atlas "Efficient Arteries": rooms with four room neighbours are worth more. */
  arteries: boolean;
}

export interface RoomState {
  index: number;
  room: RoomId;
  tier: number;
  name: string;
  /** Another barracks the Garrison turns into, if any. */
  becomes?: string;
  /** Generators that reach this tile. */
  power: number;
  /** The room needs power and has none. */
  unpowered: boolean;
  /** Rule broken here, in plain words. */
  broken?: string;
}

export const EMPTY: Tile = { kind: "empty" };

export function emptyBoard(): Board {
  const tiles: Tile[] = Array.from({ length: SIZE * SIZE }, () => ({ kind: "empty" }) as Tile);
  // Guides start the temple at the lower edge of the diamond.
  tiles[index(SIZE - 1, Math.floor(SIZE / 2))] = { kind: "entrance" };
  return { tiles };
}

export function index(row: number, col: number): number {
  return row * SIZE + col;
}
export function rowOf(i: number): number {
  return Math.floor(i / SIZE);
}
export function colOf(i: number): number {
  return i % SIZE;
}

/** The up to four tiles that share a side with tile i. */
export function neighbours(i: number): number[] {
  const r = rowOf(i);
  const c = colOf(i);
  const out: number[] = [];
  if (r > 0) out.push(i - SIZE);
  if (r < SIZE - 1) out.push(i + SIZE);
  if (c > 0) out.push(i - 1);
  if (c < SIZE - 1) out.push(i + 1);
  return out;
}

export function distance(a: number, b: number): number {
  return Math.abs(rowOf(a) - rowOf(b)) + Math.abs(colOf(a) - colOf(b));
}

function built(tile: Tile): boolean {
  return tile.kind === "entrance" || tile.kind === "path" || tile.kind === "room";
}

function roomAt(board: Board, i: number): RoomId | null {
  const tile = board.tiles[i];
  return tile?.kind === "room" ? tile.room : null;
}

/** Built tiles joined to the Entrance through other built tiles. */
export function joined(board: Board): Set<number> {
  const start = board.tiles.findIndex((tile) => tile.kind === "entrance");
  const seen = new Set<number>();
  if (start < 0) return seen;
  const queue = [start];
  seen.add(start);
  while (queue.length) {
    const i = queue.pop()!;
    for (const n of neighbours(i)) {
      if (!seen.has(n) && built(board.tiles[n])) {
        seen.add(n);
        queue.push(n);
      }
    }
  }
  return seen;
}

/** Empty tiles next to the joined part of the temple: where the game lets a card go. */
export function openTiles(board: Board): number[] {
  const reach = joined(board);
  const out: number[] = [];
  board.tiles.forEach((tile, i) => {
    if (tile.kind === "empty" && neighbours(i).some((n) => reach.has(n))) out.push(i);
  });
  return out;
}

function maxTier(options: Pick<Options, "tier4">): number {
  return options.tier4 ? MAX_TIER_ATLAS : MAX_TIER;
}

/** Each room's tier, name and power, worked out from its neighbours. */
export function roomStates(board: Board, options: Pick<Options, "tier4">): Map<number, RoomState> {
  const top = maxTier(options);
  const rooms: number[] = [];
  board.tiles.forEach((tile, i) => {
    if (tile.kind === "room") rooms.push(i);
  });
  const tier = new Map<number, number>(rooms.map((i) => [i, 1]));
  const manual = (i: number) => {
    const tile = board.tiles[i] as Extract<Tile, { kind: "room" }>;
    return Math.min(top, Math.max(1, tile.tier ?? 1));
  };
  const generators = rooms.filter((i) => roomAt(board, i) === "generator");
  const powerAt = (i: number) =>
    generators.filter((g) => g !== i && distance(g, i) <= GENERATOR_RANGE[(tier.get(g) ?? 1) - 1]).length;

  // Tiers feed each other (a Generator's tier sets its reach, a Surgeon copies a Lab), so
  // repeat until nothing changes. Tiers only go up, so this ends within a few rounds.
  for (let round = 0; round < 8; round++) {
    let changed = false;
    for (const i of rooms) {
      const type = ROOM.get(roomAt(board, i)!)!;
      const up = type.upgrade;
      let next = 1;
      if (up.kind === "manual") next = manual(i);
      else if (up.kind === "copy") {
        next = Math.max(
          1,
          ...neighbours(i)
            .filter((n) => roomAt(board, n) === up.from)
            .map((n) => tier.get(n) ?? 1),
        );
      } else if (up.kind === "count") {
        let count = neighbours(i).filter((n) => up.by.includes(roomAt(board, n) as RoomId)).length;
        if (up.power) count += powerAt(i);
        next = 1 + up.steps.filter((step) => count >= step).length;
      }
      next = Math.min(top, next, type.tiers.length);
      if (next > (tier.get(i) ?? 1)) {
        tier.set(i, next);
        changed = true;
      }
    }
    if (!changed) break;
  }

  const out = new Map<number, RoomState>();
  for (const i of rooms) {
    const id = roomAt(board, i)!;
    const type = ROOM.get(id)!;
    const t = tier.get(i) ?? 1;
    const power = powerAt(i);
    const state: RoomState = {
      index: i,
      room: id,
      tier: t,
      name: type.tiers[t - 1] ?? type.family,
      power,
      unpowered: !!type.needsPower && power === 0,
    };
    if (id === "garrison") {
      const turn = GARRISON_TURNS.find((turn) => neighbours(i).some((n) => roomAt(board, n) === turn.near));
      if (turn) state.becomes = turn.into;
    }
    state.broken = brokenRule(board, i);
    out.set(i, state);
  }
  return out;
}

/** The rule a room breaks where it stands, if any, in plain words. */
export function brokenRule(board: Board, i: number): string | undefined {
  const id = roomAt(board, i);
  if (!id) return undefined;
  const type = ROOM.get(id)!;
  if (type.limit) {
    const count = board.tiles.filter((tile) => tile.kind === "room" && tile.room === id).length;
    if (count > type.limit) return `Only ${type.limit} ${type.family} allowed in the temple.`;
  }
  // Crowding counts both ways: this room crowded, or this room crowding a neighbour.
  for (const rule of CROWDING) {
    if (rule.room === id) {
      const near = neighbours(i).filter((n) => roomAt(board, n) === rule.near).length;
      if (near > rule.max) return `A ${type.family} may have only ${rule.max} ${ROOM.get(rule.near)!.family} next to it.`;
    }
    if (rule.near === id) {
      for (const n of neighbours(i)) {
        if (roomAt(board, n) !== rule.room) continue;
        const near = neighbours(n).filter((m) => roomAt(board, m) === rule.near).length;
        if (near > rule.max) {
          return `The ${ROOM.get(rule.room)!.family} next to it may have only ${rule.max} ${type.family} beside it.`;
        }
      }
    }
  }
  return undefined;
}

/** How good the board is for the goal: each room's value times its tier's worth. */
export function score(board: Board, options: Options, states = roomStates(board, options)): number {
  let total = 0;
  for (const state of states.values()) {
    const type = ROOM.get(state.room)!;
    let worth = type.value[options.goal] * TIER_WORTH[state.tier - 1];
    if (state.unpowered) worth *= 0.5;
    if (state.becomes) worth += 0.5 * TIER_WORTH[state.tier - 1];
    if (options.arteries && neighbours(state.index).filter((n) => roomAt(board, n)).length === 4) {
      worth *= 1 + ARTERIES_BONUS;
    }
    total += worth;
  }
  return total;
}

/**
 * Room to grow: open tiles next to rooms that can still gain a tier. Worth a little, so a
 * Path that opens space or a room that leaves space for its upgraders wins a tie.
 */
export function room(board: Board, options: Options, states = roomStates(board, options)): number {
  const top = maxTier(options);
  const growing = new Set<number>();
  for (const state of states.values()) {
    if (state.tier < top && ROOM.get(state.room)!.upgrade.kind === "count") growing.add(state.index);
  }
  let open = 0;
  for (const i of openTiles(board)) {
    if (neighbours(i).some((n) => growing.has(n))) open += 1;
  }
  return open;
}

/** Weight of one tile of room to grow, against a Tier 1 room worth 1 to 3. */
export const ROOM_TO_GROW = 0.15;

function total(board: Board, options: Options): number {
  const states = roomStates(board, options);
  return score(board, options, states) + ROOM_TO_GROW * room(board, options, states);
}

export function place(board: Board, i: number, card: Card): Board {
  const tiles = board.tiles.slice();
  tiles[i] = card === "path" ? { kind: "path" } : { kind: "room", room: card };
  return { tiles };
}

export interface Spot {
  index: number;
  card: Card;
  /** Score gained, room to grow included. */
  gain: number;
  /** Why, in plain words, best reason first. */
  reasons: string[];
}

/** Tiles where the card may go: open, and no rule broken. */
export function legalSpots(board: Board, card: Card): number[] {
  return openTiles(board).filter((i) => {
    if (card === "path") return true;
    const next = place(board, i, card);
    if (brokenRule(next, i)) return false;
    return neighbours(i).every((n) => !brokenRule(next, n));
  });
}

/** The best tiles for one card, best first. */
export function bestSpots(board: Board, card: Card, options: Options, count = 3): Spot[] {
  const before = roomStates(board, options);
  const base = total(board, options);
  const spots: Spot[] = [];
  for (const i of legalSpots(board, card)) {
    const next = place(board, i, card);
    const after = roomStates(next, options);
    spots.push({
      index: i,
      card,
      gain: total(next, options) - base,
      reasons: explain(next, i, card, before, after, options),
    });
  }
  // Ties go to the tile nearer the Entrance, so the temple stays compact.
  const entrance = board.tiles.findIndex((tile) => tile.kind === "entrance");
  spots.sort((a, b) => b.gain - a.gain || distance(a.index, entrance) - distance(b.index, entrance) || a.index - b.index);
  return spots.slice(0, count);
}

export function cardName(card: Card): string {
  if (card === "path") return "Path";
  const type = ROOM.get(card)!;
  return type.tiers[0] === type.family ? type.family : `${type.tiers[0]} (${type.family})`;
}

function explain(
  next: Board,
  i: number,
  card: Card,
  before: Map<number, RoomState>,
  after: Map<number, RoomState>,
  options: Options,
): string[] {
  const reasons: string[] = [];
  const self = after.get(i);
  if (self) {
    reasons.push(self.tier > 1 ? `Starts at Tier ${self.tier} as ${self.name}.` : `Starts at Tier 1 as ${self.name}.`);
    if (self.becomes) reasons.push(`Turns the Garrison into ${self.becomes}.`);
    if (self.unpowered) reasons.push("No Generator in range yet: it needs power to grow.");
  }
  for (const [at, state] of after) {
    if (at === i) continue;
    const old = before.get(at);
    if (old && state.tier > old.tier) {
      reasons.push(`Raises ${old.name} to Tier ${state.tier} (${state.name}).`);
    } else if (old && state.becomes && !old.becomes) {
      reasons.push(`Turns ${old.name} into ${state.becomes}.`);
    }
  }
  if (card === "path") {
    const opened = openTiles(next).filter((t) => neighbours(t).includes(i)).length;
    reasons.push(opened ? `Opens ${opened} new ${opened === 1 ? "tile" : "tiles"} for later cards.` : "Joins the temple here.");
  }
  if (options.arteries) {
    const full = [i, ...neighbours(i)].filter(
      (t) => after.has(t) && neighbours(t).filter((n) => after.has(n)).length === 4,
    );
    if (full.length) reasons.push("Gives a room four room neighbours (Efficient Arteries).");
  }
  if (!reasons.length || (card !== "path" && reasons.length === 1)) {
    const free = neighbours(i).filter((n) => next.tiles[n].kind === "empty").length;
    if (free) reasons.push(`Leaves ${free} free ${free === 1 ? "side" : "sides"} for rooms that upgrade it.`);
  }
  return reasons;
}

export interface Plan {
  steps: Spot[];
  gain: number;
}

/**
 * The best order and tiles for all cards in hand, looked at together. A beam search: keep
 * the best few boards after each card, try every remaining card on every legal tile.
 */
export function planHand(board: Board, hand: Card[], options: Options, width = 24): Plan {
  type State = { board: Board; left: Card[]; steps: Omit<Spot, "reasons">[]; value: number };
  const base = total(board, options);
  let beam: State[] = [{ board, left: hand.slice(), steps: [], value: base }];
  for (let depth = 0; depth < hand.length; depth++) {
    const next: State[] = [];
    const seen = new Set<string>();
    for (const state of beam) {
      const tried = new Set<Card>();
      state.left.forEach((card, k) => {
        if (tried.has(card)) return;
        tried.add(card);
        const left = state.left.filter((_, j) => j !== k);
        for (const i of legalSpots(state.board, card)) {
          const placed = place(state.board, i, card);
          const key = placed.tiles.map(tileKey).join("") + "|" + left.join(",");
          if (seen.has(key)) continue;
          seen.add(key);
          const value = total(placed, options);
          next.push({
            board: placed,
            left,
            steps: [...state.steps, { index: i, card, gain: value - state.value }],
            value,
          });
        }
      });
    }
    if (!next.length) break; // no legal tile left for any card
    next.sort((a, b) => b.value - a.value);
    beam = next.slice(0, width);
  }
  const best = beam[0];
  // The search may find the tiles in any order. Put them in the order that pays off soonest
  // (a Dynamo before the Smithy it powers), keeping every step legal when it is placed.
  let at = board;
  const left = best.steps.slice();
  const steps: Spot[] = [];
  let value = base;
  while (left.length) {
    let pick = -1;
    let pickValue = -Infinity;
    left.forEach((step, k) => {
      if (!legalSpots(at, step.card).includes(step.index)) return;
      const v = total(place(at, step.index, step.card), options);
      if (v > pickValue + 1e-9) {
        pick = k;
        pickValue = v;
      }
    });
    if (pick < 0) pick = 0; // cannot happen: the search's own order is legal
    const [step] = left.splice(pick, 1);
    const before = roomStates(at, options);
    const placed = place(at, step.index, step.card);
    const now = total(placed, options);
    steps.push({
      index: step.index,
      card: step.card,
      gain: now - value,
      reasons: explain(placed, step.index, step.card, before, roomStates(placed, options), options),
    });
    value = now;
    at = placed;
  }
  return { steps, gain: best.value - base };
}

function tileKey(tile: Tile): string {
  switch (tile.kind) {
    case "empty":
      return ".";
    case "off":
      return "x";
    case "entrance":
      return "E";
    case "path":
      return "p";
    case "room":
      return `${tile.room}${tile.tier ?? ""};`;
  }
}

/** Tile name for people: rows counted from the top edge, columns from the left edge. */
export function tileName(i: number): string {
  return `row ${rowOf(i) + 1}, column ${colOf(i) + 1}`;
}

/** Board to and from the text kept between visits. Unknown tiles become empty. */
export function saveBoard(board: Board): string {
  return JSON.stringify(board.tiles);
}

export function loadBoard(text: string | null): Board {
  try {
    const tiles = JSON.parse(text ?? "") as Tile[];
    if (!Array.isArray(tiles) || tiles.length !== SIZE * SIZE) return emptyBoard();
    return {
      tiles: tiles.map((tile) => {
        if (tile && (tile.kind === "off" || tile.kind === "entrance" || tile.kind === "path")) return { kind: tile.kind };
        if (tile && tile.kind === "room" && ROOM.has(tile.room)) {
          return typeof tile.tier === "number" ? { kind: "room", room: tile.room, tier: tile.tier } : { kind: "room", room: tile.room };
        }
        return { kind: "empty" };
      }),
    };
  } catch {
    return emptyBoard();
  }
}
