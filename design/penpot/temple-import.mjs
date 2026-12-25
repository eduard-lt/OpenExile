// Draws the Temple Console reading, in the overlay and in the planner, as a .penpot file. The
// board, cards and next move are the app's own answer for the owner's screenshot:
// npm install --no-save @penpot/library svgpath
// node design/penpot/temple-import.mjs temple-import.penpot
import * as penpot from "@penpot/library";
import svgpath from "svgpath";
import { readFileSync, writeFileSync } from "node:fs";
import { newConsole } from "../../src/temple/architect.ts";
import { cardName, colOf, emptyBoard, isPath, pathArms, roomStates, rowOf, shapeOf, SIDES } from "../../src/temple/board.ts";
import { importReading, nextMove } from "../../src/temple/import.ts";
import { ROMAN, ROOM, SIZE } from "../../src/temple/rules.ts";

const C = { wood0:"#0f0c0a",wood1:"#17130f",wood2:"#201a15",wood3:"#2a231c",wood4:"#352c23",grain:"#3a3027",grainS:"#54473a",
  text:"#ede4d3",text2:"#b3a58f",text3:"#958870",label:"#eee5cf",edge:"#c9bb9b",ink:"#1c1712",ink2:"#5b4e3d",ok:"#8fbf7a",okF:"#1d2a17",brass:"#d58a4b",warn:"#e0a54a",warnF:"#33240f" };
const WING = { barracks:"#7f9bb8",forge:"#c28752",flesh:"#c47b8c",arcane:"#9c87cf",power:"#67aba1",special:"#a99f8c" };
const ICON = Object.fromEntries([...readFileSync(new URL("../../src/pages/temple/RoomIcon.vue", import.meta.url), "utf8").matchAll(/^  (\w+): "(M[^"]+)"/gm)].map((m) => [m[1], m[2]]));

const p = penpot.createBuildContext();
const fill = (c, o = 1) => [{ fillColor: c, fillOpacity: o }];
const stroke = (c, w = 1) => [{ strokeColor: c, strokeWidth: w, strokeStyle: "solid", strokeOpacity: 1, strokeAlignment: "center" }];
const rect = (name, x, y, width, height, f, { r = 0, s, sw = 1 } = {}) => p.addRect({ name, x, y, width, height, r1: r, r2: r, r3: r, r4: r, fills: f ? fill(f) : [], strokes: s ? stroke(s, sw) : [] });
const raw = (name, content, { f, o = 1, s, sw = 1.5 } = {}) => p.addPath({ name, content, fills: f ? fill(f, o) : [], strokes: s ? stroke(s, sw) : [] });
const poly = (name, pts, o, close) => raw(name, [...pts.map(([x, y], i) => ({ command: i ? "line-to" : "move-to", params: { x, y } })), ...(close ? [{ command: "close-path", params: {} }] : [])], o);
const icon = (room, x, y, size, color) => {
  const d = svgpath(ICON[room]).abs().unarc().unshort().iterate((s, _, x0, y0) => (s[0] === "H" ? [["L", s[1], y0]] : s[0] === "V" ? [["L", x0, s[1]]] : undefined)).toString();
  const t = d.match(/[MLCZ]|-?(?:\d*\.)?\d+/g), out = [], k = size / 16;
  let i = 0, c;
  const X = () => x + k * +t[i++], Y = () => y + k * +t[i++];
  while (i < t.length) {
    if (/[MLCZ]/.test(t[i])) c = t[i++];
    if (c === "Z") out.push({ command: "close-path", params: {} });
    else if (c === "C") { const c1x = X(), c1y = Y(), c2x = X(), c2y = Y(), x = X(), y = Y(); out.push({ command: "curve-to", params: { x, y, c1x, c1y, c2x, c2y } }); }
    else { const x = X(), y = Y(); out.push({ command: c === "M" ? "move-to" : "line-to", params: { x, y } }); }
  }
  raw(room, out, { s: color });
};
const text = (t, x, y, w, { size = 14, color = C.text, weight = 400, align = "left", h } = {}) => {
  const a = { fontId:"sourcesanspro", fontFamily:"sourcesanspro", fontVariantId: weight === 400 ? "regular" : "bold", fontWeight: String(weight), fontSize: String(size), fontStyle:"normal", lineHeight:"1.4", letterSpacing:"0", textDecoration:"none", textTransform:"none", textAlign: align, fills: fill(color) };
  p.addText({ name: t.slice(0, 40), x, y, width: w, height: h ?? Math.ceil(size * 1.4), growType:"fixed", content: { type:"root", children: [{ type:"paragraph-set", children: [{ type:"paragraph", ...a, children: [{ ...a, text: t }] }] }] } });
};

/** The reading of the owner's screenshot. */
const owner = JSON.parse(readFileSync(new URL("../../src/temple/sample-reading.json", import.meta.url), "utf8"));
const options = { goal: "balanced", tier4: false, arteries: false };
const read = (reading) => {
  const now = importReading({ board: emptyBoard(), hand: [], medals: [], architect: newConsole(), tier4: false }, reading);
  return { ...now, next: nextMove(now, options) };
};
const clear = read(owner);
const partly = structuredClone(owner);
partly.board.tiles[0] = { index: 13, kind: "unknown" };
partly.cards[2] = null;
const unsure = read(partly);

const ARM = { up: [1, -1], right: [1, 1], down: [-1, 1], left: [-1, -1] };
function glyph(shape, cx, cy, size, color) {
  for (const side of SIDES[shape]) poly(side, [[cx, cy], [cx + ARM[side][0] * size, cy + ARM[side][1] * size]], { s: color, sw: size / 2.4 });
}
function board(now, x, y, d) {
  const states = roomStates(now.board, options), half = (SIZE * d) / 2;
  poly("Wall", [[x + half, y - 6], [x + 2 * half + 6, y + half], [x + half, y + 2 * half + 6], [x - 6, y + half]], { f: C.wood0, s: C.grainS, sw: 5 }, true);
  now.board.tiles.forEach((tile, i) => {
    const r = rowOf(i), c = colOf(i), cx = x + ((c - r + SIZE - 1) * d) / 2 + d / 2, cy = y + ((c + r) * d) / 2 + d / 2, h = d / 2 - 2;
    const wing = tile.kind === "room" ? WING[ROOM.get(tile.room).wing] : null, road = tile.kind === "path" || tile.kind === "entrance", next = now.next?.index === i;
    const diamond = [[cx, cy - h], [cx + h, cy], [cx, cy + h], [cx - h, cy]];
    poly(tile.kind, diamond, { f: next ? C.label : wing ?? (road ? C.wood3 : C.wood1), o: wing && !next ? 0.32 : 1, s: next ? C.brass : wing ?? (road || tile.kind === "architect" ? C.text3 : C.grain), sw: next ? 3 : 1 }, true);
    if (road) for (const [side, on] of Object.entries(pathArms(now.board, i))) if (on) poly("Corridor", [[cx, cy], [cx + ARM[side][0] * d * 0.24, cy + ARM[side][1] * d * 0.24]], { s: C.brass, sw: d / 7 });
    if (tile.kind === "architect") text("Arch", cx - 20, cy - 8, 40, { size: d / 4.4, weight: 700, align: "center" });
    if (tile.kind === "room") { icon(tile.room, cx - d / 6, cy - d / 3.6, d / 3, C.text); text(ROMAN[states.get(i).tier - 1], cx - 15, cy + 1, 30, { size: d / 5, weight: 700, align: "center" }); }
    if (next && !isPath(now.next.card)) icon(now.next.card, cx - d / 6, cy - d / 6, d / 3, C.ink);
  });
}
function chips(x, y, w, now) {
  let cx = x;
  const chip = (draw, label) => {
    const cw = label ? label.length * 6.6 + 40 : 34;
    if (cx + cw > x + w) { cx = x; y += 36; }
    rect("Chip", cx, y, cw, 30, C.wood3, { r: 5, s: C.grainS });
    draw(cx + 17, y + 15);
    if (label) text(label, cx + 32, y + 6, cw - 34, { size: 12 });
    cx += cw + 6;
  };
  now.hand.forEach((card) => chip((a, b) => (isPath(card) ? glyph(shapeOf(card), a, b, 7, C.brass) : icon(card, a - 9, b - 9, 18, WING[ROOM.get(card).wing]))));
  cx = x; y += 38;
  now.medals.forEach((drop) => chip((a, b) => icon(drop.room ?? "uniques", a - 8, b - 8, 16, drop.room ? WING[ROOM.get(drop.room).wing] : C.text2), drop.room ? ROOM.get(drop.room).tiers[0] : drop.medal));
  return y + 30;
}
function notes(x, y, w, list) {
  for (const note of list) { rect("Look at this", x, y, w, 48, C.warnF, { r: 5 }); text(note, x + 12, y + 6, w - 24, { size: 13, color: C.warn, h: 38 }); y += 54; }
  return y;
}
function nextLine(x, y, w, now) {
  rect("Next move", x, y, w, 52, C.label, { r: 5, s: C.edge });
  text(`Next: ${cardName(now.next.card)}`, x + 12, y + 6, w - 24, { weight: 700, color: C.ink });
  text(now.next.reasons[0], x + 12, y + 27, w - 24, { size: 12, color: C.ink2 });
}
function overlay(name, x0, now) {
  const h = 650 + now.notes.length * 54;
  p.addBoard({ name, x: x0, y: 0, width: 440, height: h, fills: fill(C.wood1) });
  const x = x0 + 16, w = 408;
  text("OpenExile", x, 12, 200, { size: 12, color: C.text3, weight: 700 });
  text("Temple read. The planner is filled in.", x, 36, w, { weight: 700 });
  board(now, x + 42, 74, 36);
  let y = 416;
  nextLine(x, y, w, now); y = chips(x, y + 64, w, now);
  y = notes(x, y + 12, w, now.notes);
  rect("F2", x, h - 38, 32, 24, C.label, { r: 5, s: C.edge }); text("F2", x, h - 35, 32, { size: 12, weight: 700, color: C.ink, align: "center" }); text("check / close", x + 42, h - 36, 200, { size: 13, color: C.text2 });
  console.log(name, "ends", y, "has", h);
  p.closeBoard();
}
function planner(name, x0, w, now) {
  const N = w < 600, h = now ? 136 + (now.notes.length ? now.notes.length * 54 + 6 : 0) : N ? 176 : 156;
  p.addBoard({ name, x: x0, y: 0, width: w, height: h, fills: fill(C.wood1) });
  const x = x0 + 16, iw = w - 32;
  text("Temple planner", x, 16, 300, { size: 16, weight: 700 });
  rect("From the game", x, 52, iw, h - 68, C.wood2, { r: 8, s: C.grain });
  if (now) {
    text("Filled in from your game", x + 16, 64, iw - 120, { weight: 700 });
    text(now.found.join(" · "), x + 16, 88, iw - 32, { color: C.text2, h: 40 });
    rect("Undo", x + iw - 178, 58, 162, 26, C.wood3, { r: 5, s: C.grainS }); text("Put back what I had", x + iw - 178, 61, 162, { size: 13, align: "center" });
    notes(x + 16, 118, iw - 32, now.notes);
  } else {
    rect("F2", x + 16, 66, 34, 26, C.label, { r: 5, s: C.edge }); text("F2", x + 16, 70, 34, { size: 12, weight: 700, color: C.ink, align: "center" });
    text("in the Temple Console fills this in for you", x + 62, 68, iw - 78, { weight: 700, h: 40 });
    text("Your board, Room Cards and Medallions, from one picture. Move the mouse off the board first.", x + 16, N ? 112 : 100, iw - 32, { size: 13, color: C.text2, h: 40 });
  }
  p.closeBoard();
}
p.addFile({ name: "OpenExile - Temple Console reading" });
for (const [name, color] of Object.entries(C)) p.addLibraryColor({ name, path: "OpenExile", color, opacity: 1 });
p.addPage({ name: "Temple Console reading" });
overlay("Overlay all read", 0, clear);
overlay("Overlay two not recognised", 500, unsure);
planner("Planner before", 1000, 892, null);
planner("Planner filled", 1950, 892, clear);
planner("Planner filled with notes", 2900, 892, unsure);
planner("Planner narrow", 3850, 480, clear);
p.closePage();
p.closeFile();
writeFileSync(process.argv[2], Buffer.from(await penpot.exportAsBytes(p)));
