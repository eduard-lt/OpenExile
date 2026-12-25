import assert from "node:assert/strict";
import { test } from "node:test";
import { ALTARS } from "./altars.ts";
import { advise, along, feeShare, reach, upTo, type Purse } from "./spend.ts";

const plain: Purse = { tribute: 4200, cost: 12_000, want: true, rerolls: 1, rerollCost: 1000, devotion: false, tablets: 0 };
const act = (change: Partial<Purse>) => advise({ ...plain, ...change })?.act;

test("deferring costs 10 to 15%, less with passives and Tablets, and never below nothing", () => {
  assert.deepEqual(feeShare(plain), { low: 0.1, high: 0.15 });
  assert.deepEqual(feeShare({ devotion: true, tablets: 0 }), { low: 0.05, high: 0.075 });
  assert.deepEqual(feeShare({ devotion: true, tablets: 2 }), { low: 0, high: 0.015 });
  assert.deepEqual(feeShare({ devotion: true, tablets: 3 }), { low: 0, high: 0 });
});

test("reach: what the Tribute buys, defers, and perhaps defers", () => {
  assert.deepEqual(reach(4200, feeShare(plain)), { buy: 4200, defer: 28_000, maybe: 42_000 });
  assert.equal(reach(0, { low: 0, high: 0 }).defer, Infinity);
  assert.equal(upTo(21_333), "up to 21,300");
  assert.equal(upTo(Infinity), "anything");
  assert.equal(along(Infinity), 100);
  assert.equal(along(15_000), 50);
});

test("a wanted Favour: buy, defer, perhaps, or out of reach", () => {
  assert.equal(advise({ ...plain, tribute: 0 }), null);
  assert.equal(advise({ ...plain, cost: null }), null);
  assert.equal(act({ cost: 900 }), "buy");
  assert.equal(advise(plain)!.title, "Defer it, then reroll");
  assert.equal(advise({ ...plain, rerolls: 0 })!.title, "Defer it");
  assert.equal(act({ cost: 29_000 }), "try");
  assert.equal(act({ cost: 29_000, tribute: 2000 }), "short");
  assert.match(advise({ ...plain, cost: 29_000, tribute: 2000 })!.why, /900 to 2,350 more/);
});

test("affordable but it would eat the reroll: defer first, and buy once no reroll is left", () => {
  assert.equal(act({ cost: 4000 }), "defer");
  assert.equal(act({ cost: 4000, rerolls: 0 }), "buy");
  // Too little for a reroll either way: just buy it.
  assert.equal(act({ cost: 1000, tribute: 1100 }), "buy");
});

test("nothing wanted: reroll while it can be paid, then the King", () => {
  assert.equal(act({ want: false }), "reroll");
  assert.match(advise({ ...plain, want: false, tribute: 1400 })!.why, /Only 400/);
  assert.equal(act({ want: false, tribute: 900 }), "king");
  assert.equal(act({ want: false, rerolls: 0 }), "king");
});

test("each altar pays more than the one before, and earlier monsters keep their place", () => {
  assert.deepEqual(ALTARS.map((a) => a.tribute), [1, 1.75, 2.3125]);
  assert.deepEqual(ALTARS[2].dots.slice(0, 3), ALTARS[0].dots);
});
