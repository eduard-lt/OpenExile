// The practice dig site on the Expedition page: which markers each explosive digs up, in
// which order, and which passed-on rune reaches the monsters. A Remnant passes one rune to
// monsters dug up by LATER blasts. Distances are ours, not the game's: no source gives the
// real placement range or blast size.

export type Point = readonly [x: number, y: number];
export type MarkerKind = "good" | "bad" | "reward" | "flag" | "chest";

export interface Marker {
  id: string;
  kind: MarkerKind;
  at: Point;
  /** A big flag marks a rarer monster. */
  big?: boolean;
}

export const VIEW = { x: 0, y: 40, width: 640, height: 270 } as const;
export const DETONATOR: Point = [60, 180];
/** How far an explosive may be from the one before it. */
export const REACH = 110;
export const BLAST = 48;
export const CHARGES = 7;

export const MARKERS: readonly Marker[] = [
  { id: "opulent", kind: "good", at: [150, 110] },
  { id: "bad", kind: "bad", at: [330, 90] },
  { id: "reward", kind: "reward", at: [560, 100] },
  { id: "flag-1", kind: "flag", at: [170, 250] },
  { id: "flag-2", kind: "flag", at: [265, 180], big: true },
  { id: "flag-3", kind: "flag", at: [360, 230] },
  { id: "flag-4", kind: "flag", at: [440, 150], big: true },
  { id: "flag-5", kind: "flag", at: [535, 205] },
  { id: "chest", kind: "chest", at: [470, 270] },
];
export const FLAGS = MARKERS.filter((marker) => marker.kind === "flag").length;

export const GOOD_CHAIN: readonly Point[] = [
  [122, 128], [150, 222], [240, 205], [332, 205], [415, 165], [505, 190], [545, 128],
];
export const MISTAKE_CHAIN: readonly Point[] = [
  [130, 250], [228, 205], [290, 115], [398, 133], [385, 232], [462, 245], [545, 175],
];

export function distance(a: Point, b: Point): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

/** The explosive (from 0) that digs a marker up, or -1. The first one to reach it counts. */
export function blastOf(chain: readonly Point[], at: Point): number {
  return chain.findIndex((charge) => distance(charge, at) <= BLAST);
}

export interface Dug extends Marker {
  /** The blast that digs it up, from 0; -1 when no blast reaches it. */
  blast: number;
  good: boolean;
  bad: boolean;
}

export interface ChainResult {
  markers: Dug[];
  /** Red flags whose monsters carry the good rune, and the bad one. */
  good: number;
  bad: number;
}

export function run(chain: readonly Point[]): ChainResult {
  const first = (kind: MarkerKind) => blastOf(chain, MARKERS.find((marker) => marker.kind === kind)!.at);
  const goodAt = first("good");
  const badAt = first("bad");
  const markers = MARKERS.map((marker) => {
    const blast = blastOf(chain, marker.at);
    const after = (rune: number) => marker.kind === "flag" && rune >= 0 && blast > rune;
    return { ...marker, blast, good: after(goodAt), bad: after(badAt) };
  });
  return {
    markers,
    good: markers.filter((marker) => marker.good).length,
    bad: markers.filter((marker) => marker.bad).length,
  };
}

/** Where the next explosive lands for a click at `at`: on the site and within reach of the
 *  one before it, so a click too far away still places one, at the edge of the ring. */
export function reachable(chain: readonly Point[], at: Point): Point {
  const from = chain.at(-1) ?? DETONATOR;
  const away = distance(from, at);
  const part = away > REACH ? REACH / away : 1;
  const x = from[0] + (at[0] - from[0]) * part;
  const y = from[1] + (at[1] - from[1]) * part;
  return [
    Math.min(VIEW.x + VIEW.width - 12, Math.max(VIEW.x + 12, x)),
    Math.min(VIEW.y + VIEW.height - 12, Math.max(VIEW.y + 12, y)),
  ];
}

export function place(chain: readonly Point[], at: Point): Point[] {
  return chain.length >= CHARGES ? [...chain] : [...chain, reachable(chain, at)];
}
