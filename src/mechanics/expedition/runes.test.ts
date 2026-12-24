import assert from "node:assert/strict";
import { test } from "node:test";
import { RUNES, sortRunes, TRAITS } from "./runes.ts";

const names = (runes: { name: string }[]) => runes.map((rune) => rune.name);

test("33 runes, each once, whatever is ticked", () => {
  assert.equal(new Set(names([...RUNES])).size, 33);
  const all = sortRunes(TRAITS.map((trait) => trait.id));
  assert.equal(all.early.length + all.fine.length + all.out.length, 33);
});

test("ticking a trait moves only the runes that hurt it", () => {
  assert.deepEqual(names(sortRunes([]).out), ["Electrocuting"]);
  assert.deepEqual(names(sortRunes(["leech"]).out), ["Bloodletting", "Electrocuting"]);
  assert.deepEqual(names(sortRunes(["melee"]).out), ["Volcanic", "Celestial", "Toxic", "Electrocuting"]);
  assert.equal(sortRunes(["melee"]).early.length, 6);
});

test("every trait does something", () => {
  for (const trait of TRAITS) assert.ok(sortRunes([trait.id]).out.length > 1, trait.label);
});
