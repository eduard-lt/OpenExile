import assert from "node:assert/strict";
import { test } from "node:test";
import { brokenText, freeBranchName, gainText, makeGoal, pathText, planNote, respecNote, swapNote } from "./explore.ts";

test("limits come from the build's current stats", () => {
  const now = { FireResist: 75, ColdResist: 60.4, LightningResist: 80, Life: 4210.7 };
  assert.deepEqual(makeGoal("CombinedDPS", { keepResists: true, keepLife: true }, now), {
    stat: "CombinedDPS",
    limits: [
      { stat: "FireResist", min: 75 },
      { stat: "ColdResist", min: 60 },
      { stat: "LightningResist", min: 75 },
      { stat: "Life", min: 4210 },
    ],
  });
  assert.deepEqual(makeGoal("Life", { keepResists: false, keepLife: false }, now), { stat: "Life", limits: [] });
  assert.deepEqual(makeGoal("Life", { keepResists: false, keepLife: true }, {}).limits, []);
});

test("results are worded", () => {
  assert.equal(gainText(50, 200), "+25.0%");
  assert.equal(gainText(-3, 200), "−1.5%");
  assert.equal(gainText(0, 200), "no change");
  assert.equal(gainText(12.3, 0), "+12");
  assert.equal(brokenText([]), "");
  assert.equal(brokenText(["Life"]), "lowers life below your limit");
  assert.equal(brokenText(["FireResist", "ColdResist", "Life"]), "lowers fire resistance, cold resistance and life below your limit");
  assert.equal(pathText(["Raw Power"]), "Raw Power");
  assert.equal(pathText(["Spell Damage", "Spell Damage", "Raw Power"]), "Spell Damage, Spell Damage → Raw Power");
  const picks = [
    { id: 1, name: "Raw Power", path: ["Spell Damage", "Raw Power"], cost: 2, gain: 30, value: 130, broken: [] },
    { id: 2, name: "Spell Damage", path: ["Spell Damage"], cost: 1, gain: 10, value: 140, broken: [] },
  ];
  assert.equal(planNote("Damage of the main skill", picks, 100), "Explorer: 3 points for damage of the main skill (+40.0%): Raw Power, Spell Damage");
  assert.equal(planNote("Life", picks.slice(1), 100, true), "Explorer: 1 ascendancy point for life (+10.0%): Spell Damage");
  assert.equal(
    respecNote("Toughness", [{ id: 9, name: "Cast Speed", passives: ["Cast Speed"], cost: 1, loss: 2 }], picks.slice(1), 100, 125),
    "Explorer: moved 1 point for toughness (+25.0%): out Cast Speed; in Spell Damage",
  );
  assert.equal(
    swapNote({ group: 1, slot: 2, from: "Brutality I", to: "Sandstorm", gemId: "x", value: 0, gain: 5, broken: [] }, 50),
    "Explorer: Sandstorm instead of Brutality I (+10.0%)",
  );
});

test("explorer branches get free names", () => {
  assert.equal(freeBranchName(["main"]), "explorer");
  assert.equal(freeBranchName(["main", "Explorer", "explorer 2"]), "explorer 3");
});
