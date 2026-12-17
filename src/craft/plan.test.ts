import assert from "node:assert/strict";
import { test } from "node:test";
import craftData from "../data/craft-data.json" with { type: "json" };
import { makeContext, newItem, type CraftData, type Want } from "./engine.ts";
import { runPlan } from "./plan.ts";

const data = craftData as CraftData;
const cls = "Body Armours";
const base = data.classes.find((c) => c.name === cls)!.bases.at(-1)!.name;
const ctx = makeContext(data, cls, base);
const wants: Want[] = [{ family: "IncreasedLife", kind: "prefix", tier: 99 }];

test("a transmute then augment plan uses each orb once and sometimes hits", () => {
  const r = runPlan(ctx, newItem(cls, base, 82), [
    { action: { currency: "transmute" }, repeat: "once", max: 1 },
    { action: { currency: "augment" }, repeat: "once", max: 1 },
  ], wants, 500);
  assert.equal(r.steps[0].uses, 1);
  assert.ok(r.steps[1].uses <= 1);
  assert.ok(r.success > 0 && r.success < 1);
});

test("repeating chaos until it hits raises the success rate", () => {
  const start = { ...newItem(cls, base, 82), rarity: "rare" as const, mods: [] };
  const fill = { action: { currency: "exalt" as const }, repeat: "once" as const, max: 1 };
  const once = runPlan(ctx, start, [fill, fill, fill, { action: { currency: "chaos" }, repeat: "once", max: 1 }], wants, 400);
  const many = runPlan(ctx, start, [fill, fill, fill, { action: { currency: "chaos" }, repeat: "untilDone", max: 50 }], wants, 400);
  assert.ok(many.success > once.success);
  assert.ok(many.steps[3].uses > 1);
});
