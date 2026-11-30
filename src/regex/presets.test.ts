import assert from "node:assert/strict";
import { test } from "node:test";
import {
  deletePreset,
  groupPresets,
  knownChoices,
  savePreset,
  type Preset,
} from "./presets.ts";

const preset = (name: string, item = "waystones", search = '"!fir"'): Preset => ({
  name,
  item,
  choices: { MapMonsterFireDamage: "avoid" },
  wantAll: false,
  search,
});

test("saving adds a new preset at the end", () => {
  const list = savePreset([preset("A")], preset("B"));
  assert.deepEqual(
    list.map((p) => p.name),
    ["A", "B"],
  );
});

test("saving under an existing name replaces it in place, ignoring case", () => {
  const list = savePreset([preset("A"), preset("B")], preset("a", "waystones", '"x"'));
  assert.deepEqual(
    list.map((p) => [p.name, p.search]),
    [
      ["a", '"x"'],
      ["B", '"!fir"'],
    ],
  );
});

test("the same name on another item is a different preset", () => {
  assert.equal(savePreset([preset("A")], preset("A", "tablets")).length, 2);
});

test("deleting removes only that preset", () => {
  const list = [preset("A"), preset("B")];
  assert.deepEqual(
    deletePreset(list, list[0]).map((p) => p.name),
    ["B"],
  );
});

test("choices for modifiers that no longer exist are dropped and counted", () => {
  const old = { ...preset("A"), choices: { Gone: "want", MapMonsterFireDamage: "avoid" } } as Preset;
  assert.deepEqual(knownChoices(old, ["MapMonsterFireDamage"]), {
    choices: { MapMonsterFireDamage: "avoid" },
    dropped: 1,
  });
});

test("the overlay list groups presets by builder in a fixed order, names sorted", () => {
  const groups = groupPresets([
    preset("vendor one", "vendor"),
    preset("b", "waystones"),
    preset("A", "waystones"),
    preset("relic", "relics"),
  ]);
  assert.deepEqual(
    groups.map((group) => [group.title, group.presets.map((p) => p.name)]),
    [
      ["Waystones", ["A", "b"]],
      ["Relics", ["relic"]],
      ["Vendor", ["vendor one"]],
    ],
  );
});

test("presets of an unknown builder are listed last, not dropped", () => {
  const groups = groupPresets([preset("x", "jewels"), preset("y", "tablets")]);
  assert.deepEqual(
    groups.map((group) => group.title),
    ["Tablets", "jewels"],
  );
});

test("no presets gives no groups", () => {
  assert.deepEqual(groupPresets([]), []);
});
