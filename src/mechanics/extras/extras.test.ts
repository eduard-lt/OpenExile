import assert from "node:assert/strict";
import { test } from "node:test";
import { ATLAS, BOX_LANES, CHASES, chaseStops, GILDED, isExtra, reopenCosts, SHRINE_LANES, shortGold, VENTOR } from "./boards.ts";
import { essenceName, FITS, fitsFor, SLOTS, VAAL, type Slot } from "./essences.ts";
import { extraGlyphs } from "./glyphs.ts";
import { mechanics } from "../list.ts";

const slots = Object.keys(SLOTS) as Slot[];

test("every map extra has its page, and nothing else does", () => {
  assert.deepEqual(mechanics.filter((m) => m.shelf === "extras").map((m) => m.id).sort(), Object.keys(ATLAS).sort());
  assert.ok(isExtra("shrines"));
  assert.ok(!isExtra("breach"));
  assert.ok(!isExtra(undefined));
});

test("pictures use only commands the design file can read too", () => {
  for (const [name, glyph] of Object.entries(extraGlyphs)) {
    for (const d of [glyph.fill, glyph.line]) assert.match(d, /^M[MLCZ\d. -]+$/, name);
  }
});

test("an item gets each Essence once for each grade", () => {
  for (const slot of slots) {
    const { magic, rare } = fitsFor(slot);
    assert.ok(magic.length > 0, slot);
    const names = [...magic, ...rare].map(essenceName);
    assert.equal(new Set(names).size, names.length, slot);
    // Below Perfect only the best grade is listed.
    assert.equal(new Set(magic.map((fit) => fit.essence)).size, magic.length, slot);
  }
  assert.ok(FITS.every((fit) => fit.slots.length > 0));
});

test("Essence values as in the game's data", () => {
  const on = (slot: Slot, name: string) => {
    const { magic, rare } = fitsFor(slot);
    return [...magic, ...rare].find((fit) => essenceName(fit) === name)?.effect;
  };
  assert.equal(on("body", "Greater Essence of the Body"), "+120 to 139 Life");
  // A Greater Essence of the Body does nothing on a ring, the normal one does.
  assert.equal(on("ring", "Greater Essence of the Body"), undefined);
  assert.equal(on("ring", "Essence of the Body"), "+80 to 99 Life");
  assert.equal(on("boots", "Essence of Hysteria"), "+30% Movement Speed");
  assert.equal(on("belt", "Essence of Insanity"), "Two Enchantments when you corrupt it");
  assert.equal(on("crossbow", "Greater Essence of Haste"), "+14 to 16% Attack Speed");
});

test("Vaal Orb shares add up", () => {
  assert.equal(VAAL.reduce((sum, way) => sum + way.share, 0), 100);
});

test("a box that reopens gets dearer each time", () => {
  assert.deepEqual(reopenCosts(VENTOR), [200, 2200, 24200, 266200]);
  assert.deepEqual(reopenCosts(GILDED), [200, 800, 3200, 12800]);
  assert.deepEqual(reopenCosts(VENTOR).map(shortGold), ["200", "2.2k", "24k", "266k"]);
});

test("each kind is in one lane", () => {
  for (const lanes of [BOX_LANES, SHRINE_LANES]) {
    const names = lanes.flatMap((lane) => lane.kinds.map((kind) => kind.name));
    assert.equal(new Set(names).size, names.length);
  }
});

test("the good chase ends far ahead of the mistake", () => {
  const end = (chase: keyof typeof CHASES) => chaseStops(chase).at(-1)!.loot;
  assert.ok(end("good") > 4 * end("mistake"));
  assert.ok(end("good") <= 100);
  assert.deepEqual(chaseStops("mistake").map((stop) => !!stop.missed), [false, false, true, true, false]);
});
