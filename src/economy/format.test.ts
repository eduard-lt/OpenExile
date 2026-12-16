import assert from "node:assert/strict";
import { test } from "node:test";
import {
  arrange,
  chart,
  formatAge,
  formatChange,
  formatNumber,
  formatPrice,
  direction,
  nearest,
  niceTicks,
  priceParts,
  sparkArea,
  sparkPath,
  movers,
  recent,
  spread,
  starKey,
} from "./format.ts";
import type { Item } from "./types.ts";

const league = { base: "Exalted Orb", divine: 400 };

test("numbers keep enough digits to compare", () => {
  assert.equal(formatNumber(0), "0");
  assert.equal(formatNumber(0.0123), "0.012");
  assert.equal(formatNumber(1.5), "1.5");
  assert.equal(formatNumber(2), "2");
  assert.equal(formatNumber(12.34), "12.3");
  assert.equal(formatNumber(412.6), "413");
  assert.equal(formatNumber(4126), "4,126");
  assert.equal(formatNumber(41_260), "41.3k");
  assert.equal(formatNumber(2_500_000), "2.5M");
});

test("prices worth a divine or more are shown in divines too", () => {
  assert.deepEqual(formatPrice(38, league), { main: "38 ex", sub: null });
  assert.deepEqual(formatPrice(500, league), { main: "1.25 div", sub: "500 ex" });
  assert.deepEqual(formatPrice(null, league), { main: "No price", sub: null });
  assert.deepEqual(formatPrice(500, { base: "Exalted Orb", divine: null }), { main: "500 ex", sub: null });
  assert.deepEqual(formatPrice(3, { base: "Divine Orb", divine: 1 }), { main: "3 div", sub: null });
});

test("changes carry their sign", () => {
  assert.equal(formatChange(4.24), "+4.2%");
  assert.equal(formatChange(-3.06), "−3.1%");
  assert.equal(formatChange(0.01), "0%");
  assert.equal(formatChange(1234.5), "+1,235%");
  assert.equal(formatChange(null), "");
});

test("ages read naturally", () => {
  assert.equal(formatAge(10), "just now");
  assert.equal(formatAge(14 * 60), "14 minutes ago");
  assert.equal(formatAge(3 * 3600), "3 hours ago");
  assert.equal(formatAge(3 * 86400), "3 days ago");
});

const item = (name: string, price: number | null, changeDay: number | null = null, base: string | null = null): Item => ({
  id: name.length,
  name,
  base,
  category: "currency",
  baseId: null,
  icon: null,
  price,
  listed: null,
  trend: [],
  changeDay,
  changeWeek: null,
});

test("lists narrow by name or base and sort with missing values last", () => {
  const items = [item("Chaos Orb", 7, -2), item("Divine Orb", 410, 5), item("Mirror", null), item("Ingenuity", 90, null, "Utility Belt")];
  assert.deepEqual(arrange(items, "", "price").map((i) => i.name), ["Divine Orb", "Ingenuity", "Chaos Orb", "Mirror"]);
  assert.deepEqual(arrange(items, "", "changeDay").map((i) => i.name), ["Divine Orb", "Chaos Orb", "Ingenuity", "Mirror"]);
  assert.deepEqual(arrange(items, "orb", "name").map((i) => i.name), ["Chaos Orb", "Divine Orb"]);
  assert.deepEqual(arrange(items, "belt", "price").map((i) => i.name), ["Ingenuity"]);
  assert.deepEqual(arrange([item("Mjölner", 1)], "mjol", "price").map((i) => i.name), ["Mjölner"]);
});

test("sparklines fill their box, high at the top", () => {
  assert.equal(sparkPath([1], 60, 20), "");
  assert.equal(sparkPath([1, 3, 2], 60, 20), "M0 20 L30 0 L60 10");
  assert.equal(sparkPath([5, 5], 60, 20), "M0 10 L60 10");
});

test("axis ticks are round numbers around the data", () => {
  assert.deepEqual(niceTicks(352, 445), [350, 375, 400, 425, 450]);
  assert.deepEqual(niceTicks(0.012, 0.019), [0.012, 0.014, 0.016, 0.018, 0.02]);
  assert.deepEqual(niceTicks(10, 10), [9, 9.5, 10, 10.5, 11]);
});

test("a chart maps time to x and price to y", () => {
  const day = 86_400;
  const start = 1_797_379_200; // midnight UTC
  const points = [
    { time: start, price: 350, listed: 1 },
    { time: start + day, price: 400, listed: 1 },
    { time: start + 2 * day, price: 450, listed: 1 },
  ];
  const c = chart(points, 200, 100)!;
  assert.equal(c.x(start), 0);
  assert.equal(c.x(start + 2 * day), 200);
  assert.equal(c.y(350), 100);
  assert.equal(c.y(450), 0);
  assert.equal(c.line, "M0 100 L100 50 L200 0");
  assert.deepEqual(c.xTicks.map((t) => t.x), [0, 100, 200]);
  assert.equal(chart(points.slice(0, 1), 200, 100), null);
  assert.equal(nearest(points, start + day * 0.4)?.price, 350);
  assert.equal(nearest(points, start + day * 0.6)?.price, 400);
});

test("price parts split number and currency", () => {
  assert.deepEqual(priceParts(38, league), { main: { amount: "38", unit: "base" }, sub: null });
  assert.deepEqual(priceParts(500, league), {
    main: { amount: "1.25", unit: "divine" },
    sub: { amount: "500", unit: "base" },
  });
  assert.equal(priceParts(null, league), null);
});

test("changes have a direction", () => {
  assert.equal(direction(3), "up");
  assert.equal(direction(-0.2), "down");
  assert.equal(direction(0.01), "flat");
  assert.equal(direction(null), "flat");
});

test("the sparkline fill closes at the bottom", () => {
  assert.equal(sparkArea([1, 3], 60, 20), "M0 20 L60 0 L60 20 L0 20 Z");
  assert.equal(sparkArea([1], 60, 20), "");
});

test("the unit switch keeps prices in one currency", () => {
  assert.deepEqual(formatPrice(100, league, "divine"), { main: "0.25 div", sub: "100 ex" });
  assert.deepEqual(formatPrice(800, league, "base"), { main: "800 ex", sub: null });
  assert.deepEqual(formatPrice(800, league, "auto"), { main: "2 div", sub: "800 ex" });
  assert.equal(priceParts(100, league, "divine")!.main.unit, "divine");
  assert.equal(priceParts(800, league, "base")!.main.unit, "base");
  assert.deepEqual(formatPrice(100, { base: "Exalted Orb", divine: null }, "divine"), { main: "100 ex", sub: null });
});

test("movers leave out thin markets and unknown changes", () => {
  const list = [
    { ...item("a", 10, 50), listed: 100 },
    { ...item("b", 10, 3000), listed: 2 },
    { ...item("c", 10, -20), listed: null },
    { ...item("d", null, 80), listed: 100 },
    { ...item("e", 10, 5), listed: 100 },
    { ...item("f", 10, null), listed: 100 },
    { ...item("g", 10, -40), listed: 50 },
  ];
  const { risers, fallers } = movers(list, 2);
  assert.deepEqual(risers.map((i) => i.name), ["a", "e"]);
  assert.deepEqual(fallers.map((i) => i.name), ["g", "c"]);
});

test("ranges, low and high", () => {
  const points = [0, 1, 2, 3].map((d) => ({ time: d * 86400, price: [10, 30, 5, 20][d], listed: 1 }));
  assert.equal(recent(points, 86400).length, 2);
  assert.equal(recent(points, 0).length, 4);
  assert.deepEqual(spread(points), { low: 5, high: 30, change: 100 });
  assert.equal(spread([]), null);
  assert.equal(starKey({ kind: "unique", category: "accessory", id: 7 }), "unique:accessory:7");
});
