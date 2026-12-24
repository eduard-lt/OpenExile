// More pictures drawn for OpenExile, for what a penalty does. Same rules as ../glyphs.ts:
// a 32 by 32 grid, only absolute M, L, C and Z commands.
import { glyphs, type Glyph } from "../glyphs.ts";

function o(x: number, y: number, r: number): string {
  const k = Math.round(r * 0.5523 * 100) / 100;
  return (
    `M${x} ${y - r}C${x + k} ${y - r} ${x + r} ${y - k} ${x + r} ${y}` +
    `C${x + r} ${y + k} ${x + k} ${y + r} ${x} ${y + r}` +
    `C${x - k} ${y + r} ${x - r} ${y + k} ${x - r} ${y}` +
    `C${x - r} ${y - k} ${x - k} ${y - r} ${x} ${y - r}Z`
  );
}
const both = (shape: string, details = ""): Glyph => ({ fill: shape, line: shape + details });
const drop = "M16 4C20 11 25 15 25 20C25 25 21 28 16 28C11 28 7 25 7 20C7 15 12 11 16 4Z";
const skull = "M16 4C23 4 27 9 27 15C27 19 25 21 22 22L22 28L10 28L10 22C7 21 5 19 5 15C5 9 9 4 16 4Z";
const shrine = "M9 28L11 16L21 16L23 28Z";

export const trialGlyphs = {
  crown: glyphs.crown,
  shield: glyphs.shield,
  gem: glyphs.gem,
  sword: glyphs.sword,
  heart: glyphs.heart,
  fog: glyphs.fog,
  cards: glyphs.cards,
  coin: glyphs.coin,
  key: glyphs.key,
  boss: glyphs.bosses,
  door: glyphs.door,
  drop: both(drop, "M12 20C12 23 14 24 16 24"),
  water: both("M4 18C8 14 12 22 16 18C20 14 24 22 28 18L26 28L6 28Z", "M16 4C18 7 20 9 20 11C20 13 18 14 16 14C14 14 12 13 12 11C12 9 14 7 16 4Z"),
  spikes: both("M4 27L8 10L12 27ZM12 27L16 5L20 27ZM20 27L24 10L28 27Z", "M3 27L29 27"),
  beams: both("M16 11L22 21L10 21Z", "M16 11L16 3M22 21L29 26M10 21L3 26M22 14L28 9M10 14L4 9"),
  speed: both("M5 7L13 16L5 25L9 25L17 16L9 7Z", "M16 7L24 16L16 25M22 7L29 16L22 25"),
  reach: { fill: o(16, 16, 5), line: o(16, 16, 5) + "M3 16L8 16M24 16L29 16M16 3L16 8M16 24L16 29M5 13L8 16L5 19M27 13L24 16L27 19" },
  flask: both("M9 20L23 20L25 25C25 28 23 29 21 29L11 29C9 29 7 28 7 25Z", "M12 4L20 4M13 4L13 12L7 25M19 4L19 12L25 25"),
  turret: both("M9 13L23 13L25 28L7 28Z", o(16, 8, 4) + "M20 8L29 8M12 8L3 8M12 20L20 20"),
  bolt: both("M18 3L7 18L15 18L13 29L25 13L17 13Z"),
  vines: { fill: o(10, 10, 3) + o(22, 20, 3), line: o(10, 10, 3) + o(22, 20, 3) + "M16 29C6 24 26 18 16 12C10 8 16 4 20 3M12 12L15 13M19 20L17 21" },
  skull: both(skull, o(11.5, 15, 2.2) + o(20.5, 15, 2.2) + "M14 28L14 24M18 28L18 24"),
  arrows: both(o(16, 16, 3), "M19 13L27 5M27 11L27 5L21 5M13 13L5 7M5 13L5 7L11 7M16 19L18 28M14 25L18 28L21 24"),
  hourglass: both("M10 4C10 12 15 13 15 16C15 19 10 20 10 28L22 28C22 20 17 19 17 16C17 13 22 12 22 4Z", "M7 4L25 4M7 28L25 28"),
  ghost: both("M7 28L7 14C7 7 11 4 16 4C21 4 25 7 25 14L25 28L21 24L16 28L11 24Z", o(12.5, 14, 1.4) + o(19.5, 14, 1.4)),
  rings: both(o(16, 16, 4), o(16, 16, 8) + o(16, 16, 12)),
  rise: both("M4 28L4 22L10 22L10 28ZM13 28L13 16L19 16L19 28ZM22 28L22 9L28 9L28 28Z", "M4 14L14 5M9 5L14 5L14 10"),
  burst: both("M16 3L19 11L28 8L22 16L29 22L20 21L17 29L13 21L4 24L10 16L4 9L13 11Z"),
  broken: both("M16 4L26 8L26 16C26 22 21 26 16 29C11 26 6 22 6 16L6 8Z", "M18 4L13 12L19 17L14 28"),
  eye: both("M3 16C8 8 24 8 29 16C24 24 8 24 3 16Z", o(16, 16, 4)),
  wager: both("M6 6L20 6L20 20L6 20Z", "M20 12L27 12L27 27L12 27L12 20" + o(10, 10, 1) + o(16, 16, 1)),
  lock: both("M7 14L25 14L25 28L7 28Z", "M11 14L11 9C11 3 21 3 21 9L21 14M16 19L16 23"),
  shrine: both(shrine, "M7 28L25 28M16 4L20 9L16 13L12 9Z"),
} satisfies Record<string, Glyph>;

export type TrialArtName = keyof typeof trialGlyphs;
