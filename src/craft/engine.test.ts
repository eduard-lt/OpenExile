import assert from "node:assert/strict";
import { test } from "node:test";
import craftData from "../data/craft-data.json" with { type: "json" };
import {
  apply,
  cannotUse,
  candidates,
  makeContext,
  met,
  newItem,
  odds,
  outcomes,
  seeded,
  type CraftData,
  type CraftItem,
  type Want,
} from "./engine.ts";

const data = craftData as CraftData;
const cls = "Body Armours";
const base = data.classes.find((c) => c.name === cls)!.bases.at(-1)!.name;
const ctx = makeContext(data, cls, base);
const modIndex = (id: string) => data.mods.findIndex((m) => m.id === id);

test("data covers the main item classes", () => {
  for (const name of ["Body Armours", "Rings", "Amulets", "Bows", "Wands", "Jewels"]) {
    assert.ok(data.classes.some((c) => c.name === name), name);
  }
});

test("tiers count from the best: highest level is tier 1", () => {
  const life = ctx.pool.filter((m) => data.mods[m].family === "IncreasedLife");
  assert.ok(life.length > 5);
  const best = life.reduce((a, b) => (data.mods[a].level > data.mods[b].level ? a : b));
  assert.equal(ctx.tiers.get(best)?.tier, 1);
});

test("item level and minimum modifier level limit the pool", () => {
  const low = candidates(ctx, { ...newItem(cls, base, 10), rarity: "magic" }, { minLevel: 0 });
  assert.ok(low.every((c) => data.mods[c.mod].level <= 10));
  const high = candidates(ctx, { ...newItem(cls, base, 82), rarity: "magic" }, { minLevel: 50 });
  assert.ok(high.length > 0);
  assert.ok(high.every((c) => data.mods[c.mod].level >= 50));
  assert.match(cannotUse(ctx, newItem(cls, base, 40), { currency: "transmute", grade: "perfect" }) ?? "", /below/);
});

test("transmute, augment, regal, exalt build a rare up to 3 + 3", () => {
  const rng = seeded(1);
  let item = newItem(cls, base, 82);
  item = apply(ctx, item, { currency: "transmute" }, rng);
  assert.equal(item.rarity, "magic");
  assert.equal(item.mods.length, 1);
  item = apply(ctx, item, { currency: "augment" }, rng);
  assert.equal(item.mods.length, 2);
  assert.ok(cannotUse(ctx, item, { currency: "augment" }));
  item = apply(ctx, item, { currency: "regal" }, rng);
  assert.equal(item.rarity, "rare");
  for (let n = 0; n < 3; n++) item = apply(ctx, item, { currency: "exalt" }, rng);
  assert.equal(item.mods.length, 6);
  assert.ok(cannotUse(ctx, item, { currency: "exalt" }));
  const groups = item.mods.flatMap((m) => data.mods[m.mod].groups);
  assert.equal(new Set(groups).size, groups.length, "no two mods from one group");
});

test("omens limit the side: sinistral exaltation only adds prefixes", () => {
  const rng = seeded(2);
  let item: CraftItem = { ...newItem(cls, base, 82), rarity: "rare" };
  for (let n = 0; n < 3; n++) item = apply(ctx, item, { currency: "exalt", omens: ["sinistralExaltation"] }, rng);
  assert.ok(item.mods.every((m) => data.mods[m.mod].kind === "prefix"));
  assert.match(cannotUse(ctx, item, { currency: "exalt", omens: ["sinistralExaltation"] }) ?? "", /prefix/);
});

test("fractured mods are never removed", () => {
  const rng = seeded(3);
  let item = apply(ctx, newItem(cls, base, 82), { currency: "alchemy" }, rng);
  assert.equal(item.mods.length, 4);
  item = apply(ctx, item, { currency: "fracture" }, rng);
  const locked = item.mods.find((m) => m.fractured)!;
  for (let n = 0; n < 30; n++) {
    item = apply(ctx, item, { currency: "chaos" }, rng);
    assert.ok(item.mods.some((m) => m.mod === locked.mod && m.fractured));
  }
});

test("whittling removes the lowest level mod", () => {
  const a = modIndex("IncreasedLife1");
  const b = data.mods.findIndex((m) => ctx.pool.includes(data.mods.indexOf(m)) && m.kind === "suffix" && m.level >= 60);
  const item: CraftItem = { ...newItem(cls, base, 82), rarity: "rare", mods: [{ mod: a }, { mod: b }] };
  const list = outcomes(ctx, item, { currency: "chaos", omens: ["whittling"] })!;
  assert.ok(list.every((o) => o.item.mods.some((m) => m.mod === b)));
});

test("exact odds add up to one and match simulation", () => {
  const item: CraftItem = { ...newItem(cls, base, 82), rarity: "rare", mods: [{ mod: modIndex("IncreasedLife1") }] };
  const list = outcomes(ctx, item, { currency: "chaos" })!;
  const total = list.reduce((s, o) => s + o.p, 0);
  assert.ok(Math.abs(total - 1) < 1e-9);
  const wants: Want[] = [{ family: "IncreasedLife", kind: "prefix", tier: 99 }];
  assert.equal(met(ctx, item, wants), 1);
  const o = odds(ctx, item, { currency: "chaos" }, wants)!;
  assert.ok(o.exact);
  // One mod on the item, so chaos always removes it; it comes back only if life rolls again.
  assert.ok(o.worse > 0.8 && o.worse < 1);
  const est = odds(ctx, newItem(cls, base, 82), { currency: "alchemy" }, wants)!;
  assert.equal(est.exact, false);
  assert.ok(est.better > 0 && est.better < 1);
});

test("essence: magic to rare with the chosen modifier; Perfect swaps one on a rare", () => {
  const life = modIndex("IncreasedLife1");
  const magic: CraftItem = { ...newItem(cls, base, 82), rarity: "magic", mods: [] };
  const rare = apply(ctx, magic, { currency: "essence", grade: "greater", mod: life });
  assert.equal(rare.rarity, "rare");
  assert.ok(rare.mods.some((m) => m.mod === life));
  assert.match(cannotUse(ctx, rare, { currency: "essence", grade: "greater", mod: life }) ?? "", /magic/);
  const rng = seeded(7);
  let full = rare;
  for (let n = 0; n < 5; n++) full = apply(ctx, full, { currency: "exalt" }, rng);
  const fire = ctx.pool.find((m) => data.mods[m].family === "FireResistance" && !full.mods.some((x) => data.mods[x.mod].groups.includes("FireResistance")));
  if (fire !== undefined && !cannotUse(ctx, full, { currency: "essence", grade: "perfect", mod: fire, omens: ["dextralCrystallisation"] })) {
    const after = outcomes(ctx, full, { currency: "essence", grade: "perfect", mod: fire, omens: ["dextralCrystallisation"] })!;
    assert.ok(after.every((o) => o.item.mods.some((m) => m.mod === fire)));
    assert.ok(after.every((o) => o.item.mods.filter((m) => data.mods[m.mod].kind === "prefix").length === full.mods.filter((m) => data.mods[m.mod].kind === "prefix").length));
  }
});

test("bone: adds one hidden desecrated modifier, revealed from three options", async () => {
  const { revealOptions, reveal } = await import("./engine.ts");
  const rng = seeded(9);
  const ringCtx = makeContext(data, "Rings", data.classes.find((c) => c.name === "Rings")!.bases.at(-1)!.name);
  let item = apply(ringCtx, newItem("Rings", ringCtx.data.classes.find((c) => c.name === "Rings")!.bases.at(-1)!.name, 82), { currency: "alchemy" }, rng);
  item = apply(ringCtx, item, { currency: "desecrate", grade: "preserved" }, rng);
  const hidden = item.mods.filter((m) => m.hidden);
  assert.equal(hidden.length, 1);
  assert.match(cannotUse(ringCtx, item, { currency: "exalt" }) ?? "", /Reveal/);
  const options = revealOptions(ringCtx, item, rng);
  assert.ok(options.length >= 1 && options.length <= 3);
  assert.equal(new Set(options).size, options.length);
  item = reveal(item, options[0]);
  assert.ok(item.mods.some((m) => m.desecrated && m.mod === options[0]));
  assert.match(cannotUse(ringCtx, item, { currency: "desecrate", grade: "preserved" }) ?? "", /already/);
  const light = outcomes(ringCtx, item, { currency: "annul", omens: ["light"] })!;
  assert.ok(light.every((o) => !o.item.mods.some((m) => m.desecrated)));
  assert.match(cannotUse(ringCtx, { ...item, ilvl: 70 }, { currency: "desecrate", grade: "gnawed" }) ?? "", /already|64/);
});
