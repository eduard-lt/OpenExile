import assert from "node:assert/strict";
import { test } from "node:test";
import { glyphs } from "../glyphs.ts";
import { goalOf, goals, later, masterOf, masters, picks, ROWS } from "./masters.ts";

test("three Masters with 12 options each, three in a row", () => {
  assert.equal(masters.length, 3);
  for (const master of masters) {
    for (const row of ROWS) assert.equal(master.options.filter((option) => option.row === row).length, 3, master.id);
    for (const { name, effect } of master.options) assert.ok(effect.length <= 110, name);
  }
  assert.equal(new Set(masters.flatMap(({ options }) => options.map(({ name }) => name))).size, 36);
});

test("a goal asks only for its own Master's options, and never more than are open", () => {
  for (const goal of goals) {
    assert.ok(goal.glyph in glyphs, goal.id);
    const names = masterOf(goal.master).options.map(({ name }) => name);
    for (const name of goal.want) assert.ok(names.includes(name), `${goal.id}: ${name}`);
    for (const open of ROWS) {
      const taken = picks(goal, open);
      assert.equal(taken.length, open, `${goal.id} with ${open} rows open`);
      assert.ok(taken.every(({ row }) => row <= open), goal.id);
    }
    assert.deepEqual(picks(goal, 4).map(({ name }) => name).sort(), goal.want.slice(0, 4).sort());
    assert.deepEqual(picks(goal, 0), []);
  }
});

test("while rows are closed, the next best stands in", () => {
  assert.deepEqual(picks(goalOf("citadels"), 1).map(({ name }) => name), ["Stitch the Flesh"]);
  assert.deepEqual(later(goalOf("citadels"), 1).map(({ name }) => name), ["Improved Calibration", "Hidden Patterns", "Head of the Snake"]);
  assert.deepEqual(later(goalOf("citadels"), 4), []);
  assert.deepEqual(picks(goalOf("tablets"), 2).map(({ name }) => name), ["Trove Seekers", "In The Wrong Hands"]);
});
