import assert from "node:assert/strict";
import { test } from "node:test";
import { againstHour, compare, findLeg, legKey, rateTable, readRatio, routes } from "./routes.ts";
import type { Pair } from "./types.ts";

// The owner's example: 1 div = 25 ex straight, or 1 div = 3 chaos and 1 chaos = 7 ex.
const pairs: Pair[] = [
  { a: "div", b: "ex", volumeA: 100, volumeB: 2500, low: 24, high: 26 },
  { a: "div", b: "chaos", volumeA: 100, volumeB: 300, low: 2.9, high: 3.1 },
  { a: "ex", b: "chaos", volumeA: 7000, volumeB: 1000, low: null, high: null },
  { a: "div", b: "annul", volumeA: 1, volumeB: 2, low: null, high: null },
  { a: "annul", b: "ex", volumeA: 2, volumeB: 30, low: null, high: null },
];
const coins = ["div", "ex", "chaos", "annul"];
const table = rateTable(pairs);

test("each pair gives a rate both ways, with the hour's range turned round", () => {
  const forward = table.get(legKey("div", "ex"))!;
  assert.equal(forward.rate, 25);
  assert.equal(forward.volume, 100);
  const back = table.get(legKey("ex", "div"))!;
  assert.equal(back.rate, 0.04);
  assert.equal(back.low, 1 / 26);
  assert.equal(back.high, 1 / 24);
  assert.equal(back.volume, 2500);
  assert.equal(table.get(legKey("chaos", "ex"))!.rate, 7);
});

test("the owner's example: direct 25 ex beats 21 ex through Chaos by 4", () => {
  const found = routes(table, coins, "div", "ex", 1);
  assert.equal(found.direct!.result, 25);
  assert.equal(found.via.length, 1);
  assert.equal(found.via[0].via, "chaos");
  assert.equal(found.via[0].result, 21);
  const verdict = compare(found.direct, found.via[0])!;
  assert.equal(verdict.winner.via, null);
  assert.equal(verdict.gain, 4);
  assert.equal(Math.round(verdict.percent), 19);
});

test("routes through a pair that traded too little are hidden and counted", () => {
  // Annul traded 1 div in the hour, less than 10 times the 1 div we put through.
  const found = routes(table, coins, "div", "ex", 1);
  assert.equal(found.hidden, 1);
  // Too big for the direct pair too.
  const big = routes(table, coins, "div", "ex", 20);
  assert.equal(big.direct, null);
  assert.equal(big.directThin, true);
});

test("a route the player typed into is never hidden", () => {
  const found = routes(table, coins, "div", "ex", 1, { [legKey("div", "annul")]: 2 });
  assert.equal(found.hidden, 0);
  assert.equal(found.via.find((r) => r.via === "annul")!.result, 30);
});

test("typed ratios replace the hour's and can turn the verdict round", () => {
  const typed = { [legKey("div", "chaos")]: 3, [legKey("chaos", "ex")]: 9 };
  const found = routes(table, coins, "div", "ex", 1, typed);
  assert.equal(found.via[0].result, 27);
  const verdict = compare(found.direct, found.via[0])!;
  assert.equal(verdict.winner.via, "chaos");
  assert.equal(verdict.gain, 2);
  // 8% is more than the close-call gap.
  assert.equal(verdict.clear, true);
});

test("a small gap on last hour's averages is a close call, unless every step is typed", () => {
  const typed: Record<string, number> = { [legKey("div", "chaos")]: 3, [legKey("chaos", "ex")]: 8.5 };
  let found = routes(table, coins, "div", "ex", 1, typed);
  let verdict = compare(found.direct, found.via[0])!;
  assert.equal(verdict.winner.via, "chaos");
  assert.equal(verdict.clear, false);
  typed[legKey("div", "ex")] = 25;
  found = routes(table, coins, "div", "ex", 1, typed);
  verdict = compare(found.direct, found.via[0])!;
  assert.equal(verdict.winner.exact && verdict.loser!.exact, true);
  assert.equal(verdict.clear, true);
});

test("a typed ratio is compared with the hour", () => {
  const leg = findLeg(table, "div", "ex", { [legKey("div", "ex")]: 23 })!;
  assert.equal(leg.typed, true);
  assert.equal(Math.round(againstHour(leg)!), -8);
  assert.equal(againstHour(table.get(legKey("div", "ex"))!), null);
});

test("a typed ratio counts even for a pair that did not trade", () => {
  const leg = findLeg(table, "chaos", "annul", { [legKey("chaos", "annul")]: 2 })!;
  assert.equal(leg.rate, 2);
  assert.equal(leg.hourRate, null);
});

test("nothing to compare when there is no route, one side only when one is missing", () => {
  assert.equal(compare(null, null), null);
  const found = routes(table, coins, "div", "div", 1);
  assert.equal(found.direct, null);
  const one = compare(routes(table, coins, "div", "ex", 1).direct, null)!;
  assert.equal(one.loser, null);
});

test("ratios are read as a number or as the game's give:get", () => {
  assert.equal(readRatio("25"), 25);
  assert.equal(readRatio(" 0,5 "), 0.5);
  assert.equal(readRatio("1:25"), 25);
  assert.equal(readRatio("4 : 1"), 0.25);
  assert.equal(readRatio(""), undefined);
  assert.equal(readRatio("0"), undefined);
  assert.equal(readRatio("abc"), undefined);
  assert.equal(readRatio("1:2:3"), undefined);
});
