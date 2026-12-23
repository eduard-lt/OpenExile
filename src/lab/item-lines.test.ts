import assert from "node:assert/strict";
import { test } from "node:test";
import { itemText } from "./item-lines.ts";

test("an item reads like it does in game", () => {
  assert.deepEqual(itemText("Rarity: RARE\nSample Heart\nEmerald\nUnique ID: ab\nCrafted: true\nPrefix: {range:0.5}X\nItem Level: 69\nLevelReq: 0\nImplicits: 0\n{tags:flask}{suffix}{range:0.25}(8-12)% increased Charges\n{range:0.5}(1.0-2.0) to Rage\n+60 to maximum Life\nCorrupted"), {
    name: "Sample Heart",
    base: "Emerald",
    lines: ["9% increased Charges", "1.5 to Rage", "+60 to maximum Life", "Corrupted"],
  });
  assert.deepEqual(itemText("Rarity: MAGIC\nSample Flask\nImplicits: 0\nInstant"), { name: "Sample Flask", base: undefined, lines: ["Instant"] });
  assert.deepEqual(itemText("Plain"), { name: "Plain", base: undefined, lines: [] });
});
