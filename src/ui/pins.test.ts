import assert from "node:assert/strict";
import test from "node:test";
import { isPinned, parseIds, toggled, togglePin } from "./pins.ts";

test("a saved pin list survives odd or broken data", () => {
  assert.deepEqual(parseIds('["mechanics/abyss","mechanics/ritual"]'), ["mechanics/abyss", "mechanics/ritual"]);
  assert.deepEqual(parseIds('["mechanics/abyss",3,null,"mechanics/abyss"]'), ["mechanics/abyss"]);
  assert.deepEqual(parseIds("{}"), []);
  assert.deepEqual(parseIds("[broken"), []);
  assert.deepEqual(parseIds(null), []);
});

test("pinning twice takes the pin off again", () => {
  assert.deepEqual(toggled(["a"], "b"), ["a", "b"]);
  assert.deepEqual(toggled(["a", "b"], "a"), ["b"]);
  // Works without storage too, for this run.
  togglePin("mechanics/breach");
  assert.equal(isPinned("mechanics/breach"), true);
  togglePin("mechanics/breach");
  assert.equal(isPinned("mechanics/breach"), false);
});
