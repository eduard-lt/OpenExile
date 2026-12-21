import assert from "node:assert/strict";
import { test } from "node:test";
import { count, each, name, source, total, type Reward, type RewardPrices } from "./rewards.ts";

const prices: RewardPrices = {
  league: "Conquerors of Wraeclast",
  unit: "ex",
  divine: 350,
  rewards: [],
  fetchedAt: 1_000_000,
  rows: [],
  note: null,
};

function reward(read: string, quantity: number, eachPrice: number | null, item: string | null = null): Reward {
  return {
  read,
  quantity,
  item,
  icon: null,
  each: eachPrice,
  total: eachPrice == null ? null : eachPrice * quantity,
  best: false,
  };
}

test("shows the total, in divines once worth one", () => {
  assert.equal(total(reward("3x Greater Orb of Augmentation", 3, 0.64), prices), "1.92 ex");
  assert.equal(total(reward("1x Uncut Spirit Gem (Level 20)", 1, 411.52), prices), "1.18 div");
  assert.equal(total({ ...reward("1x Skyfall", 1, null), tradeLabel: "3 div" }, prices), "3 div");
  assert.equal(total(reward("1x Something New", 1, null), prices), "no price");
});

test("shows the price of one only for more than one", () => {
  assert.equal(each(reward("3x Regal Orb", 3, 0.79), prices), "3 × 0.79 ex");
  assert.equal(each(reward("1x Regal Orb", 1, 0.79), prices), "");
});

test("names the item as poe2scout does, else as read", () => {
  assert.equal(name(reward("1x Lesser Jewellers Orb", 1, 0.14, "Lesser Jeweller's Orb")), "Lesser Jeweller's Orb");
  assert.equal(name(reward("2x Something New", 2, null)), "Something New");
  assert.equal(count(reward("2x Exalted Orb", 2, 1)), "2×");
});

test("says how old the prices are", () => {
  assert.equal(source(prices, 1_000_000 * 1000 + 12 * 60_000), "Prices: poe2scout, 12 min ago");
  assert.equal(source({ ...prices, fetchedAt: null }), "");
});
