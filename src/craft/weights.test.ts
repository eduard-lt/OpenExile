import assert from "node:assert/strict";
import { test } from "node:test";
import craftData from "../data/craft-data.json" with { type: "json" };
import { apply, applyKnown, candidates, makeContext, newItem, seeded, type CraftData, type CraftItem } from "./engine.ts";
import { countsFile, estimate, readCountsFile, recordOf, shippedSources } from "./weights.ts";

const data = craftData as CraftData;
const cls = "Body Armours";
const base = data.classes.find((c) => c.name === cls)!.bases.at(-1)!.name;

test("recorded crafts give back the weights that made them", () => {
  // Pretend the game's real weights: life mods are 10 times as common as anything else.
  const truth: Record<string, number> = {};
  for (const m of data.mods) if (m.family === "IncreasedLife") truth[m.id] = 10;
  const game = makeContext(data, cls, base, truth);
  const plain = makeContext(data, cls, base);
  const rng = seeded(4);
  const records = [];
  for (let n = 0; n < 1500; n++) {
    const item: CraftItem = { ...newItem(cls, base, 82), rarity: "rare", mods: [] };
    const rolled = apply(game, item, { currency: "exalt" }, rng);
    records.push(recordOf(plain, item, { currency: "exalt" }, rolled.mods[0].mod));
  }
  const est = estimate(data, records);
  assert.equal(est.used, 1500);
  const life = data.mods.filter((m) => m.family === "IncreasedLife" && est.weights[m.id]).map((m) => est.weights[m.id]);
  const other = Object.entries(est.weights)
    .filter(([id]) => !id.startsWith("IncreasedLife"))
    .map(([, w]) => w);
  const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
  const ratio = mean(life) / mean(other);
  assert.ok(ratio > 6 && ratio < 15, `life weight ratio ${ratio}`);
});

test("chaos records use the candidates left after the removal", () => {
  const ctx = makeContext(data, cls, base);
  const rng = seeded(5);
  let item = apply(ctx, newItem(cls, base, 82), { currency: "alchemy" }, rng);
  const removed = item.mods[0].mod;
  const before = { ...item, mods: item.mods.slice(1) };
  const added = candidates(ctx, before, { minLevel: 0 })[0].mod;
  const next = applyKnown(ctx, item, { currency: "chaos" }, added, removed);
  assert.ok(next.mods.some((m) => m.mod === added) && !next.mods.some((m) => m.mod === removed));
  const record = recordOf(ctx, item, { currency: "chaos" }, added, removed);
  item = next;
  assert.equal(estimate(data, [record]).used, 1);
  assert.throws(() => applyKnown(ctx, item, { currency: "exalt", omens: ["greaterExaltation"] }, added));
});

test("records files round-trip and shipped sources get a fallback", () => {
  const text = JSON.stringify(countsFile("1.0.0.5", []));
  assert.deepEqual(readCountsFile(text), []);
  assert.match(String(readCountsFile("{}")), /not an OpenExile/);
  const [s] = shippedSources({ sources: [{ id: "x", name: "X", weights: { a: 1000, b: 250, c: 500 } }] });
  assert.equal(s.fallback, 500);
  assert.equal(shippedSources({ sources: [{ id: "y", name: "Y", weights: {} }] }).length, 0);
});
