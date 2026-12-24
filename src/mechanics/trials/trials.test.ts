import assert from "node:assert/strict";
import { test } from "node:test";
import { AFFLICTIONS, BOONS, cureFor, SEKHEMAS_TRAITS, weighAffliction, type Affliction } from "./afflictions.ts";
import { CHAOS_TRAITS, isBossRound, penalty, PENALTIES, stepNow, weigh } from "./chaos.ts";
import { lanes, rank, toggleOffer, type Choice } from "./choice.ts";
import { trialGlyphs } from "./glyphs.ts";
import { count, GOOD_WAY, LINKS, MISTAKE_WAY, ROOMS } from "./path.ts";

const chaos = (id: string, build: Parameters<typeof weigh>[1] = [], taken: string[] = []) => weigh(penalty(id)!, build, taken);
const affliction = (id: string): Affliction => AFFLICTIONS.find((each) => each.id === id)!;

test("every choice is listed once, with short words that fit a card", () => {
  for (const list of [PENALTIES, AFFLICTIONS] as readonly (readonly Choice[])[]) {
    assert.equal(new Set(list.map((each) => each.id)).size, list.length);
    assert.equal(new Set(list.map((each) => each.name)).size, list.length);
    for (const each of list) {
      assert.ok(each.effect.length <= 36, `${each.name}: ${each.effect}`);
      assert.ok((each.why ?? "").length <= 48, `${each.name}: ${each.why}`);
    }
  }
  assert.equal(PENALTIES.filter((each) => !each.wager).length, 33);
  assert.equal(PENALTIES.filter((each) => each.wager).length, 9);
});

test("every build tick changes something", () => {
  for (const trait of CHAOS_TRAITS) assert.ok(PENALTIES.some((p) => chaos(p.id, [trait]).danger !== chaos(p.id).danger), trait);
  for (const trait of SEKHEMAS_TRAITS)
    assert.ok(AFFLICTIONS.some((a) => weighAffliction(a, [trait], [], false).danger !== weighAffliction(a, [], [], false).danger), trait);
});

test("the build decides: what it relies on is worst, what it ignores is free", () => {
  assert.equal(chaos("unstoppable").lane, "good");
  assert.equal(chaos("unstoppable", ["stun-slow"]).lane, "bad");
  assert.equal(chaos("chaotic", ["inoculation", "low-res"]).lane, "good");
  assert.equal(chaos("random", ["ranged"]).lane, "bad");
  assert.equal(chaos("random", ["melee"]).lane, "good");
});

test("taking a penalty again makes it worse, up to its last step", () => {
  assert.equal(stepNow(penalty("globules")!, ["globules", "globules", "globules"]), 2);
  assert.ok(chaos("speed", [], ["speed"]).danger > chaos("speed").danger);
  assert.equal(chaos("lethal-rares", [], ["lethal-rares", "lethal-rares"]).lane, "good");
});

test("penalties that feed each other are named", () => {
  const both = chaos("toxic", [], ["paradox"]);
  assert.equal(both.lane, "bad");
  assert.match(both.reason, /Time Paradox/);
  assert.match(chaos("paradox", [], ["toxic"]).reason, /Toxic Monsters/);
});

test("wagers depend on the round", () => {
  const eight = Array.from({ length: 8 }, () => "shielding");
  assert.equal(chaos("w-chaos").lane, "good");
  assert.equal(chaos("w-chaos", [], eight).lane, "fine");
  assert.equal(chaos("w-future", [], eight).lane, "good");
  assert.equal(chaos("w-ruin").lane, "bad");
});

test("boss rounds", () => {
  assert.deepEqual(Array.from({ length: 20 }, (_, i) => i + 1).filter(isBossRound), [4, 7, 10, 14, 17, 20]);
});

test("a boon in hand undoes its affliction, and every boon has one to undo", () => {
  for (const boon of BOONS) {
    if (!Array.isArray(boon.undoes)) continue;
    for (const id of boon.undoes) {
      assert.ok(affliction(id), id);
      assert.equal(weighAffliction(affliction(id), [], [boon.id], false).lane, "good", id);
    }
  }
  assert.equal(cureFor(affliction("blunt-sword"))?.name, "Ornate Dagger");
  assert.equal(weighAffliction(affliction("deadly-snare"), [], ["dekharas-necklace"], false).lane, "bad");
  assert.equal(weighAffliction(affliction("ghastly-scythe"), [], ["crystal-shard"], false).lane, "good");
});

test("late in the run, what only costs future boons is free", () => {
  assert.equal(weighAffliction(affliction("unassuming-brick"), [], [], false).lane, "bad");
  assert.equal(weighAffliction(affliction("unassuming-brick"), [], [], true).lane, "good");
  assert.equal(weighAffliction(affliction("honed-claws"), [], [], true).lane, "bad");
});

test("ranking, lanes and the three on offer", () => {
  const all = PENALTIES.map((each) => weigh(each, [], []));
  const sorted = lanes(all);
  assert.equal(sorted.good.length + sorted.fine.length + sorted.bad.length, PENALTIES.length);
  assert.deepEqual(rank([chaos("statues"), chaos("speed"), chaos("shielding")]).map((v) => v.choice.id), ["shielding", "speed", "statues"]);
  assert.deepEqual(toggleOffer(["a", "b"], "a"), ["b"]);
  assert.deepEqual(toggleOffer(["a", "b", "c"], "d"), ["a", "b", "c"]);
});

test("pictures use only commands the design file can read too", () => {
  for (const [name, glyph] of Object.entries(trialGlyphs))
    for (const d of [glyph.fill, glyph.line]) assert.match(d, /^M[MLCZ\d. -]+$/, name);
});

test("the example floor: both ways follow real links, and the tool agrees with the picture", () => {
  for (const each of ROOMS) if (each.affliction) assert.ok(AFFLICTIONS.some((a) => a.name === each.affliction), each.affliction);
  for (const way of [GOOD_WAY, MISTAKE_WAY])
    for (let i = 1; i < way.length; i++) assert.ok(LINKS.some(([a, b]) => a === way[i - 1] && b === way[i]), `${way[i - 1]} to ${way[i]}`);
  assert.deepEqual([count(GOOD_WAY, "good"), count(GOOD_WAY, "bad")], [2, 0]);
  assert.deepEqual([count(MISTAKE_WAY, "good"), count(MISTAKE_WAY, "bad")], [0, 4]);
});
