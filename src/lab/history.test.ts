import assert from "node:assert/strict";
import { test } from "node:test";
import { parseBuild } from "../build/build-file.ts";
import {
  branchFrom,
  changeText,
  checkBranchName,
  commit,
  compare,
  deleteBranch,
  dropVersions,
  formatStat,
  headVersion,
  history,
  MAIN,
  merge,
  modelWarnings,
  newId,
  readBuild,
  startBuild,
  switchBranch,
  unreachable,
  writeBuild,
  type Snapshot,
  type Summary,
} from "./history.ts";
import { inputKind, parseLevels, plannerRequest } from "./import.ts";

function summary(passives: [number, string][], skills: string[][] = [], items: [string, string][] = []): Summary {
  return {
    passives: passives.map(([id, name]) => ({ id, name, kind: "Normal" })),
    skills: skills.map((gems, i) => ({
      enabled: true,
      main: i === 0,
      gems: gems.map((name, j) => ({ name, support: j > 0, enabled: true, known: name !== "Mystery" })),
    })),
    items: items.map(([slot, name]) => ({ slot, name })),
  };
}

function snap(stats: Record<string, number>, s: Summary): Snapshot {
  return { className: "Ranger", ascendancy: "Deadeye", level: 90, stats, summary: s };
}

const A = snap({ MainDamage: 1000, Life: 3000, FireResist: 75 }, summary([[1, "Attribute"], [2, "Attribute"], [3, "Precise Point"]], [["Lightning Arrow", "Brutality I"]], [["Boots", "Doom Edge"]]));
const B = snap({ MainDamage: 1500, Life: 2900, FireResist: 75 }, summary([[1, "Attribute"], [4, "Attribute"], [5, "Attribute"], [6, "Deadly Draw"]], [["Lightning Arrow", "Lightning Penetration"], ["Sandstorm Swipe"]], [["Boots", "Gale Tread"]]));

test("versions line up on branches like commits", () => {
  let build = startBuild("b1", " Deadeye ", 10, A, "v1", "code", "");
  assert.equal(build.name, "Deadeye");
  assert.equal(headVersion(build)?.note, "First version");
  build = commit(build, B, "v2", 20, "More damage", "paste");
  assert.equal(build.branches[MAIN], "v2");
  assert.equal(headVersion(build)?.parent, "v1");

  build = branchFrom(build, "sandstorm", "v1", 30);
  assert.equal(build.current, "sandstorm");
  assert.equal(build.branches.sandstorm, "v1");
  build = commit(build, B, "v3", 40, "Try sandstorm", "paste");
  assert.deepEqual(history(build).map((v) => v.id), ["v3", "v1"]);
  assert.deepEqual(history(build, MAIN).map((v) => v.id), ["v2", "v1"]);

  assert.match(checkBranchName(build, "Sandstorm"), /already/);
  assert.match(checkBranchName(build, "  "), /name/);
  assert.equal(checkBranchName(build, "crit"), "");
  assert.throws(() => commit(build, A, "x", 1, "", "paste", "nope"), /no branch/);

  build = merge(build, "sandstorm", MAIN, "v4", 50, "");
  assert.equal(build.current, MAIN);
  const head = headVersion(build)!;
  assert.equal(head.parent, "v2");
  assert.equal(head.merged, "v3");
  assert.equal(head.note, 'Took "sandstorm"');
  assert.throws(() => merge(build, MAIN, MAIN, "v5", 1, ""), /different/);

  build = switchBranch(build, "sandstorm");
  assert.equal(build.current, "sandstorm");
  assert.throws(() => deleteBranch(build, MAIN), /main/);
  build = deleteBranch(build, "sandstorm");
  assert.equal(build.current, MAIN);
  // v3 was merged into main, so it is still reached.
  assert.deepEqual(unreachable(build), []);
});

test("a deleted branch leaves versions nothing reaches", () => {
  let build = startBuild("b1", "x", 1, A, "v1", "code", "first");
  build = branchFrom(build, "try", undefined, 2);
  build = commit(build, B, "v2", 3, "idea", "paste");
  build = deleteBranch(build, "try");
  assert.deepEqual(unreachable(build), ["v2"]);
  assert.deepEqual(dropVersions(build, ["v2"]).versions.map((v) => v.id), ["v1"]);
});

test("compare names what changed", () => {
  let build = startBuild("b1", "x", 1, A, "v1", "code", "");
  build = commit(build, B, "v2", 2, "", "paste");
  const [b, a] = history(build);
  const c = compare(a, b);
  assert.deepEqual(c.passivesAdded, [{ name: "Attribute", count: 2 }, { name: "Deadly Draw", count: 1 }]);
  assert.deepEqual(c.passivesRemoved, [{ name: "Attribute", count: 1 }, { name: "Precise Point", count: 1 }]);
  assert.equal(c.pointsFrom, 3);
  assert.equal(c.pointsTo, 4);
  assert.deepEqual(c.skillsAdded, ["Sandstorm Swipe"]);
  assert.deepEqual(c.supportsChanged, [{ skill: "Lightning Arrow", added: ["Lightning Penetration"], removed: ["Brutality I"] }]);
  assert.deepEqual(c.itemsChanged, [{ slot: "Boots", from: "Doom Edge", to: "Gale Tread" }]);
  const dps = c.stats.find((s) => s.key === "MainDamage")!;
  assert.equal(dps.change, 500);
  assert.equal(dps.better, true);
  assert.equal(changeText(dps), "+500 (+50.0%)");
  const life = c.stats.find((s) => s.key === "Life")!;
  assert.equal(life.better, false);
  assert.equal(changeText(life), "−100 (−3.3%)");
  const fire = c.stats.find((s) => s.key === "FireResist")!;
  assert.equal(changeText(fire), "same");
  assert.equal(c.same, false);
  assert.equal(compare(a, a).same, true);
});

test("model warnings name unsupported lines and unknown gems", () => {
  const v = { ...startBuild("b", "x", 1, A, "v1", "code", "").versions[0] };
  v.summary = { ...v.summary, items: [{ slot: "Boots", name: "Doom Edge", unsupported: 2 }, { slot: "Ring 1", name: "Woe Loop", unsupported: 1 }], skills: [{ enabled: true, main: true, gems: [{ name: "Mystery", support: false, enabled: true, known: false }] }] };
  assert.deepEqual(modelWarnings(v), [
    "Boots: 2 lines on Doom Edge are not counted by Path of Building.",
    "Ring 1: 1 line on Woe Loop is not counted by Path of Building.",
    'Path of Building does not know the gem "Mystery".',
  ]);
});

test("the stored file round-trips and rejects other files", () => {
  const build = startBuild("b1", "x", 1, A, "v1", "code", "");
  assert.deepEqual(readBuild(writeBuild(build)), build);
  assert.throws(() => readBuild("{}"), /Not a build lab file/);
  assert.throws(() => readBuild(JSON.stringify({ fileVersion: 99, build })), /newer/);
  assert.throws(() => readBuild(JSON.stringify({ build: { id: "x", versions: [], branches: {} } })), /damaged/);
});

test("ids are short and file-safe", () => {
  const id = newId();
  assert.match(id, /^[a-z2-9]{10}$/);
  assert.equal(newId(() => 0), "aaaaaaaaaa");
});

const GUIDE = parseBuild(
  JSON.stringify({
    name: "Titan",
    ascendancy: "Warrior1",
    passives: ["melee17", { id: "armour6", level_interval: [1, 30] }, { id: "strength3", level_interval: [40, 100], weapon_set: 2 }],
    skills: [
      {
        id: "Metadata/Items/Gems/SkillGemEarthquake",
        support_skills: ["Metadata/Items/Gems/SupportGemBrutality", { id: "Metadata/Items/Gems/SupportGemX", level_interval: [50, 100] }],
      },
      { id: "Metadata/Items/Gems/SkillGemBoneshatter", level_interval: [60, 100] },
    ],
  }),
);

test("a guide becomes an engine request at a level", () => {
  const early = plannerRequest(GUIDE, 20);
  assert.equal(early.ascendancy, "Warrior1");
  assert.deepEqual(early.passives, [{ id: "melee17" }, { id: "armour6" }]);
  assert.deepEqual(early.skills, [{ id: "Metadata/Items/Gems/SkillGemEarthquake", supports: ["Metadata/Items/Gems/SupportGemBrutality"] }]);
  const late = plannerRequest(GUIDE, 90);
  assert.deepEqual(late.passives, [{ id: "melee17" }, { id: "strength3", weaponSet: 2 }]);
  assert.equal(late.skills.length, 2);
  assert.equal(late.skills[0].supports.length, 2);
});

test("levels and pasted text are read", () => {
  assert.deepEqual(parseLevels(""), { levels: [100], error: "" });
  assert.deepEqual(parseLevels("90, 30 60 30"), { levels: [30, 60, 90], error: "" });
  assert.match(parseLevels("0").error, /not a level/);
  assert.match(parseLevels("1 2 3 4 5 6 7 8 9 10 11").error, /at most 10/);
  assert.equal(inputKind("  "), "empty");
  assert.equal(inputKind("https://pobb.in/abc"), "link");
  assert.equal(inputKind("eNrtfX"), "code");
});

test("damage per use is never compared with damage per second", () => {
  const s = summary([[1, "a"]]);
  let build = startBuild("b1", "x", 1, snap({ MainDamage: 2000, MainPerUse: 1, CritMultiplier: 2.2, FullDPS: 0 }, s), "v1", "code", "");
  build = commit(build, snap({ MainDamage: 90000, MainPerUse: 0, CritMultiplier: 5.65, FullDPS: 0 }, s), "v2", 2, "", "paste");
  const [b, a] = history(build);
  const { stats } = compare(a, b);
  assert.equal(stats.find((x) => x.key === "MainDamage"), undefined);
  // Full DPS of 0 means it was not set up, so it is not a result.
  assert.equal(stats.find((x) => x.key === "FullDPS"), undefined);
  assert.equal(changeText(stats.find((x) => x.key === "CritMultiplier")!), "+345");
  assert.equal(formatStat("CritMultiplier", 5.65), "565%");
  assert.equal(formatStat("DeflectChance", 73), "73%");
  assert.equal(formatStat("Evasion", 27260), "27,260");
});
