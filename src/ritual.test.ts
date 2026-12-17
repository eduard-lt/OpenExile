import assert from "node:assert/strict";
import { test } from "node:test";
import { isWatched, toggleWatched, area, framed, highlightIn, perThousand, place, tribute, unnamedText, worth, type Favour, type FavourScan } from "./ritual.ts";

const money = { unit: "ex", divine: 350 };

function favour(name: string, price: number | null, column = 0, row = 0, columns = 1, rows = 1): Favour {
  return { name, price, column, row, columns, rows, valuable: false, watched: false, best: false, unsure: false, icon: null };
}

test("prices show in divines once worth one", () => {
  assert.equal(worth(12, money), "12 ex");
  assert.equal(worth(700, money), "2 div");
  assert.equal(worth(null, money), "no price");
  assert.equal(tribute(1067), "1,067");
});

test("value per 1,000 Tribute needs both a price and a cost", () => {
  assert.equal(perThousand({ name: "Omen of Whittling", price: 90, cost: 4500 }, money), "20 ex per 1,000 Tribute");
  assert.equal(perThousand({ name: "Omen of Whittling", price: 90, cost: null }, money), "");
  assert.equal(perThousand({ name: "Omen of Whittling", price: null, cost: 4500 }, money), "");
});

test("the highlight setting is in divines", () => {
  assert.equal(highlightIn(0.5, money), 175);
  assert.equal(highlightIn(2, { unit: "div", divine: null }), 2);
});

test("grid places count from one and span the item's cells", () => {
  const staff = favour("Staff", 5, 1, 6, 2, 4);
  assert.equal(place(staff), "row 7, column 2");
  assert.equal(area(staff), "7 / 2 / 11 / 4");
});

test("frames only priced items; unnamed items are explained", () => {
  const scan = { favours: [favour("A", 3), favour("B", null)] } as FavourScan;
  assert.deepEqual(framed(scan).map((f) => f.name), ["A"]);
  assert.equal(unnamedText(0), "");
  assert.match(unnamedText(2), /^2 more items not recognised/);
});

test("the watch list adds and removes by name, any case", () => {
  let list = toggleWatched([], "Omen of Whittling");
  assert.deepEqual(list, ["Omen of Whittling"]);
  assert.ok(isWatched(list, "omen of whittling"));
  list = toggleWatched(list, "OMEN OF WHITTLING");
  assert.deepEqual(list, []);
  assert.deepEqual(toggleWatched(list, "  "), []);
});
