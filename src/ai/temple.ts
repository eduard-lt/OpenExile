// The player's Temple of Atziri board for the AI connection: what is on it, what is in hand,
// and the planner's own best next moves. Uses the same rules as the Temple tab and changes
// nothing in it.
import { rankTargets, remaining, type ConsoleState } from "../temple/architect.ts";
import { cardName, loadBoard, planHand, roomStates, rowOf, rushScore, tileName, type Board, type Card, type Options } from "../temple/board.ts";
import { importReading, isReading } from "../temple/import.ts";
import { MEDALLIONS, type Drop } from "../temple/medallions.ts";
import { GOALS, ROOM, roomModifier, SHORT, SIZE, tierTitle, TO_CHECK } from "../temple/rules.ts";
import type { Saved } from "../temple/saved.ts";
import { only, pick, type Args } from "./input.ts";

export interface TempleNow {
  board: Board;
  hand: Card[];
  medals: Drop[];
  architect: ConsoleState;
  modifiers: number;
  options: Options;
  /** When F2 last read the Temple Console, unix milliseconds; 0 when it never did. */
  read: number;
  notes: string[];
}

/** The planner as saved, with a reading the Temple tab has not taken over yet. */
export function templeNow(saved: Saved, reading: unknown): TempleNow {
  const now = { board: loadBoard(saved.board), hand: saved.hand, medals: saved.medals, architect: saved.architect, tier4: saved.tier4 };
  const fresh = isReading(reading) && reading.at > saved.read ? { ...importReading(now, reading), read: reading.at } : { ...now, read: saved.read, notes: [] };
  return {
    board: fresh.board, hand: fresh.hand, medals: fresh.medals, architect: fresh.architect, modifiers: saved.modifiers,
    options: { goal: saved.goal, tier4: fresh.tier4, arteries: saved.arteries }, read: fresh.read, notes: fresh.notes,
  };
}

const round = (n: number) => Math.round(n * 10) / 10;

export function templeView(now: TempleNow, args: Args = {}) {
  only(args, ["goal"]);
  const goal = args.goal === undefined ? GOALS.find(({ id }) => id === now.options.goal)! : pick(GOALS, args.goal, "goal", (one) => [one.id, one.name]);
  const options = { ...now.options, goal: goal.id };
  const { board, hand, medals, architect } = now;
  const tiles = board.tiles;
  if (!tiles.some((tile) => tile.kind === "room" || tile.kind === "path" || tile.kind === "architect")) {
    return { empty: true, note: "The Temple planner is empty. The player can open the Temple Console in the game and press OpenExile's check key (F2 unless changed), or copy the board by hand on the Temple tab." };
  }
  const states = roomStates(board, options);
  const mark = (i: number) => {
    const tile = tiles[i];
    if (tile.kind === "room") return `${SHORT[tile.room]}${states.get(i)?.tier ?? ""}`;
    return { empty: ".", off: "", entrance: "ENTRANCE", path: "path", architect: "ARCHITECT" }[tile.kind];
  };
  const grid = Array.from({ length: SIZE }, () => [] as string[]);
  tiles.forEach((_, i) => grid[rowOf(i)].push(mark(i)));
  const plan = hand.length ? planHand(board, hand, options) : undefined;
  const road = rushScore(board);
  return {
    read_from_the_game: now.read ? new Date(now.read).toISOString() : "never: copied by hand",
    check_these: now.notes.length ? now.notes : undefined,
    goal: { id: goal.id, name: goal.name, others: GOALS.map(({ id }) => id) },
    grid, grid_help: "Rows from the upper right edge of the diamond, columns from the left. The number is the room's tier, '.' is free, '' is outside the board.",
    rooms: [...states.values()].map((state) => {
      const tile = tiles[state.index];
      const type = ROOM.get(state.room)!;
      return {
        at: tileName(state.index), name: state.becomes ?? state.name, room: tierTitle(type, state.tier), does: type.effect,
        gives: roomModifier(state.room, state.tier, state.becomes) || undefined, generators: state.power || undefined,
        needs_power: state.unpowered || undefined, not_joined_to_the_entrance: state.cut || undefined, problem: state.broken,
        protected: (tile.kind === "room" && tile.protected) || undefined,
      };
    }),
    atziri_door: tileName(board.atziri), road_to_atziri: road.reached ? "reached" : road.toGo >= 0 ? `${road.toGo} tiles to go` : "no way yet", architect_reached: road.architect,
    hand: hand.map(cardName),
    best_moves: plan?.steps.map((step, i) => ({ step: i + 1, card: cardName(step.card), place: tileName(step.index), gain: round(step.gain), why: step.reasons })),
    cannot_be_placed: plan && plan.steps.length < hand.length ? hand.length - plan.steps.length : undefined,
    architect_rewards: architect.offers.flatMap((offer) => {
      if (!offer.room) return [];
      const best = offer.placed === undefined && remaining(architect) > 0 ? rankTargets(board, offer)[0] : undefined;
      return [{
        room: ROOM.get(offer.room)!.family, placed: offer.placed === undefined ? undefined : tileName(offer.placed),
        best_place: best && tileName(best.index), paths_still_needed: best && Number.isFinite(best.paths) ? best.paths : undefined,
      }];
    }),
    medallions: medals.map(({ medal, room }) => ({ name: medal, does: MEDALLIONS[medal], room: room && ROOM.get(room)?.family })),
    temple_modifiers: now.modifiers, atlas: { transcendent_progress: options.tier4, efficient_arteries: options.arteries },
    estimates: TO_CHECK,
  };
}
