import assert from "node:assert/strict";
import { test } from "node:test";
import { glyphs } from "./glyphs.ts";
import { dearest, listsFor, mechanicOfPage, mechanics, pageOf, shelves } from "./list.ts";

test("every mechanic is once in the list, on a shelf, with its own picture and colour", () => {
  assert.equal(mechanics.length, 18);
  assert.equal(new Set(mechanics.map((m) => m.id)).size, 18);
  assert.equal(new Set(mechanics.map((m) => m.colour)).size, 18);
  for (const m of mechanics) {
    assert.ok(shelves.some((shelf) => shelf.id === m.shelf), m.id);
    assert.ok(m.id in glyphs, m.id);
  }
});

test("pages stay short: a picture of three or four stops, two to five steps", () => {
  for (const m of mechanics) {
    // Expedition brings its own picture and steps.
    if (m.id === "expedition") continue;
    // These draw their own picture in the page.
    const ownPicture = ["conquerors", "chaos", "sekhemas", "breach", "delirium", "abyss", "masters", "azmeri", "exiles", "circles", "ritual", "temple"].includes(m.id);
    if (!ownPicture) assert.ok(m.picture && m.picture.length >= 3 && m.picture.length <= 4, m.id);
    assert.ok(m.steps && m.steps.length >= 2 && m.steps.length <= 5, m.id);
    for (const step of m.steps) assert.ok(step.length <= 90, `${m.id}: ${step}`);
    for (const stop of m.picture ?? []) assert.ok(stop.text.length <= 42, `${m.id}: ${stop.text}`);
  }
});

test("pictures use only commands the design file can read too", () => {
  for (const [name, glyph] of Object.entries(glyphs)) {
    for (const d of [glyph.fill, glyph.line]) assert.match(d, /^M[MLCZ\d. -]+$/, name);
  }
});

test("page ids", () => {
  assert.equal(mechanicOfPage(pageOf("temple")), "temple");
  assert.equal(mechanicOfPage("mechanics"), undefined);
  assert.equal(mechanicOfPage("mechanics/nothing"), undefined);
});

test("price lists: matched by id or name, currencies only, two at most", () => {
  const c = (kind: string, id: string, label = id) => ({ kind, id, label });
  const all = [c("currency", "breach"), c("unique", "breachring"), c("currency", "x", "Breach Catalysts"), c("currency", "y", "Breach more")];
  assert.deepEqual(listsFor(/breach/i, all).map((x) => x.id), ["breach", "x"]);
  assert.deepEqual(listsFor(/abyss/i, all), []);
});

test("dearest first, without unpriced items", () => {
  const items = [{ price: 1 }, { price: null }, { price: 9 }, { price: 4 }];
  assert.deepEqual(dearest(items, 2), [{ price: 9 }, { price: 4 }]);
});
