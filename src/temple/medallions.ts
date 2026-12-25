import { roomStates, type Board, type Options } from "./board.ts";
import { ROOM, type RoomId } from "./rules.ts";

export const MEDALLIONS = {
  Quipolatl: "Raise one room by one tier. This bonus cannot stack.",
  Juatalotli: "Protect a room from its next destabilisation.",
  Uromoti: "Add the room printed on the medallion to your hand.",
  Puhuarte: "Replace ordinary cards. Keep restricted cards and enter the new draw.",
  Hayoxi: "Reroll a restricted room on the board. Record its replacement.",
  Estazunti: "Allow one extra placement from the Architect’s offers.",
  Xopec: "Raise the most crystals you can hold by six, up to 60.",
  Azcapa: "Raise the most Medallions you can hold by one, up to six.",
  Zantipi: "Add a random Waystone modifier, up to eight. Lose one every ten openings.",
};
export type Medal = keyof typeof MEDALLIONS;
export const CAPACITY = 6;

export interface Drop {
  medal: Medal;
  room?: RoomId;
}

// Older inventories stored names only. Keep each copy separate, especially Uromoti.
export function restoreDrops(saved: unknown): Drop[] {
  if (!Array.isArray(saved)) return [];
  const drops: Drop[] = [];
  for (const value of saved) {
    const medal = typeof value === "string" ? value : value?.medal;
    if (typeof medal !== "string" || !Object.hasOwn(MEDALLIONS, medal)) continue;
    const drop: Drop = { medal: medal as Medal };
    const room = ROOM.get(value.room);
    if (medal === "Uromoti" && room && !room.restricted && room.id !== "other") drop.room = room.id;
    drops.push(drop);
    if (drops.length === CAPACITY) break;
  }
  return drops;
}

export function useOnRoom(board: Board, i: number, medal: Medal, options: Options): Board | string {
  const tile = board.tiles[i];
  if (tile?.kind !== "room") return "Select a room on the board.";
  const error = roomTargetError(board, i, medal, roomStates(board, options), options);
  if (error) return error;
  const tiles = board.tiles.slice();
  tiles[i] = medal === "Quipolatl" ? { ...tile, boosted: true } : { ...tile, protected: true };
  return { ...board, tiles };
}

export function roomTargetError(board: Board, i: number, medal: Medal, states: ReturnType<typeof roomStates>, options: Options) {
  const tile = board.tiles[i];
  if (tile?.kind !== "room") return "Select a room on the board.";
  if (medal === "Quipolatl") {
    if (tile.boosted) return "This room already has a tier bonus.";
    const cap = Math.min(ROOM.get(tile.room)!.tiers.length, options.tier4 ? 4 : 3);
    if (states.get(i)!.tier >= cap) return "This room is at its tier limit.";
  } else if (medal === "Juatalotli") {
    if (tile.protected) return "This room is already protected.";
  } else return "Choose a room medallion.";
}
