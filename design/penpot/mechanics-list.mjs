// Draws the Mechanics list in the left rail (open, closed, with pins, narrow window) and the
// 18 mechanic pictures at the sizes the app uses. An optional second argument is an older
// glyphs.ts, to draw its pictures next to the new ones.
import * as penpot from "@penpot/library";
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { glyphs } from "../../src/mechanics/glyphs.ts";
import { mechanics } from "../../src/mechanics/list.ts";

const [out, olderFile] = process.argv.slice(2);
const older = olderFile ? (await import(pathToFileURL(olderFile).href)).glyphs : undefined;

const C = {
  wood0: "#0f0c0a", wood1: "#17130f", wood2: "#201a15", wood3: "#2a231c", grain: "#3a3027", grainS: "#54473a",
  text: "#ede4d3", text2: "#b3a58f", text3: "#958870", label: "#eee5cf", edge: "#c9bb9b", ink: "#1c1712",
};
const p = penpot.createBuildContext();
const fill = (c, o = 1) => [{ fillColor: c, fillOpacity: o }];
const stroke = (c, w) => [{ strokeColor: c, strokeWidth: w, strokeStyle: "solid", strokeOpacity: 1, strokeAlignment: "center" }];
const rect = (name, x, y, width, height, f, { r = 0, s, sw = 1, o = 1 } = {}) =>
  p.addRect({ name, x, y, width, height, r1: r, r2: r, r3: r, r4: r, fills: f ? fill(f, o) : [], strokes: s ? stroke(s, sw) : [] });
const path = (name, d, { f, fo = 1, s, sw = 1.5 } = {}) =>
  p.addPath({ name, content: d, fills: f ? fill(f, fo) : [], strokes: s ? stroke(s, sw) : [] });
const place = (d, x, y, k) =>
  d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, a, b) => `${(x + a * k).toFixed(2)},${(y + b * k).toFixed(2)}`).replace(/ (?=[-\d])/g, " ");
function picture(glyph, name, x, y, size, color, sw = 1.6) {
  p.addGroup({ name: `Picture: ${name}` });
  path("Fill", place(glyph.fill, x, y, size / 32), { f: color, fo: 0.28 });
  path("Line", place(glyph.line, x, y, size / 32), { s: color, sw });
  p.closeGroup();
}
function text(t, x, y, w, { size = 14, color = C.text, weight = 400, align = "left", lines = 1 } = {}) {
  const a = {
    fontId: "sourcesanspro", fontFamily: "sourcesanspro", fontVariantId: weight === 400 ? "regular" : "bold",
    fontWeight: String(weight), fontSize: String(size), fontStyle: "normal", lineHeight: "1.35", letterSpacing: "0",
    textDecoration: "none", textTransform: "none", textAlign: align, fills: fill(color),
  };
  p.addText({
    name: t.slice(0, 40), x, y, width: w, height: Math.ceil(size * 1.35 * lines), growType: "fixed",
    content: { type: "root", children: [{ type: "paragraph-set", children: [{ type: "paragraph", ...a, children: [{ ...a, text: t }] }] }] },
  });
}
const chevron = (x, y, open, c) =>
  path("Arrow", open ? `M${x},${y + 2}L${x + 4},${y + 6}L${x + 8},${y + 2}` : `M${x + 2},${y}L${x + 6},${y + 4}L${x + 2},${y + 8}`, { s: c });
/** The pushpin of Icon.vue; filled once pinned. */
function pin(x, y, on, c) {
  const at = (px, py) => `${x + px},${y + py}`;
  path(
    "Pin",
    `M${at(5.75, 1.75)}L${at(10.25, 1.75)}M${at(6.5, 1.75)}L${at(6.5, 6.75)}L${at(4.25, 9.25)}L${at(11.75, 9.25)}L${at(9.5, 6.75)}L${at(9.5, 1.75)}M${at(8, 9.25)}L${at(8, 14.25)}`,
    { f: on ? c : undefined, s: c },
  );
}

const groups = [
  ["Trade", ["Price check", "Economy", "Exchange routes", "My listings"]],
  ["Builds", ["Build lab", "Skill tree", "Build tracker", "Crafting"]],
];

/** The rail's list; returns where it ends. `page` is the open page, `over` the row under the mouse. */
function list(x, y, w, { open, pinned = [], page = "mechanics", over }) {
  text("Start", x + 36, y + 6, 120, { color: C.text2 });
  rect("Start icon", x + 10, y + 11, 11, 11, null, { r: 1, s: C.text2, sw: 1.5 });
  y += 32;
  const here = page === "mechanics";
  if (here) rect("Open page", x, y, w, 32, C.label, { r: 5, s: C.edge });
  const c = here ? C.ink : C.text;
  for (const i of [0, 1]) for (const j of [0, 1]) rect("Mechanics icon", x + 9 + i * 8, y + 9 + j * 8, 6, 6, null, { r: 1, s: c, sw: 1.5 });
  text("Mechanics", x + 36, y + 6, 120, { color: c, weight: here ? 700 : 400 });
  chevron(x + w - 20, y + 12, open, here ? C.ink : C.text2);
  y += 34;
  let shelf = "";
  for (const m of mechanics) {
    const on = pinned.includes(m.id);
    const current = page === m.id;
    if (!open && !on && !current) continue;
    if (open && shelf && shelf !== m.shelf) {
      path("Shelf", `M${x + 14},${y + 4}L${x + w - 8},${y + 4}`, { s: C.grain, sw: 1 });
      y += 9;
    }
    shelf = m.shelf;
    if (current) rect("Open page", x + 8, y, w - 8, 30, C.label, { r: 5, s: C.edge });
    else if (over === m.id) rect("Under the mouse", x + 8, y, w - 8, 30, C.wood2, { r: 5 });
    picture(glyphs[m.id], m.name, x + 14, y + 5, 20, current ? C.ink : m.colour, 1.4);
    text(m.name, x + 42, y + 6, w - 66, { size: 13, color: current ? C.ink : over === m.id ? C.text : C.text2, weight: current ? 700 : 400 });
    if (on || over === m.id || current) pin(x + w - 24, y + 7, on, current ? C.ink : over === m.id ? C.text : C.text3);
    y += 30;
  }
  y += 12;
  for (const [title, pages] of groups) {
    text(title, x + 8, y, 120, { size: 12, weight: 700, color: C.text3 });
    y += 24;
    for (const name of pages) {
      rect("Icon", x + 10, y + 11, 11, 11, null, { r: 1, s: C.text2, sw: 1.5 });
      text(name, x + 36, y + 6, 140, { color: C.text2 });
      y += 32;
    }
    y += 12;
  }
  return y;
}
const H = 1080;
function rail(name, note, X, state) {
  p.addBoard({ name, x: X, y: 0, width: 224, height: H, fills: fill(C.wood0) });
  text(note, X + 20, 12, 192, { size: 12, color: C.text3, lines: 2 });
  console.log(name, "needs", list(X + 12, 56, 200, state), "has", H);
  p.closeBoard();
}

p.addFile({ name: "OpenExile - Mechanics list, pins and pictures" });
p.addPage({ name: "List and pictures" });
const pinned = ["expedition", "abyss", "sekhemas"];
rail("List closed", "Closed, nothing pinned", 0, { open: false });
rail("List closed with pins", "Closed: the pinned ones stay", 264, { open: false, pinned });
rail("List open", "Open: every mechanic, by shelf", 528, { open: true, pinned, over: "ritual" });
rail("Mechanic open, list closed", "Closed, on the Ritual page: the open page shows too", 792, { open: false, pinned, page: "ritual" });

p.addBoard({ name: "Narrow window", x: 1056, y: 0, width: 480, height: H, fills: fill(C.wood1) });
rect("Top bar", 1056, 0, 480, 40, C.wood0);
text("OpenExile", 1072, 10, 120, { weight: 700 });
rect("Page menu", 1346, 7, 118, 26, C.wood3, { r: 5, s: C.grainS });
text("Mechanics", 1358, 11, 80, { size: 13 });
rect("Menu", 1244, 48, 280, 1016, C.wood0, { r: 8, s: C.grainS });
list(1256, 60, 256, { open: true, pinned: ["expedition", "abyss"] });
p.closeBoard();

const row = 128;
const cols = 6;
const W = 1180;
p.addBoard({ name: "Pictures", x: 0, y: H + 60, width: W, height: 66 + 3 * row + 12, fills: fill(C.wood1) });
text(older ? "Mechanic pictures: before (grey) and now, large and at the size of the list" : "Mechanic pictures, large and at the size of the list", 24, H + 80, 900, { size: 18, weight: 700 });
mechanics.forEach((m, i) => {
  const w = (W - 48 - (cols - 1) * 12) / cols;
  const x = 24 + (i % cols) * (w + 12);
  const y = H + 126 + Math.floor(i / cols) * row;
  rect("Tile", x, y, w, row - 12, C.wood2, { r: 8, s: C.grain });
  if (older) picture(older[m.id], `${m.name} before`, x + 10, y + 28, 36, C.text3, 1.4);
  picture(glyphs[m.id], m.name, x + (older ? 62 : 36), y + 14, 64, m.colour, 1.8);
  picture(glyphs[m.id], `${m.name} small`, x + w - 36, y + 36, 20, m.colour, 1.4);
  text(m.name, x + 6, y + 88, w - 12, { size: 13, weight: 700, align: "center" });
});
p.closeBoard();
p.closePage();
p.closeFile();
writeFileSync(out, Buffer.from(await penpot.exportAsBytes(p)));
