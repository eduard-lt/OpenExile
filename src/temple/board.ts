// The Temple Console board and the "where do I place this card" search (roadmap part 4a).
// Plain rules, no AI: every legal tile is tried for every card, the whole board is scored
// again, and the best tiles win. The board is small (81 tiles), so this is instant.

import {
  ARTERIES_BONUS,
  CLASHES,
  CROWDING,
  GARRISON_TURNS,
  GENERATOR_RANGE,
  MAX_TIER,
  MAX_TIER_ATLAS,
  ROOM,
  RUSH,
  SIZE,
  TIER_WORTH,
  linked,
  type GoalId,
  type Link,
  type RoomId,
} from "./rules.ts";

/** What a tile holds. `off` is a tile that is not part of this temple's board. */
export type Tile =
  | { kind: "empty" }
  | { kind: "off" }
  | { kind: "entrance" }
  | { kind: "path"; shape?: PathShape }
  | { kind: "room"; room: RoomId; tier?: number; boosted?: boolean; protected?: boolean }
  /** Where the Architect waits this run. Moves after each kill. */
  | { kind: "architect" };

/** A card in hand: a room or a Path. */
export type Card = RoomId | PathCard | "sacrifice";


export type Side = "up" | "right" | "down" | "left";
// After the board's 45° rotation, up points NE and right points SE.
export const SIDES = {
  cross: ["up", "right", "down", "left"],
  ns: ["up", "down"], ew: ["left", "right"],
  ne: ["up", "right"], se: ["right", "down"], sw: ["down", "left"], nw: ["left", "up"],
  nes: ["up", "right", "down"], esw: ["right", "down", "left"],
  nsw: ["down", "left", "up"], new: ["left", "up", "right"],
} satisfies Record<string, Side[]>;
export type PathShape = keyof typeof SIDES;
export type PathCard = "path" | "path-line" | `path-${Exclude<PathShape, "cross">}`;
const names: Record<PathShape, string> = {
  cross: "Crossing", ns: "Straight ╱", ew: "Straight ╲",
  ne: "Bend ›", se: "Bend ∨", sw: "Bend ‹", nw: "Bend ∧",
  nes: "Fork · closed ↖", esw: "Fork · closed ↗", nsw: "Fork · closed ↘", new: "Fork · closed ↙",
};
export const PATH_CARDS = (Object.keys(SIDES) as PathShape[]).map(shape => ({
  card: (shape === "cross" ? "path" : "path-" + shape) as PathCard, shape, name: "Path, " + names[shape],
}));
// Only older saves have an unspecified straight orientation.
export function forms(card: Card): Card[] {
  return card === "path-line" ? ["path-ns", "path-ew"] : [card];
}
export function isPath(card: Card | string): card is PathCard {
  return card === "path-line" || PATH_CARDS.some(p => p.card === card);
}
export function shapeOf(card: PathCard): PathShape {
  return card === "path-line" ? "ew" : PATH_CARDS.find(p => p.card === card)!.shape;
}
/** The side of tile i that faces its neighbour j. */
function sideTo(i: number, j: number): Side {
  if (j === i - SIZE) return "up";
  if (j === i + SIZE) return "down";
  return j === i - 1 ? "left" : "right";
}

/** Whether a tile is open on a side. Only Paths have closed sides. */
export function opens(tile: Tile, side: Side): boolean {
  return tile.kind !== "path" || (SIDES[tile.shape ?? "cross"] as Side[]).includes(side);
}

export interface Board {
  /** SIZE * SIZE tiles, row by row. Row 0 is the upper-right edge of the diamond. */
  tiles: Tile[];
  /**
   * The edge tile in front of Atziri's door. Atziri's chamber sits outside the board, in
   * the wall; a joined Path or room on this tile reaches her.
   */
  atziri: number;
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
  /** The tier was set by hand (as seen in the game), not worked out from neighbours. */
  fixed: boolean;
  /** Rule broken here, in plain words. */
  broken?: string;
  /** Not joined to the Entrance: monsters and rewards cannot be reached. */
  cut: boolean;
}

export const EMPTY: Tile = { kind: "empty" };

export function emptyBoard(): Board {
  const tiles: Tile[] = Array.from({ length: SIZE * SIZE }, () => ({ kind: "empty" }) as Tile);
  // The Entrance is in the lower-left wall and Atziri's door in the upper-right wall, both
  // near the middle (as on the owner's screenshot of the Console). The player can move both.
  tiles[index(SIZE - 1, Math.floor(SIZE / 2))] = { kind: "entrance" };
  return { tiles, atziri: index(0, Math.floor(SIZE / 2)) };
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

/** A tile that the road leads to but that leads nowhere itself: the Architect. */
function target(tile: Tile): boolean {
  return tile.kind === "architect";
}

/** What a built tile counts as for joining: a room family, or "path" for Paths and the Entrance. */
function linkOf(tile: Tile): Link | null {
  if (tile.kind === "room") return tile.room;
  if (tile.kind === "path" || tile.kind === "entrance") return "path";
  return null;
}

function roomAt(board: Board, i: number): RoomId | null {
  const tile = board.tiles[i];
  return tile?.kind === "room" ? tile.room : null;
}

/**
 * Tiles joined to the Entrance: built tiles reached through pairs that connect (see
 * `linked`), plus Atziri or the Architect when a built tile touches them.
 */
export function joined(board: Board): Set<number> {
  const start = board.tiles.findIndex((tile) => tile.kind === "entrance");
  const seen = new Set<number>();
  if (start < 0) return seen;
  const queue = [start];
  seen.add(start);
  while (queue.length) {
    const i = queue.pop()!;
    const from = linkOf(board.tiles[i])!;
    for (const n of neighbours(i)) {
      if (seen.has(n)) continue;
      const tile = board.tiles[n];
      if (target(tile)) {
        if (opens(board.tiles[i], sideTo(i, n))) seen.add(n);
        continue; // reached, but the road does not go on through it
      }
      const to = linkOf(tile);
      if (to && linked(from, to) && faces(board, i, n)) {
        seen.add(n);
        queue.push(n);
      }
    }
  }
  return seen;
}

/** Two neighbours open toward each other. */
function faces(board: Board, i: number, j: number): boolean {
  return opens(board.tiles[i], sideTo(i, j)) && opens(board.tiles[j], sideTo(j, i));
}

/** Joined built tiles: the ones a new card can hang off. */
function roots(board: Board, reach = joined(board)): number[] {
  return [...reach].filter((i) => built(board.tiles[i]));
}

/**
 * Which sides of a Path (or the Entrance) have a corridor, as the game draws it: a Path's
 * own shape (+, or straight one way or the other), the Entrance toward each built
 * neighbour and the wall. Up is the row above (up-right on screen), right the next column
 * (down-right on screen).
 */
export function pathArms(board: Board, i: number): Record<Side, boolean> {
  const tile = board.tiles[i];
  if (tile.kind === "path") {
    const open: Side[] = SIDES[tile.shape ?? "cross"];
    return { up: open.includes("up"), right: open.includes("right"), down: open.includes("down"), left: open.includes("left") };
  }
  const r = rowOf(i);
  const c = colOf(i);
  const arm = (rr: number, cc: number) => {
    if (rr < 0 || cc < 0 || rr >= SIZE || cc >= SIZE) return true; // the Entrance's wall side
    const n = index(rr, cc);
    return (built(board.tiles[n]) || target(board.tiles[n])) && opens(board.tiles[n], sideTo(n, i));
  };
  return { up: arm(r - 1, c), right: arm(r, c + 1), down: arm(r + 1, c), left: arm(r, c - 1) };
}

/** Empty tiles next to the joined part of the temple: where some card may go. */
export function openTiles(board: Board): number[] {
  const from = new Set(roots(board));
  const out: number[] = [];
  board.tiles.forEach((tile, i) => {
    if (tile.kind === "empty" && neighbours(i).some((n) => from.has(n) && opens(board.tiles[n], sideTo(n, i)))) out.push(i);
  });
  return out;
}

/** Whether this card may hang off a neighbour of this kind (a Path only off a Path). */
export function canJoin(card: Card, to: Link): boolean {
  if (card === "sacrifice") return false;
  if (isPath(card)) return to === "path";
  return ROOM.get(card)!.connects.includes(to);
}

function maxTier(options: Pick<Options, "tier4">): number {
  return options.tier4 ? MAX_TIER_ATLAS : MAX_TIER;
}

// A room may receive power at the end of a route but never relays it.
function powerDistances(board: Board, generator: number) {
  const dist = new Map([[generator, 0]]);
  const queue = [generator];
  for (const i of queue) {
    for (const n of neighbours(i)) {
      if (dist.has(n) || !faces(board, i, n)) continue;
      const tile = board.tiles[n];
      if (tile.kind === "path" || tile.kind === "entrance") queue.push(n);
      else if (tile.kind !== "room" || i === generator) continue;
      dist.set(n, dist.get(i)! + 1);
    }
  }
  dist.delete(generator);
  return dist;
}

export function poweredPaths(board: Board, states: Map<number, RoomState>) {
  const paths = new Set<number>();
  for (const state of states.values()) {
    if (state.room !== "generator") continue;
    for (const [i, steps] of powerDistances(board, state.index)) {
      if (board.tiles[i].kind === "path" && steps <= GENERATOR_RANGE[state.tier - 1]) paths.add(i);
    }
  }
  return paths;
}

function barracks(board: Board, i: number) {
  if (roomAt(board, i) !== "garrison") return;
  return GARRISON_TURNS.find(turn => neighbours(i).some(n => roomAt(board, n) === turn.near));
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
  const reachOf = new Map(generators.map(g => [g, powerDistances(board, g)]));
  const powerAt = (i: number) =>
    generators.filter(g => (reachOf.get(g)!.get(i) ?? Infinity) <= GENERATOR_RANGE[tier.get(g)! - 1]).length;

  // Tiers feed each other (a Generator's tier sets its reach, a Surgeon follows its Lab), so
  // repeat until nothing changes. Tiers only go up, so this ends within a few rounds.
  for (let round = 0; round < 8; round++) {
    let changed = false;
    for (const i of rooms) {
      const type = ROOM.get(roomAt(board, i)!)!;
      const turn = barracks(board, i);
      const up = turn?.upgrade ?? type.upgrade;
      let next = 1;
      // A tier the player set by hand (manual rooms, or "Tier in the game") wins.
      const fixed = (board.tiles[i] as Extract<Tile, { kind: "room" }>).tier !== undefined;
      if (up.kind === "manual" || fixed) next = manual(i);
      else if (up.kind === "follow") {
        const best = Math.max(
          0,
          ...neighbours(i)
            .filter((n) => roomAt(board, n) === up.from)
            .map((n) => tier.get(n) ?? 1),
        );
        next = Math.max(1, best);
      } else if (up.kind === "kinds") {
        const near = neighbours(i)
          .map((n) => roomAt(board, n))
          .filter((id): id is RoomId => !!id && up.by.includes(id));
        const kinds = new Set(near).size;
        next = 1 + kinds + (kinds === up.by.length && near.length > up.by.length ? 1 : 0);
      } else if (up.kind === "count") {
        let count = neighbours(i).filter(n => up.by.includes(roomAt(board, n) as RoomId)
          && !(type.id === "commander" && barracks(board, n)?.near === "spymaster")).length;
        if (up.power) count += Math.min(up.power, powerAt(i));
        next = 1 + up.steps.filter((step) => count >= step).length;
      }
      const tile = board.tiles[i];
      if (tile.kind === "room" && tile.boosted) next++;
      next = Math.min(top, next, type.tiers.length);
      if (next > (tier.get(i) ?? 1)) {
        tier.set(i, next);
        changed = true;
      }
    }
    if (!changed) break;
  }

  const reach = joined(board);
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
      unpowered: (!!type.needsPower || barracks(board, i)?.near === "synthflesh") && power === 0,
      cut: !reach.has(i),
      fixed: (board.tiles[i] as Extract<Tile, { kind: "room" }>).tier !== undefined && type.upgrade.kind !== "manual",
    };
    if (id === "garrison") {
      const turn = barracks(board, i);
      if (turn) {
        state.becomes = turn.into;
        state.name = turn.tiers[t - 1];
      }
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
  for (const clash of CLASHES) {
    const both = (at: number) => {
      const near = neighbours(at).map((n) => roomAt(board, n));
      return near.includes(clash.a) && near.includes(clash.b);
    };
    const pair = `${ROOM.get(clash.a)!.family} and a ${ROOM.get(clash.b)!.family}`;
    if (id === clash.room && both(i)) return `A ${type.family} may not have both a ${pair} next to it.`;
    if (id === clash.a || id === clash.b) {
      const n = neighbours(i).find((n) => roomAt(board, n) === clash.room && both(n));
      if (n !== undefined) return `The ${ROOM.get(clash.room)!.family} next to it may not have both a ${pair} beside it.`;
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
    if (state.cut) worth *= 0.25;
    if (state.becomes) worth += 0.5 * TIER_WORTH[state.tier - 1];
    if (options.arteries && neighbours(state.index).filter((n) => roomAt(board, n)).length === 4) {
      worth *= 1 + ARTERIES_BONUS;
    }
    total += worth;
  }
  if (options.goal === "rush") total += rushScore(board).value;
  return total;
}

/** The tiles of a straight road three wide from the Entrance to Atziri. */
export function roadTiles(board: Board): Set<number> {
  const from = board.tiles.findIndex((tile) => tile.kind === "entrance");
  const to = board.atziri;
  const out = new Set<number>();
  if (from < 0 || to < 0) return out;
  const [r0, c0, r1, c1] = [rowOf(from), colOf(from), rowOf(to), colOf(to)];
  const len = Math.hypot(r1 - r0, c1 - c0) || 1;
  board.tiles.forEach((_, i) => {
    const [r, c] = [rowOf(i), colOf(i)];
    // Distance from the line, and how far along it (0 to 1) the tile sits.
    const off = Math.abs((r1 - r0) * (c - c0) - (c1 - c0) * (r - r0)) / len;
    const along = ((r - r0) * (r1 - r0) + (c - c0) * (c1 - c0)) / (len * len);
    if (off <= 1.01 && along >= -0.01 && along <= 1.01) out.add(i);
  });
  return out;
}

export interface Rush {
  value: number;
  /** Empty tiles still to fill before the road touches Atziri; -1 with no way through. */
  toGo: number;
  reached: boolean;
  architect: boolean;
  road: number;
  blockers: number;
}

/** How far the rush to Atziri has come on this board. */
export function rushScore(board: Board): Rush {
  const reach = joined(board);
  const road = roadTiles(board);
  const atziri = board.atziri;
  const out: Rush = { value: 0, toGo: -1, reached: false, architect: false, road: 0, blockers: 0 };
  if (atziri < 0 || atziri >= board.tiles.length) return out;
  const wall = rowOf(atziri) === 0 ? "up" : colOf(atziri) === SIZE - 1 ? "right" : rowOf(atziri) === SIZE - 1 ? "down" : "left";
  out.reached = reach.has(atziri) && built(board.tiles[atziri]) && opens(board.tiles[atziri], wall);
  out.architect = board.tiles.some((tile, i) => tile.kind === "architect" && reach.has(i));
  // Steps still to go: walk out from the joined road through empty tiles to Atziri.
  if (out.reached) out.toGo = 0;
  else {
    const dist = new Map<number, number>();
    const queue: number[] = [];
    for (const i of roots(board, reach)) {
      dist.set(i, 0);
      queue.push(i);
    }
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q];
      for (const n of neighbours(i)) {
        if (!opens(board.tiles[i], sideTo(i, n)) || board.tiles[n].kind !== "empty") continue;
        if (n === atziri) {
          out.toGo = dist.get(i)! + 1; // the door tile itself needs a card too
          q = queue.length;
          break;
        }
        if (dist.has(n)) continue;
        dist.set(n, dist.get(i)! + 1);
        queue.push(n);
      }
    }
  }
  for (const i of reach) {
    const tile = board.tiles[i];
    if (!built(tile) || tile.kind === "entrance") continue;
    if (road.has(i)) out.road += 1;
    else if (tile.kind === "room" && isEdge(i)) out.blockers += 1;
  }
  out.value =
    RUSH.road * out.road +
    RUSH.blocker * out.blockers +
    (out.reached ? RUSH.reached : 0) +
    (out.architect ? RUSH.architect : 0) -
    RUSH.step * (out.toGo < 0 ? SIZE * 2 : out.toGo);
  return out;
}

export function isEdge(i: number): boolean {
  const [r, c] = [rowOf(i), colOf(i)];
  return r === 0 || c === 0 || r === SIZE - 1 || c === SIZE - 1;
}

/**
 * Room to grow: open tiles next to rooms that can still gain a tier. Worth a little, so a
 * Path that opens space or a room that leaves space for its upgraders wins a tie.
 */
export function room(board: Board, options: Options, states = roomStates(board, options)): number {
  const top = maxTier(options);
  const growing = new Set<number>();
  for (const state of states.values()) {
    const kind = ROOM.get(state.room)!.upgrade.kind;
    if (state.tier < top && (kind === "count" || kind === "kinds")) growing.add(state.index);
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
  if (card === "sacrifice") return sacrifice(board, i);
  const tiles = board.tiles.slice();
  tiles[i] = isPath(card) ? { kind: "path", shape: shapeOf(card) } : { kind: "room", room: card };
  return { tiles, atziri: board.atziri };
}

/**
 * The Sacrifice Room card (granted by the Sacrificial Chamber): it destroys the last room
 * or Path at the end of a chain to raise the room it hangs off. Guides (fextralife,
 * 2026-12-19): "destroys the final room in a chain to upgrade a connected room"; the
 * Sacrificial Chamber "upgrades by sacrificing a dead-end room or path". The game card says
 * "Sacrifice a Room to Upgrade Sacrificial Chamber" and, on the owner's Console
 * (2026-12-19), lights every dead end of the temple in green, not only those next to the
 * Chamber. So: any room or Path joined to exactly one other tile may go, and the
 * Sacrificial Chamber, wherever it is, gains a tier.
 */
export const SACRIFICE_NAME = "Sacrifice Room";

/** The temple's dead ends (rooms or Paths joined to one tile only), when it has a Sacrificial Chamber. */
export function sacrificeSpots(board: Board): number[] {
  if (!board.tiles.some((tile) => tile.kind === "room" && tile.room === "sacrificial")) return [];
  const reach = joined(board);
  const out: number[] = [];
  board.tiles.forEach((tile, i) => {
    if (!reach.has(i) || (tile.kind !== "path" && tile.kind !== "room")) return;
    if (tile.kind === "room" && (tile.room === "sacrificial" || tile.protected)) return;
    const a = linkOf(tile)!;
    const joinedTo = neighbours(i).filter((n) => {
      const b = linkOf(board.tiles[n]);
      return b && reach.has(n) && linked(a, b) && faces(board, i, n);
    });
    if (joinedTo.length === 1) out.push(i);
  });
  return out;
}

function sacrifice(board: Board, i: number): Board {
  const tiles = board.tiles.slice();
  const altar = board.tiles.findIndex((tile) => tile.kind === "room" && tile.room === "sacrificial");
  tiles[i] = { kind: "empty" };
  if (altar >= 0 && altar !== i) {
    const now = tiles[altar] as Extract<Tile, { kind: "room" }>;
    tiles[altar] = { ...now, tier: Math.min(MAX_TIER_ATLAS, (now.tier ?? 1) + 1) };
  }
  return { tiles, atziri: board.atziri };
}

export interface Spot {
  index: number;
  card: Card;
  /** Score gained, room to grow included. */
  gain: number;
  /** Why, in plain words, best reason first. */
  reasons: string[];
}

/** Tiles where the card may go: next to a joined tile it may join, and no rule broken. */
export function legalSpots(board: Board, card: Card): number[] {
  if (card === "sacrifice") return sacrificeSpots(board);
  if (!isPath(card) && ROOM.get(card)?.restricted) return [];
  if (card === "path-line") return [...new Set(forms(card).flatMap((form) => legalSpots(board, form)))];
  const from = new Set(roots(board));
  return openTiles(board).filter((i) => {
    const self: Tile = isPath(card) ? { kind: "path", shape: shapeOf(card) } : { kind: "room", room: card };
    const ok = neighbours(i).some(
      (n) =>
        from.has(n) &&
        canJoin(card, linkOf(board.tiles[n])!) &&
        opens(board.tiles[n], sideTo(n, i)) &&
        opens(self, sideTo(i, n)),
    );
    if (!ok) return false;
    if (isPath(card)) return true;
    if (ROOM.get(card)!.limit) {
      const count = board.tiles.filter((tile) => tile.kind === "room" && tile.room === card).length;
      if (count >= ROOM.get(card)!.limit!) return false;
    }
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
  for (const form of forms(card)) {
    for (const i of legalSpots(board, form)) {
      const next = place(board, i, form);
      const after = roomStates(next, options);
      spots.push({
        index: i,
        card: form,
        gain: total(next, options) - base,
        reasons: explain(next, i, form, before, after, options),
      });
    }
  }
  // Ties go to the tile nearer the Entrance, so the temple stays compact.
  const entrance = board.tiles.findIndex((tile) => tile.kind === "entrance");
  spots.sort((a, b) => b.gain - a.gain || distance(a.index, entrance) - distance(b.index, entrance) || a.index - b.index);
  return spots.slice(0, count);
}

export function cardName(card: Card): string {
  if (card === "sacrifice") return SACRIFICE_NAME;
  if (isPath(card)) return card === "path-line" ? "Straight (either orientation)" : PATH_CARDS.find((p) => p.card === card)!.name;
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
  if (card === "sacrifice") reasons.push(`Removes ${before.get(i)?.name ?? "the Path"} at the end of the chain.`);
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
  if (isPath(card)) {
    const opened = neighbours(i).filter(t => next.tiles[t].kind === "empty" && opens(next.tiles[i], sideTo(i,t))).length;
    reasons.push(opened ? `Opens ${opened} new ${opened === 1 ? "tile" : "tiles"} for later cards.` : "Joins the temple here.");
  }
  if (options.goal === "rush") {
    const was = rushScore({ ...next, tiles: next.tiles.map((tile, t) => (t === i ? EMPTY : tile)) });
    const now = rushScore(next);
    if (now.reached && !was.reached) reasons.unshift("Reaches Atziri's chamber.");
    else if (now.toGo >= 0 && (was.toGo < 0 || now.toGo < was.toGo)) {
      reasons.unshift(`Brings the road a step closer to Atziri (${now.toGo} ${now.toGo === 1 ? "tile" : "tiles"} to go).`);
    } else if (now.road > was.road) reasons.unshift("Widens the road to Atziri.");
    if (now.architect && !was.architect) reasons.unshift("Reaches the Architect.");
    if (now.blockers > was.blockers) {
      reasons.push("Fills an edge tile, so the Architect and restricted rooms land nearer the road.");
    }
  }
  if (options.arteries) {
    const full = [i, ...neighbours(i)].filter(
      (t) => after.has(t) && neighbours(t).filter((n) => after.has(n)).length === 4,
    );
    if (full.length) reasons.push("Gives a room four room neighbours (Efficient Arteries).");
  }
  if (card === "sacrifice") return reasons.length ? reasons : ["Removes this dead end to raise the Sacrificial Chamber."];
  if (!reasons.length || (!isPath(card) && reasons.length === 1)) {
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
        for (const form of forms(card)) {
          for (const i of legalSpots(state.board, form)) {
            const placed = place(state.board, i, form);
            const key = placed.tiles.map(tileKey).join("") + "|" + left.join(",");
            if (seen.has(key)) continue;
            seen.add(key);
            const value = total(placed, options);
            next.push({
              board: placed,
              left,
              steps: [...state.steps, { index: i, card: form, gain: value - state.value }],
              value,
            });
          }
        }
      });
    }
    if (!next.length) break; // no legal tile left for any card
    next.sort((a, b) => b.value - a.value);
    beam = next.slice(0, width);
  }
  const best = beam[0];
  // Removing a dead end can change later placements and vice versa.
  // Replay these plans in search order to preserve their legal targets.
  const preserveOrder = best.steps.some(step => step.card === "sacrifice");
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
      if (preserveOrder && k > 0) return;
      if (!legalSpots(at, step.card).includes(step.index)) return;
      const v = total(place(at, step.index, step.card), options);
      if (v > pickValue + 1e-9) {
        pick = k;
        pickValue = v;
      }
    });
    if (pick < 0) break;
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
      return `p${tile.shape ?? "cross"}`;
    case "room":
      return `${tile.room}${tile.tier ?? ""};`;
    case "architect":
      return "A";
  }
}

/** Tile name for people: rows counted from the top edge, columns from the left edge. */
export function tileName(i: number): string {
  return `row ${rowOf(i) + 1}, column ${colOf(i) + 1}`;
}

/** Board to and from the text kept between visits. Unknown tiles become empty. */
export function saveBoard(board: Board): string {
  return JSON.stringify({ tiles: board.tiles, atziri: board.atziri });
}

export function loadBoard(text: string | null): Board {
  try {
    const saved = JSON.parse(text ?? "") as Tile[] | { tiles?: Tile[]; atziri?: number };
    // Round 1 saved the tiles alone; round 2 saves Atziri's door with them.
    const tiles = Array.isArray(saved) ? saved : saved?.tiles;
    if (!Array.isArray(tiles) || tiles.length !== SIZE * SIZE) return emptyBoard();
    const door = Array.isArray(saved) ? undefined : saved.atziri;
    return {
      tiles: tiles.map((tile) => {
        if (tile && tile.kind === "path") {
          return tile.shape && Object.hasOwn(SIDES, tile.shape) ? { kind: "path", shape: tile.shape } : { kind: "path" };
        }
        if (tile && (tile.kind === "off" || tile.kind === "entrance" || tile.kind === "architect")) {
          return { kind: tile.kind };
        }
        if (tile && tile.kind === "room" && ROOM.has(tile.room)) {
          return { kind: "room", room: tile.room,
            ...(Number.isInteger(tile.tier) ? { tier: tile.tier } : {}),
            ...(tile.boosted ? { boosted: true } : {}),
            ...(tile.protected ? { protected: true } : {}),
          };
        }
        return { kind: "empty" };
      }),
      atziri: typeof door === "number" && Number.isInteger(door) && door >= 0 && door < tiles.length && isEdge(door) ? door : emptyBoard().atziri,
    };
  } catch {
    return emptyBoard();
  }
}
