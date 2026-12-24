// Two ways through the same example floor of the Trial of the Sekhemas. The floor is made up;
// the rewards and afflictions are real. Drawn by PathMap.vue and in the Penpot design.
import { AFFLICTIONS, weighAffliction } from "./afflictions.ts";
import type { Lane } from "./choice.ts";
import type { TrialArtName } from "./glyphs.ts";

export interface Room {
  at: readonly [number, number];
  column: number;
  art: TrialArtName;
  name?: string;
  affliction?: string;
}

export const MAP = { width: 690, height: 330 };
const X = [50, 170, 290, 410, 530, 640];
const Y = [65, 165, 265];
const room = (column: number, row: number, art: TrialArtName, name?: string, affliction?: string): Room => ({
  at: [X[column]!, Y[row]!], column, art, name, affliction,
});

export const ROOMS: readonly Room[] = [
  room(0, 1, "door"),
  room(1, 0, "key", "Gold key", "Purple Smoke"),
  room(1, 2, "water", "Water", "Spiked Exit"),
  room(2, 0, "key", "Silver key", "Glass Shard"),
  room(2, 2, "coin", "Merchant"),
  room(3, 0, "shrine", "Shrine", "Honed Claws"),
  room(3, 1, "key", "Gold key", "Winter Drought"),
  room(4, 0, "water", "Water", "Worn Sandals"),
  room(4, 2, "shrine", "Shrine"),
  room(5, 1, "boss", "Boss"),
];
export const LINKS: readonly (readonly [number, number])[] = [
  [0, 1], [0, 2], [1, 3], [2, 3], [2, 4], [3, 5], [4, 6], [5, 7], [6, 7], [6, 8], [7, 9], [8, 9],
];
export const GOOD_WAY = [0, 2, 4, 6, 8, 9];
export const MISTAKE_WAY = [0, 1, 3, 5, 7, 9];

/** How the tool below the map would judge this room's affliction. */
export function laneOfRoom(each: Room): Lane | undefined {
  const affliction = AFFLICTIONS.find(({ name }) => name === each.affliction);
  return affliction && weighAffliction(affliction, [], [], false).lane;
}

export const taken = (way: readonly number[], a: number, b: number) =>
  way.includes(a) && way.indexOf(b) === way.indexOf(a) + 1;

export const count = (way: readonly number[], lane: Lane) => way.filter((i) => laneOfRoom(ROOMS[i]!) === lane).length;
