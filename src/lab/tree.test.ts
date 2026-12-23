import assert from "node:assert/strict";
import { test } from "node:test";
import type { Character, TreeNode } from "./character.ts";
import { planClick, treeChanges, type ClickPlan, type PointMode, type TreePaths } from "./tree.ts";

// start - 1 - 2 - 3 - 4(keystone), and 1 - 5 - 6 where 5 is a weapon set I passive.
const node = (id: number, more: Partial<TreeNode> = {}): [number, TreeNode] => [id, { id, name: `P${id}`, kind: "Normal", x: 0, y: 0, start: false, ...more }];
const nodes = new Map([node(90, { start: true, kind: "ClassStart", links: [1] }), node(1, { links: [90, 2, 5] }), node(2), node(3), node(4, { kind: "Keystone" }), node(5, { links: [1] }), node(6), node(7, { kind: "Notable" }), node(8, { ascendancy: "A" }), node(9, { ascendancy: "A", setOnly: true })]);
const tree: TreePaths = {
  next: { 2: -1, 3: 2, 4: 3, 6: -5, 8: -90, 9: -8 }, detour: {}, promote: { 5: [5] }, refund: { 1: [1, 7] },
  setNext: [{ 2: -1, 3: 2, 6: -5 }, { 2: -1, 3: 2 }], jewels: {}, setLimit: 24,
};
const has = [{ id: 1, name: "P1", kind: "Normal" }, { id: 5, name: "P5", kind: "Normal", weaponSet: 1 }, { id: 7, name: "Reward", kind: "Notable", free: true }];
const character = { tree, nodes: [90, 1, 5, 7], summary: { passives: has, skills: [], items: [] } } as unknown as Character;
const plan = (id: number, mode: PointMode = 0) => planClick(character, nodes, id, mode) as ClickPlan;

test("a path costs its passives", () => {
  assert.deepEqual([plan(4).ids, plan(4).points], [[4, 3, 2], 3]);
});
test("weapon set II is free as long as set I has as many", () => {
  assert.equal(plan(2, 2).points, 0);
  assert.equal(plan(3, 2).points, 1);
  assert.equal(plan(2, 1).points, 1);
});
test("a normal path over a weapon set branch turns it normal", () => {
  assert.deepEqual([plan(6).ids, plan(6).promoted, plan(6).points], [[6], [5], 1]);
  assert.equal(plan(6, 1).points, 1);
});
test("says why a passive cannot be taken", () => {
  assert.match(String(plan(4, 1)), /normal points/);
  assert.match(String(plan(6, 2)), /weapon set/);
  assert.match(String(plan(9)), /weapon set I or II/);
});
test("taking back counts everything that goes with it, and rewards return nothing", () => {
  assert.deepEqual([plan(1).ids.sort(), plan(1).points, plan(1).free], [[1, 5, 7], 2, 1]);
});
test("ascendancy passives cost no passive points", () => {
  assert.deepEqual([plan(8).points, plan(8).ascendancy], [0, 1]);
});
test("changes since another step", () => {
  const { added, gone } = treeChanges({ passives: has.slice(1), skills: [], items: [] }, { passives: has.slice(0, 2), skills: [], items: [] });
  assert.deepEqual([[...added], [...gone]], [[7], [1]]);
});
