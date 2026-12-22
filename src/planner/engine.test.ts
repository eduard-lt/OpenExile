import assert from "node:assert/strict";
import { test } from "node:test";
import { buildLine, progressShare, progressText, statRows } from "./engine.ts";

test("progress text words each stage", () => {
  assert.equal(progressText({ stage: "download", done: 25, total: 1487, bytes: 3_250_000 }), "Downloading: 25 of 1,487 files (3.3 MB)");
  assert.equal(progressText({ stage: "download", done: 0, total: 0, bytes: 0 }), "Nothing new to download.");
  assert.equal(progressText(null), "");
});

test("progress share for the bar", () => {
  assert.equal(progressShare({ stage: "download", done: 50, total: 200, bytes: 0 }), 0.25);
  assert.equal(progressShare({ stage: "test", done: 0, total: 1, bytes: 0 }), 1);
  assert.equal(progressShare({ stage: "download", done: 0, total: 0, bytes: 0 }), null);
});

test("stats are formatted, ordered, unknown ones skipped", () => {
  const rows = statRows({ FireResist: -50.4, Life: 1234.6, Unknown: 3, CombinedDPS: 0.27, Mana: Number.NaN });
  assert.deepEqual(rows, [
    { label: "Life", value: "1,235" },
    { label: "Fire resistance", value: "-50%" },
    { label: "Damage per second (main skill)", value: "0.3" },
  ]);
  assert.equal(statRows({ CombinedDPS: 123456.7 })[0].value, "123,457");
});

test("build line names class, ascendancy, level and points", () => {
  assert.equal(
    buildLine({ version: "0.26.0", class: "Witch", ascendancy: "Infernalist", level: 92, pointsUsed: 110, ascendancyPointsUsed: 8, nodes: [], stats: {} }),
    "Witch (Infernalist), level 92, 110 passive points, 8 ascendancy points",
  );
  assert.equal(buildLine({ version: "?", class: "Monk", level: 1, pointsUsed: 1, nodes: [], stats: {} }), "Monk, level 1, 1 passive point");
});
