import assert from "node:assert/strict";
import { test } from "node:test";
import {
  cheapestFirst,
  formatAmount,
  formatListed,
  itemNumberFilters,
  kindTag,
  readNumber,
  searchLabel,
  searchedCount,
  sellerState,
  showNumber,
  summary,
  turnOn,
  type Listing,
  type Search,
  type StatFilter,
} from "./price-check.ts";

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

const stat = (over: Partial<StatFilter> = {}): StatFilter => ({
  id: "explicit.life",
  text: "+60 to maximum Life",
  kind: "explicit",
  value: 60,
  min: 60,
  max: null,
  enabled: true,
  ...over,
});

const search = (stats: StatFilter[], name: string | null = null): Search => ({
  name,
  base: "Chain Mail",
  unique: name ? true : false,
  stats,
  skipped: 0,
  corrupted: false,
  info: {
    itemClass: "Body Armours",
    category: "armour.chest",
    itemLevel: 82,
    quality: null,
    runeSockets: 2,
    gemLevel: null,
    waystoneTier: null,
  },
  filters: {
    anyBase: false,
    itemLevel: null,
    quality: null,
    runeSockets: null,
    gemLevel: null,
    waystoneTier: null,
    corrupted: false,
    listing: "online",
    listed: null,
    onePerSeller: false,
  },
});

test("only modifiers that are on and have a trade stat are searched", () => {
  const stats = [stat(), stat({ enabled: false }), stat({ id: "", enabled: true })];
  assert.equal(searchedCount(search(stats)), 1);
  assert.equal(searchLabel(search(stats)), "Search 1 modifier");
  assert.equal(searchLabel(search([stat(), stat()])), "Search 2 modifiers");
  assert.equal(searchLabel(search([])), "Search by base type");
  assert.equal(searchLabel(search([], "Andvarius")), "Search by name");
});

test("min and max fields read numbers and show them short", () => {
  assert.equal(readNumber(" 12 "), 12);
  assert.equal(readNumber("1,5"), 1.5);
  assert.equal(readNumber(""), null);
  assert.equal(readNumber("abc"), null);
  assert.equal(showNumber(7.5), "7.5");
  assert.equal(showNumber(1 / 3), "0.33");
  assert.equal(showNumber(null), "");
});

test("turning a modifier on starts from its roll", () => {
  const off = stat({ enabled: false, min: null, max: null });
  assert.deepEqual([turnOn(off).enabled, turnOn(off).min], [true, 60]);
  const reduced = stat({ enabled: false, min: null, max: null, value: -10 });
  assert.deepEqual([turnOn(reduced).min, turnOn(reduced).max], [null, -10]);
  // A min the player typed stays.
  assert.equal(turnOn(stat({ enabled: false, min: 40 })).min, 40);
});

test("only the item's own numbers get a filter, and explicit mods have no tag", () => {
  const filters = itemNumberFilters(search([]).info).map((f) => [f.key, f.value]);
  assert.deepEqual(filters, [["itemLevel", 82], ["runeSockets", 2]]);
  assert.equal(kindTag("explicit"), "");
  assert.equal(kindTag("implicit"), "implicit");
});

test("a merchant listing reads as instant, others by whether the seller is online", () => {
  assert.equal(sellerState({ ...listing(1), instant: true, online: false }), "instant");
  assert.equal(sellerState(listing(1)), "online");
  assert.equal(sellerState(listing(1, "exalted", false)), "offline");
});
