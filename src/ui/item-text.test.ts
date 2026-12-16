import assert from "node:assert/strict";
import { test } from "node:test";
import { parseItem } from "./item-text.ts";

const ring = `Item Class: Rings
Rarity: Rare
Gale Coil
Sapphire Ring
--------
Requires: Level 44
--------
Item Level: 79
--------
+19% to Cold Resistance (implicit)
--------
+72 to maximum Life
12% increased Rarity of Items found
--------
Corrupted`;

test("reads the name lines, class and rarity", () => {
  const item = parseItem(ring);
  assert.equal(item.itemClass, "Rings");
  assert.equal(item.rarity, "rare");
  assert.deepEqual(item.names, ["Gale Coil", "Sapphire Ring"]);
});

test("splits blocks at the separator lines", () => {
  const item = parseItem(ring);
  assert.equal(item.sections.length, 5);
  assert.deepEqual(item.sections[0][0], { text: "Requires: Level 44", key: "Requires", value: "Level 44" });
});

test("marks tagged, plain and state lines", () => {
  const item = parseItem(ring);
  assert.deepEqual(item.sections[2][0], { text: "+19% to Cold Resistance", tag: "implicit" });
  assert.deepEqual(item.sections[3][0], { text: "+72 to maximum Life" });
  assert.deepEqual(item.sections[4][0], { text: "Corrupted", state: true });
});

test("copes with Windows line ends and unknown rarity", () => {
  const item = parseItem("Item Class: Stackable Currency\r\nRarity: Something new\r\nOrb\r\n--------\r\nStack Size: 3/20");
  assert.equal(item.rarity, "other");
  assert.equal(item.rarityText, "Something new");
  assert.deepEqual(item.names, ["Orb"]);
  assert.equal(item.sections[0][0].key, "Stack Size");
});

test("an empty copy gives no names and no sections", () => {
  assert.deepEqual(parseItem(""), { itemClass: undefined, rarity: "other", rarityText: undefined, names: [], sections: [] });
});
