import assert from "node:assert/strict";
import { test } from "node:test";
import { answer, benchFor, choices, goalsOf, mods, readItem, tiles, type Bench } from "./bones.ts";
import { boneGlyphs } from "./glyphs.ts";

const bench = (tile: string, change: Partial<Bench> = {}): Bench => ({ ...benchFor(tile, change), ...change });
const omens = (b: Bench) => answer(b).omens.map(({ id }) => id);
const find = (b: Bench, text: RegExp) => choices(b, b.goal).find((n) => text.test(mods[n].text))!;

test("every item gets its own bone, by item level", () => {
  assert.equal(answer(bench("weapon")).bone.name, "Preserved Jawbone");
  assert.equal(answer(bench("quiver", { high: false })).bone.name, "Gnawed Jawbone");
  assert.equal(answer(bench("helmet")).ancient, "Ancient Rib");
  assert.equal(answer(bench("ring", { goal: "breach" })).bone.name, "Altered Collarbone");
  // One bone each: the level doesn't matter and there is no Ancient one.
  for (const [id, name] of [["jewel", "Preserved Cranium"], ["waystone", "Preserved Vertebrae"]]) {
    for (const high of [true, false]) {
      assert.equal(answer(bench(id, { high })).bone.name, name);
      assert.equal(answer(bench(id, { high })).ancient, undefined);
    }
  }
});

test("a side Omen only when the slots don't already decide", () => {
  assert.deepEqual(omens(bench("body", { side: "suffix" })), ["dextral"]);
  assert.deepEqual(omens(bench("body", { side: "suffix", prefix: 3 })), []);
  assert.deepEqual(omens(bench("body", { side: "prefix", prefix: 3, suffix: 3 })), ["sinistral"]);
  assert.deepEqual(omens(bench("body")), []);
});

test("says where it lands and what a full item loses", () => {
  assert.deepEqual(answer(bench("body")).lands, ["prefix", "suffix"]);
  assert.deepEqual(answer(bench("body")).loses, []);
  assert.deepEqual(answer(bench("body", { suffix: 3 })).lands, ["prefix"]);
  assert.deepEqual(answer(bench("body", { prefix: 3, suffix: 3 })).loses, ["prefix", "suffix"]);
  assert.deepEqual(answer(bench("body", { prefix: 3, side: "prefix" })).loses, ["prefix"]);
  assert.deepEqual(answer(bench("jewel", { suffix: 1 })).lands, ["suffix"]);
});

test("an old desecrated modifier goes first and leaves its slot", () => {
  const out = answer(bench("ring", { prefix: 3, suffix: 3, old: "suffix" }));
  assert.equal(out.light?.name, "Omen of Light");
  assert.deepEqual([out.lands, out.loses], [["suffix"], []]);
});

test("lord Omens only on weapons and jewellery, from item level 65", () => {
  const ring = bench("ring", { goal: "lord" });
  ring.mod = find(ring, /Lightning and Chaos/);
  assert.deepEqual(answer(ring).omens.map(({ name }) => name), ["Omen of Dextral Necromancy", "Omen of the Sovereign"]);
  for (const id of ["gloves", "quiver"]) {
    const b = bench(id, { goal: "lord", prefix: 3 });
    b.mod = choices(b).find((n) => mods[n].side === "suffix")!;
    assert.deepEqual(omens(b), [], id);
    assert.match(answer(b).draw, /No Omen/);
  }
  assert.deepEqual(choices(bench("ring", { goal: "lord", high: false })), []);
});

test("the only modifier of its lord and side is certain, and needs no second look", () => {
  const axe = bench("weapon", { cls: "One Hand Axes", goal: "lord" });
  axe.mod = find(axe, /Cold Resistance/);
  assert.ok(answer(axe).certain);
  assert.equal(answer(axe).echoes, undefined);
  const amulet = bench("amulet", { goal: "lord" });
  amulet.mod = find(amulet, /Level of all Skills/);
  assert.ok(!answer(amulet).certain && answer(amulet).echoes?.sure);
});

test("the game's data still says what the page says", () => {
  // Lords give worn armour and shields suffixes only; sceptres get nothing of theirs.
  for (const tile of tiles.filter(({ bone, id }) => bone === "Rib" && id !== "focus")) {
    const list = choices(bench(tile.id, { goal: "lord" }));
    assert.ok(list.length && list.every((n) => mods[n].side === "suffix"), tile.id);
  }
  assert.equal(choices(bench("weapon", { cls: "Sceptres", goal: "lord" })).length, 0);
  for (const id of ["amulet", "ring", "belt"]) assert.ok(choices(bench(id, { goal: "breach" })).length, id);
  assert.equal(answer(bench("waystone")).lands[0], "prefix");
});

test("goals fit the item", () => {
  const goals = (id: string, change = {}) => goalsOf(bench(id, change)).join(" ");
  assert.equal(goals("ring"), "any lord breach");
  assert.equal(goals("ring", { high: false }), "any breach");
  assert.equal(goals("body"), "any lord");
  for (const id of ["jewel", "waystone"]) assert.equal(goals(id), "any");
  assert.equal(goals("weapon", { cls: "Sceptres" }), "any");
});

const copied = (rarity: string, extra = "") => `Item Class: Gloves
Rarity: ${rarity}
Doom Grip
Suede Bracers
--------
Evasion Rating: 120
--------
Item Level: 81
--------
{ Prefix Modifier "Rapid" (Tier: 3) — Life }
+60(55-64) to maximum Life
{ Desecrated Suffix Modifier "of Kurgal" (Tier: 1) }
+15(13-17)% to Cold and Chaos Resistances (desecrated)
{ Suffix Modifier "of Skill" }
+9% increased Attack Speed${extra}`;

test("a pasted item fills everything in", () => {
  const out = readItem(copied("Rare"));
  assert.ok(typeof out === "object" && !out.stop && !out.note);
  const { tile, defence, high, prefix, suffix, old } = out.bench;
  assert.deepEqual([tile, defence, high, prefix, suffix, old], ["gloves", "Evasion", true, 1, 2, "suffix"]);
});

test("a pasted item that can't take a bone says why", () => {
  const stop = (text: string) => (readItem(text) as { stop?: string }).stop ?? "";
  assert.match(stop(copied("Magic")), /Regal/);
  assert.match(stop(copied("Rare", "\n--------\nCorrupted")), /Corrupted/);
  assert.match(String(readItem("hello")), /Ctrl\+Alt\+C/);
  assert.match(String(readItem("Item Class: Charms\nRarity: Magic\nX")), /No bone/);
  const plain = readItem("Item Class: Rings\nRarity: Rare\nX\nRuby Ring\n--------\nItem Level: 64\n--------\n+5 to Life");
  assert.ok(typeof plain === "object" && plain.note && !plain.bench.high);
});

test("pictures use only commands the design file can read too", () => {
  for (const [name, glyph] of Object.entries(boneGlyphs)) {
    for (const d of [glyph.fill, glyph.line]) assert.match(d, /^M[MLCZ\d. -]+$/, name);
  }
});
