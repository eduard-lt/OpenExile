import assert from "node:assert/strict";
import { test } from "node:test";
import craftData from "../data/craft-data.json" with { type: "json" };
import type { CraftData, CraftItem } from "./engine.ts";
import type { PlanStep } from "./plan.ts";
import { loadItem, loadPlan, storeItem, storePlan, type StoredItem, type StoredStep } from "./saved.ts";

const data = craftData as CraftData;
/** The same data after an update that adds a modifier in front, so every index moves. */
const updated: CraftData = { ...data, mods: [{ ...data.mods[0], id: "NewMod" }, ...data.mods] };
const without = (id: string): CraftData => ({ ...data, mods: data.mods.filter((m) => m.id !== id) });
/** What localStorage does to it. */
const disk = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

const item: CraftItem = {
  className: "Body Armours",
  base: "Any",
  ilvl: 82,
  rarity: "rare",
  mods: [{ mod: 3, fractured: true }, { mod: 7 }, { mod: -1, desecrated: true, hidden: { kind: "suffix", minLevel: 0 } }],
};
const plan: PlanStep[] = [
  { action: { currency: "essence", mod: 7 }, repeat: "once", max: 20 },
  { action: { currency: "exalt" }, repeat: "untilBetter", max: 5 },
];

test("a saved item keeps its modifiers when a game update moves them", () => {
  assert.deepEqual(loadItem(data, disk(storeItem(data, item))), item);
  const later = loadItem(updated, disk(storeItem(data, item)))!;
  assert.deepEqual(later.mods.map((m) => m.mod), [4, 8, -1]);
});

test("a saved item with a modifier the game no longer has is not loaded", () => {
  assert.equal(loadItem(without(data.mods[7].id), disk(storeItem(data, item))), null);
});

test("a saved plan keeps its essence steps when a game update moves modifiers", () => {
  assert.deepEqual(loadPlan(data, disk(storePlan(data, plan))), plan);
  assert.equal(loadPlan(updated, disk(storePlan(data, plan)))[0].action.mod, 8);
  assert.deepEqual(loadPlan(without(data.mods[7].id), disk(storePlan(data, plan))), [plan[1]]);
});

test("modifiers saved by index are left out, not guessed", () => {
  assert.equal(loadItem(data, disk(item) as unknown as StoredItem), null);
  assert.deepEqual(loadPlan(data, disk(plan) as unknown as StoredStep[]), [plan[1]]);
});
