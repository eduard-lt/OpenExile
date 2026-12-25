// Pictures for the bone picker and the Abyss drawing. Same rules as ../glyphs.ts: a 32 by 32
// grid, only absolute M, L, C and Z commands, drawn for OpenExile.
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

export const boneGlyphs = {
  // Items
  sword: glyphs.sword,
  shield: glyphs.shield,
  gem: glyphs.gem,
  waystone: glyphs.waystones,
  quiver: both("M10 11L22 11L20 29L12 29Z", "M13 11L11 3M16 11L16 3M19 11L21 3M9 5L11 3L13 5M14 5L16 3L18 5M19 5L21 3L23 5M11 17L21 17"),
  body: both("M11 4L16 8L21 4L28 9L25 15L23 14L23 28L9 28L9 14L7 15L4 9Z", "M16 8L16 28M10 19L22 19"),
  helmet: both("M6 25L6 14C6 7 11 4 16 4C21 4 26 7 26 14L26 25L20 28L20 18L12 18L12 28Z", "M16 4L16 13"),
  gloves: both("M10 28L10 19L6 14L8 12L12 15L12 6L15 6L15 13L16 4L19 4L19 13L21 6L24 7L22 28Z", "M10 23L22 23"),
  boots: both("M11 4L20 4L20 18L28 23L28 28L10 28Z", "M10 24L22 24M11 9L20 9"),
  focus: both(o(16, 12, 7), "M10 16L7 22L16 29L25 22L22 16M16 19L16 29"),
  amulet: both("M16 17L21 22L16 29L11 22Z", "M16 17C9 15 6 10 7 4M16 17C23 15 26 10 25 4"),
  ring: both("M16 3L21 7L16 12L11 7Z", o(16, 20, 8.5) + o(16, 20, 5.5)),
  belt: both("M11 10L21 10L21 22L11 22Z", "M11 13L3 13L3 19L11 19M21 13L29 13L29 19L21 19M15 16L21 16"),
  // Bones
  jawbone: both("M5 6C4 18 9 27 17 27L28 27L28 22L18 22C13 22 11 16 11 7C10 4 6 4 5 6Z", "M15 22L15 18M19 22L19 18M23 22L23 18M27 22L27 18"),
  rib: both("M7 28C4 16 9 5 24 4L25 8C14 9 10 17 12 27Z", "M16 28C15 20 18 14 26 13M22 28C22 23 23 20 27 19"),
  collarbone: both("M4 11C9 6 13 15 18 17C22 19 25 17 28 20L27 25C22 24 20 25 15 22C10 19 8 14 5 16Z", "M9 13L7 18M22 18L21 24"),
  cranium: glyphs.skull,
  vertebrae: both("M12 4L20 4L20 9L12 9ZM12 13L20 13L20 18L12 18ZM12 22L20 22L20 27L12 27Z", "M12 6L6 9M20 6L26 9M12 15L6 18M20 15L26 18M12 24L6 27M20 24L26 27M16 9L16 13M16 18L16 22"),
  // Omens
  sinistral: both("M4 9L15 9L15 23L4 23Z", "M18 9L28 9L28 23L18 23Z"),
  dextral: both("M17 9L28 9L28 23L17 23Z", "M4 9L14 9L14 23L4 23Z"),
  lord: glyphs.crown,
  echoes: both("M4 7L18 7L18 19L4 19Z", "M22 13L28 13L28 25L14 25L14 22M25 10L22 13L25 16"),
  light: both(o(16, 16, 5), "M16 4L16 8M16 24L16 28M4 16L8 16M24 16L28 16M7.5 7.5L10 10M24.5 7.5L22 10M7.5 24.5L10 22M24.5 24.5L22 22"),
  well: glyphs.well,
  // In the map
  normal: glyphs.monster,
  pack: glyphs.pack,
  rare: glyphs.bosses,
  exile: glyphs.exiles,
  essence: glyphs.essences,
  boss: glyphs.giant,
  trove: glyphs.strongboxes,
  depths: glyphs.door,
} satisfies Record<string, Glyph>;

export type BoneArtName = keyof typeof boneGlyphs;
export const boneArt: Record<string, BoneArtName> = {
  Jawbone: "jawbone", Rib: "rib", Collarbone: "collarbone", Cranium: "cranium", Vertebrae: "vertebrae",
};
