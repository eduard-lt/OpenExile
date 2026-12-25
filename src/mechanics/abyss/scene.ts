// The Abyss drawing: a pit with four fissures, on a 400 by 210 field. Shared by the page and
// its Penpot design, so only absolute M, L, C and Z commands.
import type { BoneArtName } from "./glyphs.ts";

export const pit = "M200 70C232 66 258 84 256 106C254 130 230 142 198 140C166 138 146 124 148 102C150 82 172 72 200 70Z";
export const pitInner = "M200 84C222 82 240 92 238 106C236 122 218 128 198 127C178 126 163 118 164 103C166 91 182 85 200 84Z";
export const fissures = [
  "M156 86L132 80L116 58L88 56L62 36L56 38L84 62L112 66L128 88L150 98Z",
  "M152 118L128 132L110 128L86 152L58 158L56 163L90 158L114 136L130 140L158 128Z",
  "M248 88L270 72L292 76L312 52L340 46L342 41L308 46L288 68L268 64L240 80Z",
  "M250 118L276 126L292 146L320 148L346 168L350 165L324 142L298 140L282 118L254 108Z",
];
/** What stands beside the fissures, top left of a 34 by 34 picture. */
export const beside: { glyph: BoneArtName; x: number; y: number }[] = [
  { glyph: "pack", x: 22, y: 12 },
  { glyph: "rare", x: 20, y: 146 },
  { glyph: "exile", x: 346, y: 14 },
  { glyph: "pack", x: 350, y: 156 },
];
/** Where the steps happen: the middle of each number. */
export const marks: [number, number][] = [[98, 38], [200, 106], [200, 182]];

export const order: { name: string; text: string }[] = [
  { name: "Cracks", text: "Kill what stands beside them" },
  { name: "Pit", text: "It opens, a bigger wave comes" },
  { name: "Trove", text: "Bones. The last pit can open the Depths" },
];

/** What dies beside a crack decides what climbs out. */
export const returns: { glyph: BoneArtName; dies: string; comes: string; good?: boolean }[] = [
  { glyph: "pack", dies: "Magic pack", comes: "A magic horde" },
  { glyph: "rare", dies: "Rare", comes: "An Abyssal Rare, better loot", good: true },
  { glyph: "exile", dies: "Rogue Exile", comes: "A Lichborn: Heart of the Well", good: true },
  { glyph: "essence", dies: "Essence monster", comes: "One more Essence", good: true },
  { glyph: "boss", dies: "Map boss", comes: "A huge Abyssal" },
];
