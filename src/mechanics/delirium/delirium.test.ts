import assert from "node:assert/strict";
import { test } from "node:test";
import data from "./instil.json" with { type: "json" };
import { costOf, EMOTIONS, findPassives, IDEAS, POTENT, upgrade, type Passive } from "./emotions.ts";
import { advice, log, mapsTo, restore } from "./fog.ts";

const passives = data.passives as Passive[];
/** Each grade costs `ratio` times the one before. */
const priced = (ratio: number) => new Map(EMOTIONS.map((one, i) => [one.name, ratio ** i]));

test("three into the next: only worth it when the next costs clearly more than three", () => {
  assert.deepEqual(upgrade(0, priced(4)), { verdict: "reforge", gain: 33 });
  assert.equal(upgrade(0, priced(3))!.verdict, "even");
  assert.equal(upgrade(0, priced(2))!.verdict, "sell");
  assert.equal(upgrade(9, priced(4)), undefined, "the last grade has no next");
  assert.equal(upgrade(0, new Map()), undefined);
});

test("every recipe is three known Emotions, and no two passives share one", () => {
  const letters = [...EMOTIONS, ...POTENT].map((one) => one.letter).join("");
  assert.equal(letters, "abcdefghijklm");
  assert.ok(passives.length > 900);
  assert.equal(new Set(passives.map(([, recipe]) => recipe)).size, passives.length);
  for (const [name, recipe, effect] of passives) {
    assert.match(recipe, /^[a-m]{3}$/, name);
    assert.ok(effect && !/<|&\w+;|\[\d+\]$/.test(effect), name);
  }
});

test("a recipe costs its three Emotions, or nothing is said", () => {
  const prices = new Map([["Diluted Liquid Ire", 1], ["Diluted Liquid Guilt", 3]]);
  assert.equal(costOf("aab", prices), 5);
  assert.equal(costOf("aac", prices), undefined);
});

test("search: names first, then the exact phrase, then the cheapest", () => {
  const list: Passive[] = [
    ["Slow", "aaa", "increased Fire Damage; reduced Movement Speed"],
    ["Dear", "jjj", "3% increased Movement Speed"],
    ["Cheap", "aab", "4% increased Movement Speed"],
    ["Increased Movement Speed", "mmm", "Nothing"],
  ];
  const names = (query: string) => findPassives(list, query, priced(3)).map(([name]) => name);
  assert.deepEqual(names("increased Movement  speed"), ["Increased Movement Speed", "Cheap", "Dear", "Slow"]);
  assert.deepEqual(names(" "), []);
  assert.deepEqual(findPassives(list, "movement", new Map()).at(1)![0], "Slow", "without prices: lowest grades first");
});

test("every idea finds something", () => {
  for (const idea of IDEAS) assert.ok(findPassives(passives, idea.query, new Map()).length > 3, idea.name);
});

test("fog bank: only thicker counts, 200% is the end", () => {
  assert.deepEqual(log([10], 35), [10, 35]);
  assert.deepEqual(log([10, 35], 35), [10, 35]);
  assert.deepEqual(log([10], 900), [10, 200]);
  assert.equal(mapsTo([10], 100), undefined);
  assert.equal(mapsTo([10, 40], 100), 2);
  assert.equal(mapsTo([10, 100], 100), 0);
  assert.deepEqual([99, 100, 199, 200].map((n) => advice(n).stage), ["raise", "open", "open", "full"]);
});

test("a broken save starts a fresh bank", () => {
  for (const saved of [null, "", "[]", "{}", '["a"]', "[500]"]) assert.deepEqual(restore(saved), [10]);
  assert.deepEqual(restore("[10,60]"), [10, 60]);
});
