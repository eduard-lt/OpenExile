// The Temple picture: three small boards that show the three things worth knowing. Same
// diamond as the planner: up is one row less (up-right on screen), right one column more
// (down-right). Shared with the Penpot design (design/penpot/ritual-temple.mjs).
import type { RoomId } from "../../temple/rules.ts";

export interface SceneTile {
  row: number;
  col: number;
  kind: "entrance" | "path" | "room" | "door";
  room?: RoomId | "architect" | "atziri";
  /** I, II or III. */
  tier?: number;
  /** Which run ends here. */
  step?: number;
  /** Lost when the run ends. */
  lost?: boolean;
  /** The tile the picture is about. */
  main?: boolean;
  /** Protected by a Medallion. */
  kept?: boolean;
}

export interface Scene {
  title: string;
  text: string;
  tiles: SceneTile[];
  /** Shown in green on the tile that brings it. */
  gives?: number[];
}

const at = (row: number, col: number, kind: SceneTile["kind"], more: Partial<SceneTile> = {}): SceneTile => ({ row, col, kind, ...more });

export const SCENES: Scene[] = [
  {
    title: "Neighbours raise a room",
    text: "Workshop +1, power from a Dynamo +1",
    tiles: [
      at(1, 1, "room", { room: "smithy", tier: 3, main: true }),
      at(0, 1, "room", { room: "golem", tier: 1 }),
      at(1, 0, "path"),
      at(2, 0, "room", { room: "generator", tier: 1 }),
    ],
    gives: [1, 3],
  },
  {
    title: "The ends fall first",
    text: "Put spare rooms there, protect the best one",
    tiles: [
      at(3, 0, "entrance"),
      at(2, 0, "path"),
      at(1, 0, "room", { room: "alchemy", tier: 3, main: true, kept: true }),
      at(0, 0, "room", { room: "armoury", lost: true }),
      at(2, 1, "path"),
      at(2, 2, "room", { room: "garrison", lost: true }),
    ],
  },
  {
    title: "Atziri takes two runs",
    text: "1: kill the Architect, place Royal Access. 2: go through it",
    tiles: [
      at(3, 0, "entrance"),
      at(2, 0, "path"),
      at(2, 1, "room", { room: "architect", step: 1 }),
      at(1, 0, "room", { room: "royal", main: true }),
      at(0, 0, "door", { room: "atziri", step: 2 }),
    ],
  },
];

/** Half a tile, corner to corner, in the picture's own units. */
export const HALF = 30;

export interface Placed extends SceneTile {
  x: number;
  y: number;
  /** Corridor ends of a Path, toward each tile beside it. */
  arms: [number, number][];
}

/** Where each tile of a scene sits, centred on 0,0. */
export function layout(scene: Scene): Placed[] {
  const spots = scene.tiles.map(({ row, col }) => [(col - row) * HALF, (col + row) * HALF]);
  const middle = (axis: number) => {
    const all = spots.map((spot) => spot[axis]);
    return (Math.min(...all) + Math.max(...all)) / 2;
  };
  const [mx, my] = [middle(0), middle(1)];
  return scene.tiles.map((tile, i) => ({
    ...tile,
    x: spots[i][0] - mx,
    y: spots[i][1] - my,
    arms:
      tile.kind === "path"
        ? spots
            .filter(([x, y]) => Math.abs(x - spots[i][0]) === HALF && Math.abs(y - spots[i][1]) === HALF)
            .map(([x, y]) => [(x - spots[i][0]) / 2, (y - spots[i][1]) / 2])
        : [],
  }));
}
