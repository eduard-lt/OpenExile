import assert from "node:assert/strict";
import { test } from "node:test";
import { changes, inUnit, offer, price, shortNumber, type Whisper } from "./trade-helper.ts";

const whisper = (amount: number | null, currency: string | null, count = 1): Whisper => ({
  buyer: "Buyer",
  item: "Headhunter Leather Belt",
  count,
  amount,
  currency,
  league: "Standard",
  stash: null,
});

test("numbers are short and readable", () => {
  assert.equal(shortNumber(1250.4), "1,250");
  assert.equal(shortNumber(12.54), "12.5");
  assert.equal(shortNumber(0.421), "0.42");
  assert.equal(inUnit(201, "ex"), "201 ex");
  assert.equal(inUnit(null, "ex"), "");
});

test("the offer reads as the buyer wrote it", () => {
  assert.equal(offer(whisper(3, "divine")), "3 div");
  assert.equal(offer(whisper(2000, "Exalted Orb", 10)), "2,000 ex for 10");
  assert.equal(offer(whisper(5, "annul")), "5 annul");
  assert.equal(offer(whisper(null, null)), "no price given");
});

test("large prices read in divines", () => {
  assert.equal(price(9120, { unit: "ex", divine: 201 }), "45.4 div");
  assert.equal(price(120, { unit: "ex", divine: 201 }), "120 ex");
  assert.equal(price(120, { unit: "ex", divine: null }), "120 ex");
  assert.equal(price(null, { unit: "ex", divine: 201 }), "");
});

test("each change has its own colour and unknown ones are left out", () => {
  assert.deepEqual(changes({ changeDay: -3.44, changeWeek: 12.8 }), [
    { text: "−3.4% day", tone: "down" },
    { text: "+12.8% week", tone: "up" },
  ]);
  assert.deepEqual(changes({ changeDay: null, changeWeek: 150.4 }), [{ text: "+150% week", tone: "up" }]);
  assert.deepEqual(changes({ changeDay: 0, changeWeek: null }), [{ text: "0% day", tone: "flat" }]);
});
