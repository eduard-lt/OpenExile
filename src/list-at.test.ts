import assert from "node:assert/strict";
import { test } from "node:test";
import { listAt, priceText, roundDown, step, type Rates } from "./list-at.ts";
import type { Listing } from "./price-check.ts";

const listing = (amount: number, currency = "exalted", online = true): Listing => ({
  amount,
  currency,
  listed: null,
  online,
  stack: null,
});

const rates = (listIn = "auto"): Rates => ({
  unit: "ex",
  base: "exalted",
  prices: { exalted: 1, divine: 400, chaos: 1 / 7 },
  listIn,
});

test("prices round down to the steps players use", () => {
  assert.equal(step(7), 1);
  assert.equal(step(45), 5);
  assert.equal(step(437), 10);
  assert.equal(roundDown(437), 430);
  assert.equal(roundDown(47), 45);
  assert.equal(roundDown(0.4), 1);
  assert.equal(roundDown(1234), 1200);
});

test("lists at the cheapest real offer, with a lower price to sell fast", () => {
  const found = listAt([60, 62, 65, 70, 80].map((n) => listing(n)), 40, rates())!;
  assert.equal(priceText(found.list), "60 ex");
  assert.equal(priceText(found.fast!), "50 ex");
  assert.equal(found.confidence, "good");
  assert.equal(found.other, "≈ 0.2 div");
});

test("price fixers far under the rest are skipped", () => {
  const found = listAt([1, 2, 100, 105, 110, 120, 130].map((n) => listing(n)), 50, rates())!;
  assert.equal(priceText(found.list), "100 ex");
  assert.match(found.notes.join(" "), /Skipped 2/);
});

test("mixed currencies count through the rates; whole divines once worth one", () => {
  const found = listAt([listing(3, "divine"), listing(1300), listing(1250), listing(4, "divine")], 20, rates())!;
  // Cheapest real: 1,200 ex = 3 div exactly.
  assert.equal(priceText(found.list), "3 div");
  assert.equal(found.other, "≈ 1,200 ex");
  // 90% is 2.7 div: whole divines would give a third away, so exalted.
  assert.equal(priceText(found.fast!), "1,050 ex");
});

test("auto keeps exalted when whole divines would give too much away", () => {
  // 1.6 div: one whole divine loses 37%.
  const found = listAt([640, 650, 700, 720].map((n) => listing(n)), 30, rates())!;
  assert.equal(priceText(found.list), "640 ex");
  assert.equal(found.other, "≈ 1.6 div");
});

test("the player's currency choice wins", () => {
  const values = [640, 650, 700, 720].map((n) => listing(n));
  assert.equal(priceText(listAt(values, 30, rates("divine"))!.list), "1 div");
  const big = [3000, 3100, 3200, 3300].map((n) => listing(n));
  assert.equal(priceText(listAt(big, 30, rates("exalted"))!.list), "3,000 ex");
});

test("one divine: sell fast drops to exalted", () => {
  const found = listAt([400, 410, 420, 430].map((n) => listing(n)), 30, rates())!;
  assert.equal(priceText(found.list), "1 div");
  assert.equal(priceText(found.fast!), "360 ex");
});

test("few listings or a lone cheap one: low confidence", () => {
  assert.equal(listAt([listing(50), listing(55)], 2, rates())!.confidence, "low");
  const lone = listAt([60, 100, 105, 110, 115].map((n) => listing(n)), 30, rates())!;
  assert.equal(lone.confidence, "low");
  assert.match(lone.notes[0], /one-off/);
});

test("offline sellers are left out when enough are online", () => {
  const found = listAt([listing(40, "exalted", false), listing(60), listing(62), listing(65)], 30, rates())!;
  assert.equal(priceText(found.list), "60 ex");
});

test("without rates only the main currency counts", () => {
  const found = listAt([listing(5, "chaos"), listing(6, "chaos"), listing(7, "chaos"), listing(1, "divine")], 10, null)!;
  assert.equal(priceText(found.list), "5 c");
  assert.equal(found.other, "");
  assert.match(found.notes.join(" "), /no known price/);
});

test("nothing listed: no suggestion", () => {
  assert.equal(listAt([], 0, rates()), null);
});

test("currency goes by the exchange price, not the listings", () => {
  // Incurable Hide (2026-12-17): 1 ex listed, the exchange pays 15.6 chaos.
  const hide = listAt([listing(1), listing(1), listing(2), listing(2)], 808, rates(), { price: 15.6 / 7 })!;
  assert.equal(priceText(hide.list), "2 ex");
  assert.match(hide.notes[0], /exchange/);
  const cheap = listAt([listing(1)], 50, rates(), { price: 0.5 })!;
  assert.equal(priceText(cheap.list), "3 c");
});

test("currency without an exchange price: low confidence and a warning", () => {
  const found = listAt([60, 62, 65, 70].map((n) => listing(n)), 40, rates(), { price: null })!;
  assert.equal(found.confidence, "low");
  assert.match(found.notes[0], /Exchange price unknown/);
});
