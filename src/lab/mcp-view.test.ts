import assert from "node:assert/strict";
import { test } from "node:test";
import { startBuild, type Snapshot } from "./history.ts";
import { detail, findGem, findSkill, overview, pickByName, statChanges, statsView } from "./mcp-view.ts";

const snap: Snapshot = {
  className: "Monk",
  ascendancy: "Invoker",
  level: 80,
  stats: { CombinedDPS: 12345.678, TotalEHP: 9000, Life: 2100, FireResist: 75, Weird: 3 },
  summary: {
    passives: [
      { id: 1, name: "Resolute Technique", kind: "Keystone" },
      { id: 2, name: "Dexterity", kind: "Normal" },
      { id: 3, name: "Lethal Assault", kind: "Notable" },
      { id: 4, name: "Faith is a Choice", kind: "Notable", ascendancy: "Invoker" },
    ],
    skills: [
      { label: "", enabled: true, main: false, gems: [{ name: "Tempest Bell", id: "a", support: false, level: 20, quality: 0, enabled: true, known: true }] },
      {
        label: "",
        enabled: true,
        main: true,
        gems: [
          { name: "Ice Strike", id: "b", support: false, level: 20, quality: 20, enabled: true, known: true },
          { name: "Elemental Penetration", id: "c", support: true, level: 1, quality: 0, enabled: true, known: true },
        ],
      },
    ],
    items: [{ slot: "Weapon 1", name: "Rare Quarterstaff", rarity: "RARE", unsupported: 2 }],
  },
};

test("builds are summed up for an AI", () => {
  const build = startBuild("b1", "Invoker", 0, snap, "v1", "code", "First");
  assert.deepEqual(statsView(snap.stats), { "Damage per second": 12345.7, "Effective life (all hits)": 9000, Life: 2100, "Fire resistance": 75 });
  assert.equal(overview(build).newest["Damage per second"], 12345.7);
  const d = detail(build, "main");
  assert.equal(d.history.length, 1);
  assert.deepEqual(d.newest!.passives, { points: 3, keystones: ["Resolute Technique"], notables: ["Lethal Assault"], ascendancy: ["Faith is a Choice"] });
  assert.equal(d.newest!.skills[1].main, true);
  assert.match(d.newest!.not_modelled[0], /2 lines/);
  assert.throws(() => detail(build, "nope"), /no branch/);
});

test("skills and gems are found by number or name", () => {
  const s = snap.summary;
  assert.equal(findSkill(s, undefined), 2);
  assert.equal(findSkill(s, 1), 1);
  assert.equal(findSkill(s, "1"), 1);
  assert.equal(findSkill(s, "ice strike"), 2);
  assert.throws(() => findSkill(s, 3), /1 to 2/);
  assert.throws(() => findSkill(s, "Spark"), /No skill/);
  assert.equal(findGem(s, 2, "elemental pen"), 2);
  assert.throws(() => findGem(s, 2, "Fork"), /It has: Ice Strike/);
  const gems = [
    { id: "SupportFork", name: "Fork Support" },
    { id: "SupportPierce", name: "Pierce" },
  ];
  assert.equal(pickByName(gems, "fork")?.id, "SupportFork");
  assert.equal(pickByName(gems, "SupportPierce")?.name, "Pierce");
  assert.equal(pickByName(gems, ""), undefined);
});

test("stat changes show before, after and the change", () => {
  const out = statChanges({ CombinedDPS: 100, Life: 50, Mana: 10 }, { CombinedDPS: 150, Life: 50, Mana: 10 });
  assert.deepEqual(out["Damage per second"], { before: 100, after: 150, change: "+50 (+50.0%)" });
  assert.deepEqual(out.Life, { before: 50, after: 50, change: undefined });
  assert.equal(out.Mana, undefined);
});
