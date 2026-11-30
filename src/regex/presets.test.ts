import assert from "node:assert/strict";
import { test } from "node:test";
import { deletePreset, knownChoices, savePreset, type Preset } from "./presets.ts";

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
