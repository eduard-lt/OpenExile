// Pictures drawn for OpenExile, for the six map extras. Same rules as ../glyphs.ts: a 32 by 32
// grid, only absolute M, L, C and Z commands.
import { glyphs, type Glyph } from "../glyphs.ts";
import { trialGlyphs } from "../trials/glyphs.ts";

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

export const extraGlyphs = {
  ...trialGlyphs,
  ...glyphs,
  // Gear
  bag: both("M9 12L23 12L27 27L5 27Z", "M12 12C12 4 20 4 20 12M12 18L20 18"),
  axe: both("M14 6C20 3 27 6 28 12C23 11 19 13 16 17Z", "M17 8L6 28"),
  hammer: both("M7 5L25 5L25 14L7 14Z", "M16 14L16 29M11 5L11 14M21 5L21 14"),
  crossbow: { fill: "M4 12C10 4 22 4 28 12L16 9Z", line: "M4 12C10 4 22 4 28 12M4 12L16 17L28 12M16 5L16 29M12 24L20 24" },
  wand: both("M22 3L24 8L29 10L24 12L22 17L20 12L15 10L20 8Z", "M18 14L5 28"),
  sceptre: both(o(16, 9, 5.5), "M16 14.5L16 29M12 18L20 18M12 5L9 2M20 5L23 2"),
  focus: both(o(16, 13, 8), o(16, 13, 3.5) + "M11 20L8 28L24 28L21 20"),
  quiver: both("M9 12L21 9L24 27L13 29Z", "M11 11L8 3M15 10L13 2M19 9L19 2M10 17L22 14"),
  helmet: both("M6 26L6 15C6 8 10 4 16 4C22 4 26 8 26 15L26 26L20 26L20 18L12 18L12 26Z", "M16 4L16 18"),
  body: both("M10 4L13 7L19 7L22 4L28 9L25 15L24 28L8 28L7 15L4 9Z", "M16 7L16 28"),
  gloves: both("M9 29L9 17L6 13L8 11L11 14L11 5L14 5L14 4L17 4L17 5L20 5L20 7L23 7L23 20L21 29Z", "M14 5L14 13M17 5L17 13M20 7L20 14M9 24L22 24"),
  boots: both("M9 4L18 4L18 17L27 21L27 27L9 27Z", "M9 23L27 23M9 9L18 9"),
  belt: both("M3 11L29 11L29 21L3 21Z", "M12 8L21 8L21 24L12 24ZM16 16L25 16"),
  amulet: both("M16 17L21 22L16 29L11 22Z", "M6 4C6 12 11 16 16 17C21 16 26 12 26 4"),
  ring: { fill: "M12 4L20 4L22 8L16 13L10 8Z", line: "M12 4L20 4L22 8L16 13L10 8Z" + o(16, 20, 8.5) },
  // What can go wrong, or right
  same: both(o(9, 10, 4) + o(23, 10, 4) + o(16, 23, 4), "M13 10L19 10M11 14L14 19M21 14L18 19"),
  plus: both(o(16, 16, 11), "M16 10L16 22M10 16L22 16"),
  still: both(o(16, 16, 11), "M10 16L22 16"),
  corrupt: both("M16 3L23 11L20 28L12 28L9 11Z", "M16 8L13 14L19 18L15 24M5 6L8 9M27 6L24 9M4 20L8 19M28 20L24 19"),
  // Boxes
  coins: both(o(12, 21, 6.5) + o(21, 12, 6.5), "M12 18L12 24M21 9L21 15"),
  gold: both("M4 24L8 15L18 15L22 24ZM15 13L18 6L26 6L29 13Z", "M8 15L10 24M18 6L20 13"),
  beetle: both("M16 8C23 8 25 14 25 19C25 25 21 29 16 29C11 29 7 25 7 19C7 14 9 8 16 8Z", "M16 12L16 29M12 8C12 3 20 3 20 8M7 15L3 12M7 21L3 22M25 15L29 12M25 21L29 22"),
  gear: both(o(16, 16, 7), o(16, 16, 2.5) + "M16 4L16 9M16 23L16 28M4 16L9 16M23 16L28 16M7.5 7.5L11 11M24.5 7.5L21 11M7.5 24.5L11 21M24.5 24.5L21 21"),
  stele: both("M9 28L9 10C9 3 23 3 23 10L23 28Z", "M6 28L26 28M16 10L16 23M16 12L20 15L16 18M16 16L12 19"),
  // Shrines
  fire: both("M16 3C18 9 25 12 25 20C25 26 21 29 16 29C11 29 7 26 7 20C7 16 10 14 11 10C13 12 14 13 14 15C16 12 17 8 16 3Z", "M16 29C13 27 12 24 16 20C20 24 19 27 16 29"),
  ice: { fill: o(16, 16, 5), line: "M16 3L16 29M5 9.5L27 22.5M5 22.5L27 9.5M12 5L16 9L20 5M12 27L16 23L20 27" },
  halo: both("M16 11C21 11 24 15 24 20L24 28L8 28L8 20C8 15 11 11 16 11Z", "M8 6C8 3 24 3 24 6C24 9 8 9 8 6Z"),
  star: both("M16 3L20 12L29 13L22 19L24 28L16 23L8 28L10 19L3 13L12 12Z"),
  // Spirits
  strong: both("M5 24L5 12C5 7 11 5 13 9L19 9C21 5 27 7 27 12L27 24C22 29 10 29 5 24Z", o(11.5, 17, 1.2) + o(20.5, 17, 1.2) + "M13 22L19 22L16 25Z"),
  quick: both("M5 4L12 9L20 9L27 4L27 17L16 28L5 17Z", o(11.5, 15, 1.2) + o(20.5, 15, 1.2) + "M16 28L16 22"),
  wise: both("M6 5L12 8L20 8L26 5L26 20C26 26 21 29 16 29C11 29 6 26 6 20Z", o(11.5, 15, 3) + o(20.5, 15, 3) + "M16 18L14 21L16 23L18 21Z"),
  sacred: both("M12 14L9 4L13 3L16 12L19 3L23 4L20 14C25 17 25 28 16 28C7 28 7 17 12 14Z", o(12.8, 19, 1.1) + o(19.2, 19, 1.1) + "M16 22L16 24"),
  portal: both("M16 3C23 3 25 10 25 16C25 22 23 29 16 29C9 29 7 22 7 16C7 10 9 3 16 3Z", "M16 9C19 9 20 12 20 16C20 20 19 23 16 23C13 23 12 20 12 16"),
} satisfies Record<string, Glyph>;

export type ExtraArtName = keyof typeof extraGlyphs;
