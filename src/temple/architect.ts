import { distance, joined, legalSpots, neighbours, place, type Board } from "./board.ts";
import { ROOM, type RoomId } from "./rules.ts";

export interface Offer {
  room: RoomId | null;
  targets: number[];
  placed?: number;
}
export interface ConsoleState {
  offers: Offer[];
  extra: number;
  selected: number;
}

export function newConsole(): ConsoleState {
  return { offers: Array.from({ length: 6 }, () => ({ room: null, targets: [] })), extra: 0, selected: 0 };
}

export function remaining(state: ConsoleState) {
  return 1 + state.extra - state.offers.filter(o => o.placed !== undefined).length;
}

export function hasRoyal(board: Board) {
  return board.tiles.some(t => t.kind === "room" && t.room === "royal");
}

/**
 * Records what an offer holds. With "Secrets of the Ancients", every Terraforming Research
 * room on offer allows one more placement, of any room (patch 1.0.1), so it counts as soon
 * as it is entered.
 */
export function chooseOffer(state: ConsoleState, k: number, room: RoomId | null): ConsoleState {
  const old = state.offers[k];
  if (!old || old.placed !== undefined || old.room === room) return { ...state, selected: k };
  const change = Number(room === "terraforming") - Number(old.room === "terraforming");
  const used = state.offers.filter(o => o.placed !== undefined).length;
  const extra = Math.min(5, Math.max(0, used - 1, state.extra + change));
  return { offers: state.offers.map((o, i) => (i === k ? { room, targets: [] } : o)), extra, selected: k };
}

// The game rolls the allowed squares. Only rank those the player copied.
// Estimate how many path cards would reach the reward using ideal exits.
// Never traverse the reward, other rooms or hidden squares.
export function rankTargets(board: Board, offer: Offer) {
  const room = offer.room;
  if (!room || !ROOM.get(room)?.restricted || offer.placed !== undefined || (room === "royal" && hasRoyal(board))) return [];
  return [...new Set(offer.targets)].filter(i => board.tiles[i]?.kind === "empty").map(index => {
    const next = place(board, index, room);
    const queue = legalSpots(next, "path");
    const steps = new Map(queue.map(i => [i, 1]));
    const prev = new Map<number, number>();
    const route: number[] = [];
    let paths = joined(next).has(index) ? 0 : Infinity;
    for (const i of queue) {
      if (steps.get(i)! >= paths) break;
      for (const n of neighbours(i)) {
        if (n === index) {
          paths = steps.get(i)!;
          for (let cursor: number | undefined = i; cursor !== undefined; cursor = prev.get(cursor)) route.unshift(cursor);
          break;
        }
        if (next.tiles[n].kind !== "empty" || steps.has(n)) continue;
        prev.set(n, i);
        steps.set(n, steps.get(i)! + 1);
        queue.push(n);
      }
    }
    const door = distance(index, board.atziri);
    return { index, paths, door, route, cost: paths + (room === "royal" ? door : 0) };
  }).sort((a,b) => a.cost - b.cost || a.door - b.door || a.index - b.index);
}

export function placeReward(board: Board, state: ConsoleState, index: number) {
  const offer = state.offers[state.selected];
  if (!offer?.room || remaining(state) <= 0 || !rankTargets(board, offer).some(t => t.index === index)) return;
  const offers = state.offers.map((o,k) => k === state.selected ? { ...o, placed: index } : { ...o, targets: [] });
  const selected = offers.findIndex(o => o.placed === undefined);
  return { board: place(board, index, offer.room), state: { ...state, offers, selected: selected < 0 ? 0 : selected } };
}
