import assert from "node:assert/strict";
import { test } from "node:test";
import { commit, startBuild, type Snapshot } from "./history.ts";
import { groupSkills, headline, lacksStats, pointCounts, sameFight, short, spiritCheck, uncounted, withNumbers, type SkillNumbers } from "./numbers.ts";

const skill = (more: Partial<SkillNumbers>): SkillNumbers => ({ group: 1, enabled: true, main: false, set: 0, ...more });
const summary: Snapshot["summary"] = { passives: [], skills: [], items: [] };

test("a skill's number says what it is", () => {
  // Viper Strike as Path of Building reports it: rated per use, its poison far above the hits.
  assert.deepEqual(headline(skill({ perUse: true, average: 2219, hitDps: 7413, dotDps: 94918, poison: 94918 })), { value: 94918, label: "Poison DPS" });
  assert.deepEqual(headline(skill({ perUse: true, average: 4858, hitDps: 11278, dotDps: 0 })), { value: 4858, label: "Per use" });
  assert.deepEqual(headline(skill({ average: 58, hitDps: 100, dotDps: 0 })), { value: 100, label: "Hit DPS" });
  assert.deepEqual(headline(skill({ hitDps: 0, minionDps: 500 })), { value: 500, label: "Minion DPS" });
  assert.deepEqual(headline(skill({ hitDps: 10, dotDps: 90, poison: 40, ignite: 40 })), { value: 90, label: "DPS over time" });
  assert.equal(headline(skill({ hitDps: 0, average: 0, dotDps: 0 })), undefined);
});

test("numbers are shortened without changing size", () => {
  assert.deepEqual([94918, 4858, 283, 1.67, 999.9, 999960, 1234567].map(short), ["94.9k", "4.9k", "283", "1.7", "1k", "1m", "1.2m"]);
});

test("skills are split into damage, Spirit and the rest", () => {
  const groups = groupSkills([
    skill({ group: 1, name: "Stab", basic: true, hitDps: 16000 }),
    skill({ group: 2, name: "Aura", spirit: 30 }),
    skill({ group: 3, name: "Small", hitDps: 100 }),
    skill({ group: 4, name: "Main", main: true, hitDps: 50 }),
    skill({ group: 5, name: "Big", hitDps: 900 }),
    skill({ group: 6, name: "Off", enabled: false }),
  ]);
  assert.deepEqual(groups.damage.map((s) => s.name), ["Main", "Big", "Small"]);
  assert.deepEqual(groups.spirit.map((s) => s.name), ["Aura"]);
  assert.deepEqual(groups.other.map((s) => s.name), ["Stab", "Off"]);
});

test("too much Spirit is found, and a skill that is there twice", () => {
  const numbers = {
    skills: [skill({ name: "Withering Presence", spirit: 45 }), skill({ name: "Withering Presence", spirit: 27, from: "Garb" }), skill({ name: "Ghost Dance", spirit: 23 })],
    slots: [], inventory: [], assumptions: [],
  };
  assert.deepEqual(spiritCheck({ stats: { Spirit: 159, SpiritNeeded: 185 }, numbers }), { have: 159, needed: 185, short: 26, twice: ["Withering Presence"] });
  assert.equal(spiritCheck({ stats: { Spirit: 159, SpiritNeeded: 158 } })!.short, 0);
  assert.equal(spiritCheck({ stats: { Spirit: 159 } }), undefined);
});

test("skipped item lines are sorted by what they may change", () => {
  const out = uncounted({ summary: { ...summary, items: [{ slot: "Ring", name: "r", skippedLines: ["Breaks (100-150) Armour on Hit", "Recover Life equal to 40% of Mana Flask's Recovery Amount when used", "Used when you become Poisoned", "Something odd"] }] } });
  assert.deepEqual(out.damage, [{ item: "r", line: "Breaks (100-150) Armour on Hit" }]);
  assert.equal(out.defence.length, 2);
  assert.deepEqual(out.other, ["Something odd"]);
});

test("lines that do not change the main skill say why", () => {
  const items = [
    { slot: "Weapon 1", name: "Dagger", skippedLines: ["Hits with this Weapon Impale 5 times", "Ambushing Hits with this Weapon inflict Corrupted Blood on", "Hit equal to 34% of Damage dealt", "Projectile Attacks Chain an additional time"] },
    { slot: "Weapon 1 Swap", name: "Sword", skippedLines: ["Breaks (100-150) Armour on Hit"] },
    { slot: "Body Armour", name: "Garb", skippedLines: ["Withered you inflict has infinite Duration"] },
  ];
  const skills = [skill({ main: true, set: 1, name: "Viper Strike" })];
  const out = uncounted({ summary: { ...summary, items } }, { skills, assumptions: [{ label: "# of Withered Stacks", value: "10" }] });
  assert.deepEqual(out.damage.map((l) => l.line), ["Hits with this Weapon Impale 5 times", "Ambushing Hits with this Weapon inflict Corrupted Blood on Hit equal to 34% of Damage dealt"]);
  assert.deepEqual(out.harmless.map((l) => l.item), ["Dagger", "Sword", "Garb"]);
  assert.match(out.harmless[1].why ?? "", /Viper Strike does not use/);
  // Without the assumption, Withered is not counted.
  assert.equal(uncounted({ summary: { ...summary, items } }, { skills, assumptions: [] }).damage.length, 3);
});

test("the second copy of an item's skill is not shown", () => {
  const groups = groupSkills([skill({ group: 1, name: "Aura", spirit: 18, from: "Garb" }), skill({ group: 2, name: "Aura", from: "Garb", copy: true })]);
  assert.deepEqual([groups.spirit.length, groups.damage.length, groups.other.length], [1, 0, 0]);
});

test("one modifier in two wordings is one line, and fights compare only when alike", () => {
  const items = [{ slot: "Weapon 2", name: "Dagger", skippedLines: ["Ambushing Hits with this Weapon inflict Corrupted Blood on", "Hit equal to 34% of Damage dealt", "Ambushing Hits inflict Corrupted Blood equal to 44% of Damage"] }];
  assert.equal(uncounted({ summary: { ...summary, items } }).damage.length, 1);
  const setup = { share: 0, ambush: false, assumptions: [{ label: "Rage", value: "30" }] };
  const step = (change: object) => ({ summary: { ...summary, setup: { ...setup, ...change } } });
  assert(sameFight(step({}), step({ share: 0.5 })), "a share without a second skill means nothing");
  assert(!sameFight(step({}), step({ second: "Sandblast", share: 0.25 })));
  assert(!sameFight(step({}), step({ ambush: true })));
  assert(!sameFight(step({}), step({ broken: true })));
  assert(!sameFight(step({}), step({ assumptions: [] })));
  assert(sameFight(step({}), { summary }), "steps from before are not marked");
});

test("points are counted per weapon set and ascendancy", () => {
  const p = (id: number, more = {}) => ({ id, name: "x", kind: "Normal", ...more });
  assert.deepEqual(pointCounts({ summary: { ...summary, passives: [p(1), p(2), p(3, { weaponSet: 1 }), p(4, { weaponSet: 2 }), p(5, { ascendancy: "Assassin" })] } }), { tree: 2, set1: 1, set2: 1, ascendancy: 1, free: 0 });
});

test("refreshing an old version changes only its numbers", () => {
  const old: Snapshot = { level: 90, stats: { CombinedDPS: 5 }, summary };
  let build = startBuild("b", "x", 1, old, "v1", "code", "first");
  build = commit(build, old, "v2", 2, "second", "paste");
  assert(lacksStats(build.versions[0]));
  const next = withNumbers(build, "v1", { level: 90, stats: { MainDamage: 7, CountedBy: 6 }, summary });
  assert(!lacksStats(next.versions[0]) && lacksStats(next.versions[1]));
  assert.equal(next.versions[0].note, "first");
  assert.equal(next.updated, build.updated);
  assert.deepEqual(next.branches, build.branches);
});
