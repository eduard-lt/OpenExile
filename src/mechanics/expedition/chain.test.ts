import assert from "node:assert/strict";
import { test } from "node:test";
import { CHARGES, DETONATOR, distance, FLAGS, GOOD_CHAIN, MISTAKE_CHAIN, place, REACH, reachable, run, type Point } from "./chain.ts";

test("both shown chains use every explosive and stay within reach", () => {
  for (const chain of [GOOD_CHAIN, MISTAKE_CHAIN]) {
    assert.equal(chain.length, CHARGES);
    chain.forEach((charge, i) => assert.ok(distance(charge, chain[i - 1] ?? DETONATOR) <= REACH, `charge ${i + 1}`));
  }
});

test("the good chain gives every flag the good rune and none the bad one, reward last", () => {
  const result = run(GOOD_CHAIN);
  assert.deepEqual([result.good, result.bad], [FLAGS, 0]);
  assert.equal(result.markers.find((marker) => marker.kind === "bad")!.blast, -1);
  assert.equal(result.markers.find((marker) => marker.kind === "reward")!.blast, CHARGES - 1);
});

test("the mistake gives no flag the good rune and the last three the bad one", () => {
  const result = run(MISTAKE_CHAIN);
  assert.deepEqual([result.good, result.bad], [0, 3]);
  assert.ok(result.markers.filter((marker) => marker.kind === "flag").every((marker) => marker.blast >= 0));
});

test("a rune does not reach monsters in its own blast or earlier ones", () => {
  // Charge 1 digs up flag 1, charge 2 the good Remnant.
  const result = run([[150, 222], [140, 130]]);
  assert.equal(result.good, 0);
  assert.equal(run([]).good, 0);
});

test("a click too far away lands on the ring; an eighth explosive is refused", () => {
  const far = reachable([], [600, 180]);
  assert.ok(Math.abs(distance(DETONATOR, far) - REACH) < 1e-9);
  assert.deepEqual(reachable([], DETONATOR), DETONATOR);
  let chain: Point[] = [];
  for (let i = 0; i < 9; i++) chain = place(chain, [600, 180]);
  assert.equal(chain.length, CHARGES);
});
