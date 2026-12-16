import assert from "node:assert/strict";
import { test } from "node:test";
import type { Rates } from "./list-at.ts";
import {
  checkedFlag,
  flagFor,
  itemName,
  marketFlag,
  othersOnly,
  sameAccount,
  tally,
  worth,
  type Mine,
  type Owned,
} from "./my-listings.ts";
import type { Listing, PriceCheck } from "./price-check.ts";

const rates: Rates = { unit: "ex", base: "exalted", prices: { exalted: 1, divine: 400 }, listIn: "auto" };

const listing = (amount: number, seller = "Someone#1", currency = "exalted"): Listing => ({
  amount,
  currency,
  listed: null,
  online: true,
  stack: null,
  seller,
});

const owned = (amount: number | null, currency: string | null = "exalted"): Owned => ({
  id: "x",
  name: "Doom Shell",
  base: "Chain Mail",
  rarity: "Rare",
  icon: null,
  itemLevel: 80,
  stack: null,
  corrupted: false,
  amount,
  currency,
  listed: null,
  text: "",
});

test("account names match in any case, with or without the number", () => {
  assert.ok(sameAccount("Exile#1234", "exile#1234"));
  assert.ok(sameAccount("Exile#1234", "Exile"));
  assert.ok(!sameAccount("Exile#1234", "Exile#9999"));
  assert.ok(!sameAccount("Exile", "Exiled"));
  assert.ok(!sameAccount(null, "Exile"));
});

test("the player's own listings do not set the price", () => {
  const check: PriceCheck = {
    league: "L",
    total: 6,
    listings: [listing(10, "Me#1"), listing(60), listing(62), listing(65), listing(70), listing(80)],
  };
  const others = othersOnly(check, "me#1");
  assert.equal(others.listings.length, 5);
  assert.equal(others.total, 5);
  const { listAt, flag } = checkedFlag(owned(10), check, "Me#1", rates);
  assert.equal(listAt!.list.amount, 60);
  assert.equal(flag!.tone, "under");
  assert.equal(flag!.text, "Listed too cheap: 83% under the List at price.");
});

test("flags: under, about right, over", () => {
  assert.equal(flagFor(80, 100, "x")!.tone, "under");
  assert.equal(flagFor(95, 100, "x")!.tone, "fair");
  assert.equal(flagFor(105, 100, "x")!.tone, "fair");
  assert.equal(flagFor(150, 100, "x")!.text, "Listed too high: 50% over x.");
  assert.equal(flagFor(0, 100, "x"), null);
});

test("prices in other currencies are compared through the rates", () => {
  assert.equal(worth(2, "divine", rates), 800);
  assert.equal(worth(2, "mirror", rates), null);
  const check: PriceCheck = { league: "L", total: 20, listings: [400, 410, 420, 430, 440].map((n) => listing(n)) };
  const { flag } = checkedFlag(owned(1, "divine"), check, "Me#1", rates);
  assert.equal(flag!.tone, "fair");
});

test("no price, no flag", () => {
  const check: PriceCheck = { league: "L", total: 20, listings: [60, 62, 65, 70].map((n) => listing(n)) };
  assert.equal(checkedFlag(owned(null, null), check, "Me", rates).flag, null);
});

test("uniques and currency are flagged from the market price of one", () => {
  const mine = (asked: number | null): Mine => ({
    item: owned(1),
    search: null,
    unreadable: null,
    market: {
      item: "X",
      icon: null,
      unit: "ex",
      market: 100,
      divine: 400,
      asked,
      changeDay: null,
      changeWeek: null,
      listed: null,
      verdict: null,
      note: null,
      fetchedAt: null,
    },
  });
  assert.equal(marketFlag(mine(60))!.tone, "under");
  assert.equal(marketFlag(mine(null)), null);
});

test("names and tally", () => {
  assert.equal(itemName(owned(1)), "Doom Shell, Chain Mail");
  assert.equal(itemName({ ...owned(1), name: "", base: "Divine Orb", stack: 3 }), "3 × Divine Orb");
  assert.deepEqual(tally([flagFor(1, 100, "x"), null, flagFor(100, 100, "x")]), {
    under: 1,
    fair: 1,
    over: 0,
    unknown: 1,
  });
});
