import assert from "node:assert/strict";
import { test } from "node:test";
import craftData from "../data/craft-data.json" with { type: "json" };
import type { CraftData } from "./engine.ts";
import { pasteItem } from "./paste.ts";

const data = craftData as CraftData;
const base = data.classes.find((c) => c.name === "Body Armours")!.bases.at(-1)!.name;
const life = data.mods.find((m) => m.id === "IncreasedLife5")!;
const res = data.mods.find((m) => m.id === "LightningResist5")!;

const text = `Item Class: Body Armours
Rarity: Rare
Doom Shell
${base}
--------
Armour: 500
--------
Item Level: 81
--------
{ Prefix Modifier "${life.name}" (Tier: 7) — Life }
+60(55-64) to maximum Life (fractured)
{ Suffix Modifier "${res.name}" — Elemental, Lightning, Resistance }
+23(21-25)% to Lightning Resistance
{ Prefix Modifier "Nonsense" (Tier: 1) }
+1 to nothing`;

test("pasting an advanced copy rebuilds the item", () => {
  const out = pasteItem(data, text);
  assert.equal(typeof out, "object");
  if (typeof out === "string") return;
  assert.equal(out.item.base, base);
  assert.equal(out.item.rarity, "rare");
  assert.equal(out.item.ilvl, 81);
  assert.equal(out.item.mods.length, 2);
  assert.ok(out.item.mods[0].fractured);
  assert.equal(data.mods[out.item.mods[1].mod].name, res.name);
  assert.deepEqual(out.unknown, ['Prefix "Nonsense" (Tier 1)']);
});

test("a plain copy or another item class gets a helpful message", () => {
  assert.match(String(pasteItem(data, "hello")), /Ctrl\+Alt\+C/);
  assert.match(String(pasteItem(data, "Item Class: Body Armours\nRarity: Rare\nX\n" + base + "\n--------\nItem Level: 80\n--------\n+5 to Life")), /advanced/);
  assert.match(String(pasteItem(data, "Item Class: Stackable Currency\nRarity: Currency\nChaos Orb")), /does not cover/);
});
