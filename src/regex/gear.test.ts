import assert from "node:assert/strict";
import { test } from "node:test";
import gearData from "../data/gear-lines.json" with { type: "json" };
import { atLeast, GEAR_STATS, gearPattern, gearPieces } from "./gear.ts";

/** The game's search is case-insensitive and its patterns read like JavaScript ones. */
const finds = (pattern: string, line: string) => new RegExp(pattern, "i").test(line);

/** A line as the advanced item description shows it: "+25(20-30)% to Fire Resistance". */
const show = (template: string, value: number, low: number, high: number) =>
  template.replace("#", `${value}(${low}-${high})`).replace(/#/g, "7");

test("every gear stat uses lines that exist in the game data", () => {
  for (const stat of GEAR_STATS) {
    for (const line of stat.lines) assert.ok(gearData.lines.includes(line), `${stat.id}: ${line}`);
  }
});

test("each gear stat finds its own lines and only the listed others", () => {
  for (const stat of GEAR_STATS) {
    const pattern = gearPattern(stat);
    const { alsoMatches } = gearPieces[stat.id];
    for (const line of gearData.lines) {
      const expected = stat.lines.includes(line) || alsoMatches.includes(line);
      assert.equal(finds(pattern, show(line, 12, 10, 15)), expected, `${stat.id} "${pattern}": ${line}`);
    }
  }
});

test("atLeast matches whole numbers from n upward", () => {
  for (const n of [1, 5, 9, 10, 19, 25, 50, 99, 100, 101, 150, 999]) {
    const pattern = new RegExp(`^(${atLeast(n)})$`);
    for (let value = 0; value <= 1200; value++) {
      // Shorter numbers must not match; longer ones match through their last digits.
      const whole = pattern.test(String(value));
      const last = new RegExp(`(${atLeast(n)})$`).test(String(value));
      if (String(value).length <= String(n).length) assert.equal(whole, value >= n, `${n}: ${value}`);
      else assert.ok(last, `${n}: ${value}`);
    }
  }
});

test("a minimum reads the rolled value, never the roll range", () => {
  const minimumStats = GEAR_STATS.filter((stat) => stat.minimum);
  for (const stat of minimumStats) {
    const line = stat.lines[0];
    for (const minimum of [5, 25, 40, 100]) {
      const pattern = gearPattern(stat, minimum);
      for (const value of [minimum - 1, minimum, minimum + 3, minimum * 3]) {
        // Ranges on both sides of the minimum, to catch a pattern reading the range.
        for (const [low, high] of [
          [1, 2],
          [minimum + 5, minimum + 50],
        ]) {
          const text = show(line, value, low, high);
          assert.equal(finds(pattern, text), value >= minimum, `${stat.id} ≥${minimum} "${pattern}": ${text}`);
        }
      }
    }
  }
});

test("a minimum also works on lines without a roll range", () => {
  const life = GEAR_STATS.find((stat) => stat.id === "life")!;
  assert.ok(finds(gearPattern(life, 40), "+45 to maximum Life"));
  assert.ok(!finds(gearPattern(life, 40), "+35 to maximum Life"));
});
