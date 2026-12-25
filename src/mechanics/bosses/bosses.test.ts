import assert from "node:assert/strict";
import { test } from "node:test";
import { glyphs } from "../glyphs.ts";
import { mechanic } from "../list.ts";
import { bosses, cost, dearestDrops, missing, progress, shelves, spent, tapped, wholeKey, type Owned } from "./bosses.ts";

const boss = (id: string) => bosses.find((each) => each.id === id)!;

test("every boss is complete: pictures, a real tab, and short texts", () => {
  assert.equal(new Set(bosses.map(({ id }) => id)).size, bosses.length);
  const pieces = bosses.flatMap((each) => each.pieces);
  assert.equal(new Set(pieces.map(({ name }) => name)).size, pieces.length);
  for (const shelf of shelves) assert.ok(shelf.bosses.every((each) => (each.pieces.length > 1) === (shelf.id === "pieces")), shelf.id);
  for (const each of bosses) {
    assert.ok(each.glyph in glyphs, each.id);
    if (each.mechanic) assert.ok(mechanic(each.mechanic), each.id);
    assert.ok(each.how.length >= 2 && each.how.length <= 3, each.id);
    for (const line of each.how) assert.ok(line.length <= 90, line);
    for (const piece of each.pieces) assert.ok(piece.glyph in glyphs && piece.count >= 1, piece.name);
  }
});

test("a tap adds one of a stack, and a tap on a full one empties it", () => {
  const call = boss("bodach").pieces[0];
  let owned: Owned = {};
  for (let i = 0; i < 4; i++) owned = tapped(owned, call);
  assert.deepEqual(missing(boss("bodach"), owned), [{ piece: call, count: 1 }]);
  owned = tapped(owned, call);
  assert.deepEqual(progress(owned).ready, [boss("bodach")]);
  assert.equal(tapped(owned, call)[call.name], 0);
});

test("begun keys: nearest to done first, and using a key takes only its own pieces", () => {
  const owned: Owned = { "Call of the Shadows": 1, "Faded Crisis Fragment": 1, "Ancient Crisis Fragment": 1, "Breachlord Sac": 1 };
  const { ready, begun } = progress(owned);
  assert.deepEqual(ready.map(({ id }) => id), ["xesht"]);
  assert.deepEqual(begun.map(({ id }) => id), ["ash", "bodach"]);
  assert.deepEqual(spent(owned, boss("ash")), { "Call of the Shadows": 1, "Breachlord Sac": 1 });
});

test("a key's price counts the stack, and is unknown when one piece has no price", () => {
  assert.equal(cost(wholeKey(boss("bodach")), { "Call of the Shadows": 3 }), 15);
  assert.equal(cost(missing(boss("ash"), { "Ancient Crisis Fragment": 1 }), { "Faded Crisis Fragment": 2, "Weathered Crisis Fragment": 4 }), 6);
  assert.equal(cost(wholeKey(boss("ash")), { "Faded Crisis Fragment": 2 }), null);
});

test("dearest drops name their boss and leave out what has no price", () => {
  const found = dearestDrops({ Ingenuity: 380, "Morior Invictus": 5, "The Adorned": 900 }, 2);
  assert.deepEqual(found.map(({ name, boss: from }) => [name, from.id]), [["The Adorned", "trialmaster"], ["Ingenuity", "king"]]);
});
