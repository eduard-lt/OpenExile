import assert from "node:assert/strict";
import { test } from "node:test";
import { gemName, levels, markup, parseBuild, plain, slotName, ascendancyName } from "./build-file.ts";
import {
  addBuild,
  checkGuideLink,
  emptyLibrary,
  levelText,
  loadLibrary,
  progress,
  removeBuild,
  toggleDone,
  updateBuild,
  viewAt,
} from "./tracker.ts";

// Shaped like the example in GGG's Build Planner docs, plus every list entry form.
const SAMPLE = JSON.stringify({
  name: "Titan Earthquake",
  author: "Someone",
  description: "<b>{Slam} things. <red>{Avoid} chaos.",
  ascendancy: "Warrior1",
  passives: [
    "strength89",
    { id: "attack_damage1", level_interval: [1, 30] },
    { id: "life12", level_interval: 12, additional_text: "Take <gold>{this} early" },
    { id: "axe4", level_interval: [14, 100], weapon_set: 2 },
  ],
  skills: [
    {
      id: "Metadata/Items/Gems/SkillGemEarthquake",
      level_interval: [1, 40],
      support_skills: [
        "Metadata/Items/Gems/SupportGemFasterAttack",
        { id: "Metadata/Items/Gems/SupportGemConcentratedEffect", level_interval: [8, 100] },
      ],
    },
    { id: "Metadata/Items/Gems/SkillGemBoneshatter", level_interval: [30, 100] },
    "Metadata/Items/Gems/SkillGemWarcry",
  ],
  inventory_slots: [
    { inventory_id: "Weapon1", unique_name: "Hrimnor's Hymn", level_interval: [10, 100] },
    { inventory_id: "BodyArmour", additional_text: "Armour + life" },
    { inventory_id: "Flask", slot_x: 1 },
  ],
});

test("reads every entry form of a build file", () => {
  const build = parseBuild(SAMPLE);
  assert.equal(build.name, "Titan Earthquake");
  assert.equal(build.passives.length, 4);
  assert.deepEqual(build.passives[0], { id: "strength89", levels: null, weaponSet: 0, note: "" });
  assert.deepEqual(build.passives[2].levels, { from: 12, to: 100 });
  assert.equal(build.passives[3].weaponSet, 2);
  assert.equal(build.skills[0].name, "Earthquake");
  assert.equal(build.skills[0].supports.length, 2);
  assert.equal(build.skills[0].supports[1].name, "Concentrated Effect");
  assert.equal(build.skills[2].name, "Warcry");
  assert.equal(build.slots[0].name, "Weapon");
  assert.equal(build.slots[0].unique, "Hrimnor's Hymn");
  assert.equal(build.slots[2].x, 1);
});

test("refuses files that are not builds", () => {
  assert.throws(() => parseBuild("not json"), /not JSON/);
  assert.throws(() => parseBuild("[]"), /one object/);
  assert.throws(() => parseBuild('{"passives":["a"]}'), /no name/);
  assert.throws(() => parseBuild('{"name":"x"}'), /no passives/);
  assert.ok(parseBuild('\uFEFF{"name":"x","skills":["a"]}'));
});

test("skips broken entries instead of failing", () => {
  const build = parseBuild(
    JSON.stringify({ name: "x", passives: [1, null, {}, { id: "a", weapon_set: 7 }], skills: [{ id: "" }], inventory_slots: [{}] }),
  );
  assert.equal(build.passives.length, 1);
  assert.equal(build.passives[0].weaponSet, 0);
  assert.equal(build.skills.length, 0);
});

test("level intervals", () => {
  assert.deepEqual(levels([3, 9]), { from: 3, to: 9 });
  assert.deepEqual(levels([9, 3]), { from: 3, to: 9 });
  assert.deepEqual(levels(5), { from: 5, to: 100 });
  assert.deepEqual(levels([5]), { from: 5, to: 100 });
  assert.equal(levels(-1), null);
  assert.equal(levels("5"), null);
  assert.equal(levelText(null), "");
  assert.equal(levelText({ from: 1, to: 100 }), "");
  assert.equal(levelText({ from: 20, to: 100 }), "From level 20");
  assert.equal(levelText({ from: 12, to: 40 }), "Level 12–40");
});

test("names from ids", () => {
  assert.equal(gemName("Metadata/Items/Gems/SkillGemBoneCage"), "Bone Cage");
  assert.equal(gemName("Metadata/Items/Gem/SupportGemAddedFireDamage2"), "Added Fire Damage 2");
  assert.equal(slotName("Ring2"), "Right ring");
  assert.equal(slotName("SomeNewSlot"), "Some New Slot");
  assert.equal(ascendancyName("Warrior1"), "Titan");
  assert.equal(ascendancyName("Witch2"), "Witch 2");
});

test("markup becomes styled pieces, never HTML", () => {
  assert.deepEqual(markup("<b>{Slam} it"), [{ text: "Slam", bold: true }, { text: " it" }]);
  assert.deepEqual(markup("<l>{<red>{Big}}"), [{ text: "Big", size: "large", color: "#d9534f" }]);
  assert.deepEqual(markup("<rgb(300, 0, 10)>{x}"), [{ text: "x", color: "rgb(255, 0, 10)" }]);
  assert.deepEqual(markup("<script>{x}"), [{ text: "<script>{x}" }]);
  assert.deepEqual(markup("a < b }"), [{ text: "a < b }" }]);
  assert.equal(plain("<b>{Slam} things. <red>{Avoid} chaos."), "Slam things. Avoid chaos.");
});

test("what to show at a level", () => {
  const build = parseBuild(SAMPLE);
  const at5 = viewAt(build, 5);
  assert.deepEqual(at5.skills.map((r) => r.skill.name), ["Earthquake", "Warcry"]);
  assert.deepEqual(at5.skills[0].supports.map((s) => s.support.name), ["Faster Attack"]);
  assert.deepEqual(at5.skills[0].laterSupports.map((s) => s.support.name), ["Concentrated Effect"]);
  assert.deepEqual(at5.laterSkills.map((r) => r.skill.name), ["Boneshatter"]);
  assert.equal(at5.passives.length, 2);
  assert.deepEqual(at5.nextPassives, []);
  assert.deepEqual(viewAt(build, 10).nextPassives, [{ level: 12, count: 1 }, { level: 14, count: 1 }]);
  assert.deepEqual(at5.slots.map((s) => s.slot.name), ["Body armour", "Flask"]);
  assert.deepEqual(at5.laterSlots.map((s) => s.slot.name), ["Weapon"]);

  const at50 = viewAt(build, 50);
  assert.deepEqual(at50.skills.map((r) => r.skill.name), ["Boneshatter", "Warcry"]);
  assert.deepEqual(at50.droppedSkills.map((r) => r.skill.name), ["Earthquake"]);
  assert.equal(at50.passives.length, 3);
  assert.equal(at50.weaponSetPassives, 1);

  assert.deepEqual(progress(at5, ["skill:0", "support:0:0", "slot:9"]), { done: 2, total: 5 });
});

test("library keeps builds, levels and ticks", () => {
  let lib = addBuild(emptyLibrary(), SAMPLE, "titan.build", 1, "a");
  assert.equal(lib.current, "a");
  lib = updateBuild(lib, "a", { level: 33, done: toggleDone(lib.builds[0], "skill:1"), file: "ignored" });
  // The same file again keeps the saved copy and its progress.
  lib = addBuild(lib, SAMPLE, "again.build", 2, "b");
  assert.equal(lib.builds.length, 1);
  assert.equal(lib.builds[0].level, 33);
  assert.deepEqual(lib.builds[0].done, ["skill:1"]);
  assert.equal(lib.builds[0].file, SAMPLE);

  const restored = loadLibrary(JSON.stringify({ ...lib, builds: [...lib.builds, { id: "bad", file: "{}" }] }));
  assert.equal(restored.builds.length, 1);
  assert.equal(restored.current, "a");
  assert.deepEqual(loadLibrary("garbage"), emptyLibrary());
  assert.deepEqual(removeBuild(lib, "a"), emptyLibrary());
  assert.throws(() => addBuild(lib, "nope", "x", 3, "c"), /not JSON/);
});

test("guide links", () => {
  assert.equal(checkGuideLink("").error, "");
  assert.equal(checkGuideLink(" https://mobalytics.gg/poe-2/builds/x ").url, "https://mobalytics.gg/poe-2/builds/x");
  assert.equal(checkGuideLink("https://maxroll.gg/poe2/build-guides/x").error, "");
  assert.equal(checkGuideLink("https://www.maxroll.gg/poe2/x").error, "");
  assert.match(checkGuideLink("http://maxroll.gg/x").error, /https/);
  assert.match(checkGuideLink("https://evil.example/x").error, /Only guide pages/);
  assert.match(checkGuideLink("https://user@maxroll.gg/x").error, /hides/);
  assert.match(checkGuideLink("maxroll.gg").error, /not a link/);
});
