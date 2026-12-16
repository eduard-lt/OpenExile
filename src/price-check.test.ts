import assert from "node:assert/strict";
import { test } from "node:test";
import { cheapestFirst, formatAmount, formatListed, summary, type Listing } from "./price-check.ts";

const listing = (amount: number, currency = "exalted", online = true): Listing => ({
  amount,
  currency,
  listed: null,
  online,
  stack: null,
});

test("amounts use the short currency names", () => {
  assert.equal(formatAmount(listing(12)), "12 ex");
  assert.equal(formatAmount(listing(1.5, "divine")), "1.5 div");
  assert.equal(formatAmount(listing(1200)), "1,200 ex");
  assert.equal(formatAmount(listing(3, "greater-jewellers-orb")), "3 greater-jewellers-orb");
});

test("listing ages read short", () => {
  const now = Date.parse("2026-12-16T12:00:00Z");
  assert.equal(formatListed("2026-12-16T11:58:00Z", now), "2 min");
  assert.equal(formatListed("2026-12-16T09:00:00Z", now), "3 h");
  assert.equal(formatListed("2026-12-13T12:00:00Z", now), "3 d");
  assert.equal(formatListed(null, now), "");
  assert.equal(formatListed("soon", now), "");
});

test("the most used currency comes first, cheapest first", () => {
  const sorted = cheapestFirst([listing(1, "divine"), listing(30), listing(12), listing(20)]);
  assert.deepEqual(sorted.map(formatAmount), ["12 ex", "20 ex", "30 ex", "1 div"]);
});

test("the summary names the price to beat", () => {
  assert.equal(summary({ league: "L", total: 248, listings: [listing(30), listing(12)] }), "Cheapest 12 ex · 2 of 248 listed");
  assert.equal(summary({ league: "L", total: 2, listings: [listing(30), listing(12)] }), "Cheapest 12 ex · 2 listed");
  assert.equal(summary({ league: "L", total: 5, listings: [] }), "5 listed, no prices shown");
});
