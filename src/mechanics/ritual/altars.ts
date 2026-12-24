// The Ritual picture: three altars, each bringing back the monsters of the ones before.
// Kept apart from the drawing, so the Penpot design (design/penpot/ritual-temple.mjs) and
// the app draw the same thing.

export interface Dot {
  x: number;
  y: number;
  /** The altar the monster first belonged to, from 0. */
  from: number;
}

export interface Altar {
  name: string;
  text: string;
  dots: Dot[];
  /** Tribute against the first altar. */
  tribute: number;
}

/** One guide: every time a monster is revived again it pays a quarter less. */
const REPEAT = 0.75;
// Places on a 96 by 96 field: each altar's own monsters keep their spot when they return.
const PLACES: [number, number][][] = [
  [[48, 24], [34, 34], [62, 34]],
  [[26, 52], [38, 62], [24, 66]],
  [[70, 52], [58, 62], [72, 66]],
];

export const ALTARS: Altar[] = ["Its monsters return", "Altar 1's return too", "All of them return"].map((text, i) => ({
  name: `Altar ${i + 1}`,
  text,
  dots: PLACES.slice(0, i + 1).flatMap((group, from) => group.map(([x, y]) => ({ x, y, from }))),
  tribute: PLACES.slice(0, i + 1).reduce((sum, _, from) => sum + REPEAT ** (i - from), 0),
}));
