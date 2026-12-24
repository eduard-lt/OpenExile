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
  expedition: both(o(13, 19, 9.5), "M18 10.5L20.5 7.5L25 11.5L22 14.5M23 9.5C23.5 6.5 25 5.5 27 6M27 2L27 2.5M30.5 5L30 5.2M29.5 9L29.2 8.7M7.5 19C7.5 16 9.5 13.8 12.5 13.5"),
  breach: both("M12 25L11.5 20L5 14L6.5 12L11 15L8.5 5.5L11 4.5L14 12.5L15 2.5L17.5 2.5L18 12.5L21.5 5L24 6L21.5 15L26 12L27.5 14L21 21L20.5 25Z", "M11.5 21.5C7 22 3.5 23.5 3.5 25.5C3.5 28 9 29.5 16 29.5C23 29.5 28.5 28 28.5 25.5C28.5 23.5 25.5 22 21 21.5"),
  delirium: both("M16 3C21 3 24 8 24 14C24 20 21 25 16 25C11 25 8 20 8 14C8 8 11 3 16 3Z", "M17 12L14 3.4M17 12L23.3 9M17 12L21 22M17 12L8.3 17M17 12L12 7.5M4.5 9L4.5 29M27.5 9L27.5 29M2 29L7 29M25 29L30 29M4.5 14L8 14M24 14L27.5 14"),
  ritual: both("M11 10C6 10 3 8 2.5 3C0.5 9 4 15.5 10.5 15L12.5 20L13.5 29L18.5 29L19.5 20L21.5 15C28 15.5 31.5 9 29.5 3C29 8 26 10 21 10Z", "M12.5 15.5L14.5 17.5M19.5 15.5L17.5 17.5M15 25L15 26M17 25L17 26"),
  abyss: both("M7 11L25 11L21 16L23 20L18 23L16 30L13 24L14 20L9 17Z", "M7 11L1 11M25 11L31 11M16 7L16 2M10 7.5L7.5 3.5M22 7.5L24.5 3.5M3 19L7 19M25 23L29 23"),
  temple: both("M12 5L20 5L20 11L24 11L24 18L28 18L28 27L4 27L4 18L8 18L8 11L12 11Z", "M13 27L13 20L19 20L19 27"),
  conquerors: both("M6 28L6 14L10 14L10 17L14 17L14 14L18 14L18 17L22 17L22 14L26 14L26 28Z", "M13 28L13 24C13 21 19 21 19 24L19 28M16 14L16 3L23 6L16 9"),
  essences: both("M16 2L20.5 9L19.5 28L12.5 28L11.5 9ZM6 11L9.5 16L10 28L6.5 28L3.5 17ZM26 11L28.5 17L25.5 28L22 28L22.5 16Z", "M11.5 9L16 12L20.5 9M16 12L16 28"),
  azmeri: both("M5 3L12 9L20 9L27 3L28 15L22 21L18.5 28L13.5 28L10 21L4 15Z", "M9.5 15L13 17M22.5 15L19 17M14 24.5L18 24.5L16 26.5ZM8 8L8.5 11M24 8L23.5 11"),
  strongboxes: both("M5 14C5 9 8 7 11 7L21 7C24 7 27 9 27 14L27 26L5 26Z", "M5 15L13 15M19 15L27 15M13 12L19 12L19 19L13 19Z"),
  shrines: both("M12 9.5L20 9.5L21.5 22L10.5 22ZM12 9.5L2 3.5C2 10 5 15 11.4 16ZM20 9.5L30 3.5C30 10 27 15 20.6 16ZM7 22L25 22L25 29L7 29Z" + o(16, 5.5, 3), "M5.5 9L8.5 11M26.5 9L23.5 11"),
  exiles: both("M16 2C21 4 24 9 24 14L23 19C27 20 30 23 30 29L2 29C2 23 5 20 9 19L8 14C8 9 11 4 16 2Z", "M16 8C19 9 20.7 12 20 16L16 21L12 16C11.3 12 13 9 16 8ZM14 14L15 14.6M18 14L17 14.6M9 19L16 25L23 19"),
  circles: both("M2 6L15 6L15 10L2 10ZM17 6L30 6L30 10L17 10ZM3.5 10L8 10L8.5 24L3 24ZM13.5 10L18.5 10L19 21L13 21ZM24 10L28.5 10L29 24L23.5 24Z", "M5 27.5C10 30.5 22 30.5 27 27.5"),
  sekhemas: { fill: "M11 28C11 23 16 20 16 20C16 20 21 23 21 28ZM12 9L20 9C19 12 17 13 16 15C15 13 13 12 12 9Z", line: "M7 4L25 4M7 28L25 28M10 4C10 12 15 13 15 16C15 19 10 20 10 28M22 4C22 12 17 13 17 16C17 19 22 20 22 28" },
  chaos: both("M9 3L23 3L23 28L9 28Z", "M9 7L2.5 9L6.5 27L9 26.3M23 7L29.5 9L25.5 27L23 26.3M13 19.5C9.5 15.5 11.5 9 16 9C20.5 9 22.5 15.5 19 19.5L19 23L13 23ZM16 20.5L16 23" + o(14, 15.5, 0.9) + o(18, 15.5, 0.9)),
  waystones: both("M3 13L10 10.5L16 19L22 13L29 10.5L29 26L21 29L11 26L3 29ZM16 19C12 14 10.5 11.5 10.5 8C10.5 0.5 21.5 0.5 21.5 8C21.5 11.5 20 14 16 19Z", o(16, 8, 1.8) + "M11 17L11 26M21 18L21 29"),
  masters: both(o(16, 18, 11.5), o(16, 4, 2) + "M22 12L18 20L10 24L14 16ZM14 16L18 20M16 9L16 9.5M16 26.5L16 27M7 18L7.5 18M24.5 18L25 18"),
  bosses: both("M8 10L6 2.5L11.5 6L16 1.5L20.5 6L26 2.5L24 10ZM8 13L24 13C26.5 18 25.5 21.5 22 23L22 29L10 29L10 23C6.5 21.5 5.5 18 8 13Z", o(12.3, 18, 1.9) + o(19.7, 18, 1.9) + "M16 21L16 23M14 26L14 29M18 26L18 29"),
  // Shared: what happens in an encounter
  monster: both("M8 27L8 15C8 10 12 8 16 8C20 8 24 10 24 15L24 27L20 24L16 27L12 24Z", "M9 11L6 5M23 11L26 5" + o(13, 16, 1.3) + o(19, 16, 1.3)),
  pack: both(o(16, 10, 4) + "M9 25C9 17 23 17 23 25Z" + o(6, 15, 2.5) + o(26, 15, 2.5), "M2 25C2 21 4 20 6 20M30 25C30 21 28 20 26 20"),
  crown: both("M7 22L5 9L12 14L16 6L20 14L27 9L25 22Z", "M7 26L25 26"),
  coin: both(o(16, 16, 11), o(16, 16, 7) + "M16 13L16 19"),
  key: both(o(10, 16, 6), o(10, 16, 2) + "M16 16L28 16M23 16L23 21M28 16L28 21"),
  bar: { fill: "M3 12L22 12L22 20L3 20Z", line: "M3 12L29 12L29 20L3 20ZM22 12L22 20" },
  tree: both(o(16, 7, 4) + o(7, 13, 3) + o(25, 12, 3), "M16 29L16 11M16 23L8.5 15.5M16 20L23 14.5M11 29L21 29"),
  charge: both(o(14, 19, 8), "M20 13L23 10C25 8 25 6 28 6"),
  map: both("M4 8L12 5L20 8L28 5L28 24L20 27L12 24L4 27Z", "M12 5L12 24M20 8L20 27"),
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
} satisfies Record<string, Glyph>;

export type GlyphName = keyof typeof glyphs;
