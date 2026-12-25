import assert from "node:assert/strict";
import { test } from "node:test";
import { branchFrom, deleteBranch, dropVersions, history, MAIN, readBuild, startBuild, unreachable, writeBuild, type LabBuild, type Snapshot } from "./history.ts";
import { carryNumbers } from "./numbers.ts";
import { comparedWith, historyRows, nextBranchName, pointCheck, record, renameBranch, select, stepBack, stepForward, togglePin, viewed } from "./steps.ts";

const gem = (name: string, support = false) => ({ name, support, enabled: true, known: true });
const snap = (stats: Record<string, number> = {}, skills = ["Viper Strike"]): Snapshot => ({
  level: 90,
  stats,
  summary: { passives: [{ id: 1, name: "Attribute", kind: "Normal" }], skills: skills.map((s, i) => ({ enabled: true, main: i === 0, gems: [gem(s)] })), items: [{ slot: "Boots", name: "Doom Edge" }] },
});
let clock = 0;
const change = (b: LabBuild, id: string, topic?: string) => record(b, snap(), id, ++clock, `did ${id}`, "edit", topic);
const start = () => startBuild("b", "Build", ++clock, snap(), "a", "code", "Imported");

test("changes continue the branch, and changing an older step starts a new one", () => {
  let b = change(change(start(), "s1"), "s2");
  assert.deepEqual(history(b).map((v) => v.id), ["s2", "s1", "a"]);
  assert.equal(comparedWith(b)?.id, "a");

  b = select(b, "s1");
  assert.equal(viewed(b)?.id, "s1");
  assert.deepEqual(b.branches, { [MAIN]: "s2" }, "looking changes nothing");
  b = change(b, "s3");
  assert.equal(b.current, "Branch 1");
  assert.equal(viewed(b)?.id, "s3");
  assert.deepEqual(history(b).map((v) => v.id), ["s3", "s1", "a"]);
  assert.deepEqual(history(b, MAIN).map((v) => v.id), ["s2", "s1", "a"], "the newer steps stay");
  assert.equal(nextBranchName(b), "Branch 2");

  b = change(b, "s4");
  assert.equal(b.current, "Branch 1");
  b = change(select(b, "s2"), "s5");
  assert.equal(b.current, MAIN, "the newest step of a branch goes on with that branch");
});

test("a change is saved on the step it was made to, even if another was opened since", () => {
  let b = change(start(), "s1");
  b = record(select(b, "s1"), snap(), "s2", ++clock, "late", "edit", undefined, "a");
  assert.equal(b.versions.at(-1)?.parent, "a");
  assert.equal(b.current, "Branch 1");
});

test("undo and redo walk the branch", () => {
  let b = change(change(start(), "s1"), "s2");
  assert.equal(stepForward(b), undefined);
  b = stepBack(b)!;
  b = stepBack(b)!;
  assert.equal(viewed(b)?.id, "a");
  assert.equal(stepBack(b), undefined);
  b = stepForward(stepForward(b)!)!;
  assert.equal(viewed(b)?.id, "s2");
  assert.equal(b.at, undefined);

  // Undo back to where the branch started, and redo returns to the branch, not to main.
  let c = change(select(change(start(), "m1"), "a"), "n1");
  c = stepBack(c)!;
  assert.equal(viewed(c)?.id, "a");
  assert.equal(viewed(stepForward(c)!)?.id, "n1");
});

test("branches can be renamed and deleted without losing the screen", () => {
  let b = change(select(change(start(), "s1"), "a"), "s2");
  b = renameBranch(b, "Branch 1", " Crit ");
  assert.equal(b.current, "Crit");
  assert.equal(viewed(b)?.branch, "Crit");
  assert.equal(viewed(renameBranch(b, "Crit", "crit"))?.branch, "crit", "changing only capitals is fine");
  assert.throws(() => renameBranch(b, "Crit", "MAIN"), /already/);
  assert.throws(() => renameBranch(b, MAIN, "x"), /cannot/);

  b = { ...b, compared: "s2" };
  b = deleteBranch(b, "Crit");
  b = dropVersions(b, unreachable(b));
  assert.equal(viewed(b)?.id, "s1");
  assert.equal(comparedWith(b)?.id, "a");
});

test("small steps on the same thing fold together", () => {
  let b = start();
  for (const id of ["t1", "t2", "t3"]) b = change(b, id, "tree");
  b = change(b, "g1", "gear:Boots");
  const ids = (x: LabBuild, open = new Set<string>()) => historyRows(x, open).map((r) => [r.step.id, r.folded.length]);
  assert.deepEqual(ids(b), [["g1", 0], ["t3", 2], ["a", 0]]);
  assert.deepEqual(ids(b, new Set(["t3"])), [["g1", 0], ["t3", 0], ["t2", 0], ["t1", 0], ["a", 0]]);
  assert.deepEqual(ids(togglePin(b, "t2")), [["g1", 0], ["t3", 0], ["t2", 1], ["a", 0]], "a pinned step stays visible");
  assert.deepEqual(ids(select(b, "t1")), [["g1", 0], ["t3", 1], ["t1", 0], ["a", 0]], "so does the one on screen");

  b = change(select(b, "t2"), "n1", "tree");
  const rows = historyRows(b);
  assert.deepEqual(rows[0].newestOn, ["Branch 1"]);
  assert.equal(rows[0].startedFrom, MAIN);
  assert.equal(rows[0].lane, 1);
  assert(rows.some((r) => r.step.id === "t2"), "a step a branch starts from stays visible");
});

test("a long history stays small on disk and reads back the same", () => {
  let b = start();
  const big = snap({ Life: 1 });
  big.summary.passives = Array.from({ length: 140 }, (_, i) => ({ id: i, name: `Passive ${i}`, kind: "Normal" }));
  for (let i = 0; i < 300; i++) b = record(b, { ...big, stats: { Life: i } }, `x${i}`, ++clock, "step", "edit");
  const text = writeBuild(b);
  assert(text.length / 300 < 1500, `${text.length / 300} per step`);
  assert.deepEqual(readBuild(text), JSON.parse(JSON.stringify(b)));
  // Files from before the pool still open.
  assert.deepEqual(readBuild(JSON.stringify({ fileVersion: 1, build: b })), JSON.parse(JSON.stringify(b)));
});

test("the point check trusts the imported character", () => {
  const at = (spent: number, limit: number, level = 90) => ({ ...branchFrom(start(), "x", undefined, 1).versions[0], level, stats: { PointsSpent: spent, PointsLimit: limit } });
  assert.equal(pointCheck(at(114, 113), at(114, 113))?.over, 0);
  assert.equal(pointCheck(at(125, 113), at(114, 113))?.over, 11);
  assert.equal(pointCheck(at(116, 115, 92), at(114, 113))?.over, 0);
  assert.equal(pointCheck(at(100, 113), at(20, 113))?.over, 0);
  assert.equal(pointCheck({ ...at(1, 1), stats: {} }, undefined), undefined);
});

test("numbers carry over to a new step by skill name", () => {
  const before = { summary: snap({}, ["Viper Strike", "Shroud", "Shroud"]).summary, numbers: { skills: [
    { group: 1, name: "Viper Strike", enabled: true, main: true, set: 1, hitDps: 10 },
    { group: 2, name: "Shroud", enabled: true, main: false, set: 0, spirit: 20 },
    { group: 3, name: "Shroud", enabled: true, main: false, set: 0, spirit: 30 },
  ], slots: [], inventory: [], assumptions: [{ label: "Rage" }] } };
  const now = carryNumbers(before, snap({}, ["Shroud", "Sandstorm", "Viper Strike"]).summary);
  assert.deepEqual(now.skills.map((s) => [s.group, s.name, s.spirit ?? s.hitDps, s.main]), [[1, "Shroud", 20, true], [2, "Sandstorm", undefined, false], [3, "Viper Strike", 10, false]]);
  assert.equal(now.assumptions.length, 1);
  assert.equal(carryNumbers(undefined, snap().summary).skills[0].name, "Viper Strike");
});
