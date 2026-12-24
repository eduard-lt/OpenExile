import assert from "node:assert/strict";
import { test } from "node:test";
import tabletData from "../../data/tablet-mods.json" with { type: "json" };
import { added, matching, MODIFIER_COUNTS, opensAt, preset, PRESETS, rangeText, revives, slots, TABLETS, used, type Plan } from "./plan.ts";

const plan = (change: Partial<Plan>): Plan => ({ modifiers: 6, tablets: [], city: false, doryani: false, ...change });

test("modifiers cost revives and open Tablet slots", () => {
  const at = (modifiers: number) => [rangeText(revives(plan({ modifiers }))), rangeText(slots(plan({ modifiers })))];
  assert.deepEqual(MODIFIER_COUNTS.map(at), [
    ["5", "0 or 1"], ["4 or 5", "1"], ["4", "1"], ["3", "2"], ["2", "2"], ["1", "2"], ["0", "3"],
  ]);
});

test("a city map adds a slot, Doryani a revive, six at most", () => {
  assert.equal(slots(plan({ city: true })).high, 4);
  assert.equal(revives(plan({ doryani: true })).high, 1);
  assert.equal(revives(plan({ modifiers: 0, doryani: true })).high, 6);
});

test("closed slots say how many modifiers open them", () => {
  assert.deepEqual([1, 2, 3].map((slot) => opensAt(slot, false)), [0, 3, 6]);
  assert.deepEqual([1, 2, 3, 4].map((slot) => opensAt(slot, true)), [0, 0, 3, 6]);
});

test("Tablets that no longer fit wait until there is room again", () => {
  const tablets = preset("full", "ritual").tablets;
  assert.deepEqual(used(plan({ modifiers: 3, tablets })), ["ritual", "ritual"]);
  assert.deepEqual(used(plan({ tablets })), ["ritual", "ritual", "overseer"]);
});

test("Tablets of one kind are counted together", () => {
  assert.deepEqual(added(plan({ tablets: ["breach", "overseer", "breach"] })).map((a) => a.title), ["2 more Breaches", "Powerful map boss"]);
  const expedition = (n: number) => added(plan({ city: true, tablets: Array(n).fill("expedition") }))[0];
  assert.deepEqual([1, 2, 3, 4].map((n) => expedition(n).title), ["1 Expedition", "1 Expedition", "2 Expeditions", "2 Expeditions"]);
  assert.equal(expedition(4).detail, "+2 Remnants, 70% denser");
});

test("every kind says something for one to four Tablets", () => {
  for (const { id } of TABLETS) {
    for (const n of [1, 2, 3, 4]) {
      const [line] = added(plan({ city: true, tablets: Array(n).fill(id) }));
      assert.ok(line.title && line.detail, `${id} ${n}`);
    }
  }
});

test("a goal fits its own slots and stays marked until the plan changes", () => {
  for (const { id } of PRESETS) {
    const goal = plan(preset(id, "abyss"));
    assert.deepEqual(used(goal), goal.tablets);
    assert.equal(matching(goal, "abyss"), id);
    assert.equal(matching({ ...goal, modifiers: 1 }, "abyss"), undefined);
  }
});

test("the planner has the same Tablets as the game data", () => {
  const names = TABLETS.map(({ name }) => `${name} Tablet`).sort();
  assert.deepEqual(names, [...tabletData.bases].sort());
});
