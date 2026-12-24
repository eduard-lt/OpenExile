// Pictures drawn for OpenExile, on a 32 by 32 grid. `fill` is the soft inner shape, `line`
// the outline on top. Only absolute M, L, C and Z commands, so the same shapes can be
// drawn in the app and in the Penpot design file (design/penpot).

/** A circle as four curves. */
function o(x: number, y: number, r: number): string {
  const k = Math.round(r * 0.5523 * 100) / 100;
  return (
    `M${x} ${y - r}C${x + k} ${y - r} ${x + r} ${y - k} ${x + r} ${y}` +
    `C${x + r} ${y + k} ${x + k} ${y + r} ${x} ${y + r}` +
    `C${x - k} ${y + r} ${x - r} ${y + k} ${x - r} ${y}` +
    `C${x - r} ${y - k} ${x - k} ${y - r} ${x} ${y - r}Z`
  );
}

export interface Glyph {
  fill: string;
  line: string;
}

/** The same shape filled and outlined, plus details that are only lines. */
const both = (shape: string, details = ""): Glyph => ({ fill: shape, line: shape + details });

export const glyphs = {
  // One per mechanic
  expedition: both("M11 4L25 9L11 14Z", "M11 3L11 28M5 28L18 28" + o(23, 22, 4) + "M23 18L25 14"),
  breach: both("M16 3C22 10 22 22 16 29C10 22 10 10 16 3Z", "M22 10L27 7M23 16L29 16M22 22L27 25M10 10L5 7M9 16L3 16M10 22L5 25"),
  delirium: both("M16 3C22 3 25 8 25 13C25 19 21 23 16 23C11 23 7 19 7 13C7 8 10 3 16 3Z", "M18 3L14 10L19 14L15 23M16 23L16 28M10 28L22 28"),
  ritual: both("M16 8L23 20L9 20Z", o(16, 16, 12)),
  abyss: both("M14 3L19 10L15 14L21 20L16 29L12 21L15 17L9 11Z", "M4 7L9 11M25 7L19 10M28 23L21 20M5 25L12 21"),
  temple: both("M12 5L20 5L20 11L24 11L24 18L28 18L28 27L4 27L4 18L8 18L8 11L12 11Z", "M13 27L13 20L19 20L19 27"),
  conquerors: both("M6 28L6 14L10 14L10 17L14 17L14 14L18 14L18 17L22 17L22 14L26 14L26 28Z", "M13 28L13 24C13 21 19 21 19 24L19 28M16 14L16 3L23 6L16 9"),
  essences: both("M16 3L23 11L20 28L12 28L9 11Z", "M9 11L23 11M16 3L13 11L16 28L19 11Z"),
  azmeri: both("M16 3C22 9 26 14 26 19C26 25 21 29 16 29C11 29 6 25 6 19C6 15 9 13 10 8C13 10 14 12 14 14C16 12 17 8 16 3Z", o(13, 20, 1.2) + o(19, 20, 1.2)),
  strongboxes: both("M5 14C5 9 8 7 11 7L21 7C24 7 27 9 27 14L27 26L5 26Z", "M5 15L13 15M19 15L27 15M13 12L19 12L19 19L13 19Z"),
  shrines: both("M11 28L12 17L20 17L21 28ZM16 3L20 9L16 14L12 9Z", "M8 28L24 28M5 9L8 9M24 9L27 9M8 3L10 5M24 3L22 5"),
  exiles: both("M16 3C22 3 24 9 24 14L27 28L5 28L8 14C8 9 10 3 16 3Z", "M16 9C19 9 20 12 20 15C20 18 18 21 16 21C14 21 12 18 12 15C12 12 13 9 16 9Z"),
  circles: both(o(16, 16, 4), o(16, 16, 12) + "M16 4L16 8M16 24L16 28M4 16L8 16M24 16L28 16M7.5 7.5L10.5 10.5M24.5 7.5L21.5 10.5M7.5 24.5L10.5 21.5M24.5 24.5L21.5 21.5"),
  sekhemas: { fill: "M11 28C11 23 16 20 16 20C16 20 21 23 21 28ZM12 9L20 9C19 12 17 13 16 15C15 13 13 12 12 9Z", line: "M7 4L25 4M7 28L25 28M10 4C10 12 15 13 15 16C15 19 10 20 10 28M22 4C22 12 17 13 17 16C17 19 22 20 22 28" },
  chaos: both(o(16, 8, 4.5) + o(8, 23, 4.5) + o(24, 23, 4.5), "M14 12L10 19M18 12L22 19M12.5 23L19.5 23"),
  waystones: both("M16 3L27 9L27 23L16 29L5 23L5 9Z", "M16 15L16 29M5 9L16 15L27 9"),
  masters: both("M16 3L19 13L29 16L19 19L16 29L13 19L3 16L13 13Z", o(16, 16, 2) + "M7 7L9 9M25 7L23 9M7 25L9 23M25 25L23 23"),
  bosses: both("M9 12C9 8 12 6 16 6C20 6 23 8 23 12L23 18L20 21L20 27L12 27L12 21L9 18Z", "M9 11C5 11 4 7 5 3M23 11C27 11 28 7 27 3M16 23L16 27" + o(13, 15, 1.6) + o(19, 15, 1.6)),
  // Shared: what happens in an encounter
  monster: both("M8 27L8 15C8 10 12 8 16 8C20 8 24 10 24 15L24 27L20 24L16 27L12 24Z", "M9 11L6 5M23 11L26 5" + o(13, 16, 1.3) + o(19, 16, 1.3)),
  pack: both(o(16, 10, 4) + "M9 25C9 17 23 17 23 25Z" + o(6, 15, 2.5) + o(26, 15, 2.5), "M2 25C2 21 4 20 6 20M30 25C30 21 28 20 26 20"),
  crown: both("M7 22L5 9L12 14L16 6L20 14L27 9L25 22Z", "M7 26L25 26"),
  coin: both(o(16, 16, 11), o(16, 16, 7) + "M16 13L16 19"),
  key: both(o(10, 16, 6), o(10, 16, 2) + "M16 16L28 16M23 16L23 21M28 16L28 21"),
  shard: both("M13 3L22 9L20 20L14 29L9 21L10 10Z", "M13 3L15 14L20 20M15 14L9 21"),
  ring: both(o(16, 20, 9), o(16, 20, 5.5) + "M12 11.5L10 6L16 3L22 6L20 11.5"),
  flame: both("M17 3C19 9 25 12 25 20C25 25 21 29 16 29C11 29 7 25 7 20C7 16 10 14 11 10C13 11 14 13 14 15C17 12 18 8 17 3Z", "M16 29C13 27 13 23 16 20C19 23 19 27 16 29Z"),
  tower: both("M12 28L13 11L19 11L20 28ZM10 11L10 6L22 6L22 11Z", "M7 28L25 28M16 6L16 2M15 17L17 17M15 22L17 22"),
  bar: { fill: "M3 12L22 12L22 20L3 20Z", line: "M3 12L29 12L29 20L3 20ZM22 12L22 20" },
  tree: both(o(16, 7, 4) + o(7, 13, 3) + o(25, 12, 3), "M16 29L16 11M16 23L8.5 15.5M16 20L23 14.5M11 29L21 29"),
  charge: both(o(14, 19, 8), "M20 13L23 10C25 8 25 6 28 6"),
  map: both("M4 8L12 5L20 8L28 5L28 24L20 27L12 24L4 27Z", "M12 5L12 24M20 8L20 27"),
  irradiated: both("M16 11L20 13.5L20 18.5L16 21L12 18.5L12 13.5Z", "M16 3L16 7M16 25L16 29M4.5 9.5L8 11.5M24 20.5L27.5 22.5M4.5 22.5L8 20.5M24 11.5L27.5 9.5"),
  tablet: both("M8 4L24 4L24 28L8 28Z", "M12 10L20 10M12 15L20 15M12 20L16 20"),
  sword: both("M22 4L28 4L28 10L14 24L8 18Z", "M5 20L12 27M8 24L4 28"),
  shield: both("M16 4L26 8L26 16C26 22 21 26 16 29C11 26 6 22 6 16L6 8Z", "M16 9L16 23M11 14L21 14"),
  heart: both("M16 28C8 22 4 17 4 11C4 7 7 5 10 5C13 5 15 7 16 9C17 7 19 5 22 5C25 5 28 7 28 11C28 17 24 22 16 28Z"),
  bone: { fill: o(8, 20, 3) + o(12, 24, 3) + o(20, 8, 3) + o(24, 12, 3), line: o(8, 20, 3) + o(12, 24, 3) + o(20, 8, 3) + o(24, 12, 3) + "M10.5 18L18 10.5M14 21.5L21.5 14" },
  well: both("M4 11C4 6 28 6 28 11C28 16 4 16 4 11Z", "M4 11L7 26C7 29 25 29 25 26L28 11"),
  door: both("M8 28L8 11C8 3 24 3 24 11L24 28Z", o(19.5, 18, 1) + "M4 28L28 28"),
  fog: { fill: "M4 8C8 4 12 12 16 8C20 4 24 12 28 8L28 24C24 28 20 20 16 24C12 28 8 20 4 24Z", line: "M4 8C8 4 12 12 16 8C20 4 24 12 28 8M4 16C8 12 12 20 16 16C20 12 24 20 28 16M4 24C8 20 12 28 16 24C20 20 24 28 28 24" },
  cards: both("M12 6L20 6L20 24L12 24Z", "M9 9L4 10L7 27L12 26M23 9L28 10L25 27L20 26"),
  gem: both("M9 6L23 6L29 13L16 28L3 13Z", "M3 13L29 13M9 6L12 13L16 28L20 13L23 6"),
  // Troops, for the army picker
  human: both("M7 17C7 8 11 4 16 4C21 4 25 8 25 17L25 23L20 28L12 28L7 23Z", "M11 15L15 15L15 25M21 15L17 15L17 25M16 4L16 11"),
  skull: both("M16 4C23 4 27 9 27 15C27 19 25 21 22 22L22 28L10 28L10 22C7 21 5 19 5 15C5 9 9 4 16 4Z", o(11.5, 15, 2.4) + o(20.5, 15, 2.4) + "M14 28L14 24M18 28L18 24M16 18L16 20"),
  giant: both("M11 9C11 3 21 3 21 9L28 13L29 23L24 24L23 18L22 29L18 29L16 23L14 29L10 29L9 18L8 24L3 23L4 13Z", "M14 9L14 10M18 9L18 10M11 9C13 13 19 13 21 9"),
  feather: both("M27 4C15 4 8 12 9 23C20 24 28 16 27 4Z", "M5 28L21 11M13 20L13 13M13 20L20 19"),
  bow: { fill: "M9 4C22 8 22 24 9 28Z", line: "M9 4C22 8 22 24 9 28M9 4L9 28M4 16L28 16M24 12L28 16L24 20" },
  staff: both("M16 3L21 9L16 15L11 9Z", "M16 15L16 29M7 6L8.5 7.5M25 6L23.5 7.5M7 13L8.5 11.5M25 13L23.5 11.5"),
  stone: both("M8 28L5 16L10 6L20 4L27 13L25 28Z", "M10 6L14 14L5 16M14 14L23 16L27 13M14 14L12 28M23 16L20 28"),
  // Breach and Delirium
  ring: both(o(16, 20, 8), o(16, 20, 5) + "M16 4L20 8L16 12L12 8Z"),
  amulet: both("M16 16L21 21L16 29L11 21Z", "M5 4C5 13 10 16 16 16C22 16 27 13 27 4"),
  belt: both("M11 10L21 10L21 22L11 22Z", "M2 12L11 12M2 20L11 20M21 12L30 12M21 20L30 20M15 16L25 16"),
  hand: both("M10 29L10 21L5 15L8 13L11 16L11 6L14 6L15 14L16 4L19 4L19 14L21 6L24 7L22 16L25 13L27 15L22 23L22 29Z"),
  drop: both("M16 3C21 10 25 15 25 20C25 25 21 29 16 29C11 29 7 25 7 20C7 15 11 10 16 3Z", "M12 20C12 23 13.5 25 16 25"),
  shard: both("M18 3L25 14L15 29L8 17Z", "M18 3L16 15L15 29M8 17L16 15L25 14"),
} satisfies Record<string, Glyph>;

export type GlyphName = keyof typeof glyphs;
