import assert from "node:assert/strict";
import { test } from "node:test";
import { checkItem, shape } from "./item-verdict.ts";
import type { Choice, Preset } from "./presets.ts";
import relics from "../data/relic-mods.json" with { type: "json" };
import tablets from "../data/tablet-mods.json" with { type: "json" };
import waystones from "../data/waystone-mods.json" with { type: "json" };

const waystone = (...mods: string[]) =>
  [
    "Item Class: Waystones", "Rarity: Rare", "Grim Route", "Waystone (Tier 15)", "--------",
    "Waystone Tier: 15", "Monster Pack Size: +12% (augmented)", "--------", "Item Level: 79", "--------",
    ...mods, "--------",
    "Can be used in a Map Device, allowing you to enter a Map. Waystones can only be used once.",
  ].join("\r\n");

const preset = (name: string, choices: Record<string, Choice>, wantAll = false, item = "waystones"): Preset => ({
  name, item, choices, wantAll, search: "",
});

const DAMAGE = "24% increased Monster Damage";
const LIFE = "30% more Monster Life";
const wants = { MapMonsterDamageIncrease: "want" } as const;
const avoids = { MapMonsterDamageIncrease: "avoid" } as const;
const lifeId = waystones.families.find((f) => f.effects.includes("#% more Monster Life"))!.id;
const outcome = (raw: string, ...presets: Preset[]) => checkItem(raw, presets)!.verdicts.map((v) => v.outcome);

test("an avoided modifier is named with its roll", () => {
  const [verdict] = checkItem(waystone(DAMAGE, LIFE), [preset("Safe", avoids)])!.verdicts;
  assert.deepEqual(verdict, { name: "Safe", outcome: "avoid", reason: `Has ${DAMAGE}` });
});

test("fits when nothing is avoided and a wanted one is there", () => {
  assert.deepEqual(outcome(waystone(LIFE), preset("Safe", avoids)), ["fits"]);
  assert.deepEqual(outcome(waystone(DAMAGE), preset("Juicy", wants)), ["fits"]);
  assert.deepEqual(outcome(waystone(LIFE), preset("Juicy", wants)), ["missing"]);
});

test("all wanted or any wanted, as saved", () => {
  const both = { ...wants, [lifeId]: "want" as const };
  assert.deepEqual(outcome(waystone(LIFE), preset("Any", both)), ["fits"]);
  assert.deepEqual(outcome(waystone(LIFE), preset("All", both, true)), ["missing"]);
  assert.deepEqual(outcome(waystone(LIFE, DAMAGE), preset("All", both, true)), ["fits"]);
});

test("never a fit when something could not be read", () => {
  assert.deepEqual(outcome(waystone("Unidentified"), preset("Safe", avoids)), ["unsure"]);
  assert.deepEqual(outcome(waystone("Monsters explode for 40% of Life"), preset("Safe", avoids)), ["unsure"]);
  assert.deepEqual(outcome(waystone(LIFE), preset("Old", { GoneFromTheGame: "avoid" })), ["unsure"]);
  // What is known to be bad stays bad.
  assert.deepEqual(outcome(waystone(DAMAGE, "Monsters explode for 40% of Life"), preset("Safe", avoids)), ["avoid"]);
});

test("an unknown modifier without a number is not a fit either", () => {
  const safe = preset("Safe", avoids);
  // Beside a known modifier, and as the only modifier.
  assert.deepEqual(outcome(waystone(LIFE, "Monsters are Hexproof"), safe), ["unsure"]);
  assert.deepEqual(outcome(waystone("Monsters are Hexproof"), safe), ["unsure"]);
});

test("an unknown desecrated, fractured or crafted modifier is not a fit", () => {
  for (const tag of ["desecrated", "fractured", "crafted"]) {
    assert.deepEqual(outcome(waystone(LIFE, `Monsters explode for 40% of Life (${tag})`), preset("Safe", avoids)), ["unsure"]);
    assert.deepEqual(outcome(waystone(`${DAMAGE} (${tag})`), preset("Safe", avoids)), ["avoid"]);
  }
});

test("descriptions, built-in lines and states are no unknown modifiers", () => {
  const raw = waystone(LIFE).replace("Item Level: 79", "Item Level: 79\r\n--------\r\nPlayers in Area are 20% Delirious (enchant)");
  assert.deepEqual(outcome(`${raw}\r\n--------\r\nCorrupted\r\n--------\r\nNote: ~b/o 5 exalted`, preset("Safe", avoids)), ["fits"]);
  // A white waystone has no modifiers at all.
  const white = ["Item Class: Waystones", "Rarity: Normal", "Waystone (Tier 15)", "--------", "Waystone Tier: 15", "--------",
    "Item Level: 79", "--------", "Can be used in a Map Device, allowing you to enter a Map."].join("\n");
  assert.deepEqual(outcome(white, preset("Safe", avoids)), ["fits"]);
});

test("one or several of something is the same modifier", () => {
  const tablet = (mod: string) =>
    ["Item Class: Tablet", "Rarity: Magic", "Breach Tablet", "--------", "Item Level: 79", "--------", mod, "--------",
      "Can be used in a Map Device."].join("\n");
  const exile = preset("Exiles", { TowerAdditionalExile: "want" }, false, "tablets");
  assert.deepEqual(outcome(tablet("Map is inhabited by an additional Rogue Exile"), exile), ["fits"]);
  assert.deepEqual(outcome(tablet("Map is inhabited by 2 additional Rogue Exiles"), exile), ["fits"]);
  // Two modifiers differ only in the plural here, so each keeps its own text.
  const shrines = preset("Shrines", { TowerMapBossAdditionalShrine: "want" }, false, "tablets");
  assert.deepEqual(outcome(tablet("Map contains 2 additional Shrines"), shrines), ["fits"]);
  assert.deepEqual(outcome(tablet("Map contains an additional Shrine"), shrines), ["missing"]);
});

test("what fits comes first", () => {
  assert.deepEqual(outcome(waystone(DAMAGE), preset("Safe", avoids), preset("Juicy", wants)), ["fits", "avoid"]);
});

test("only searches for this kind of item, and only these kinds of item", () => {
  assert.deepEqual(outcome(waystone(DAMAGE), preset("Relic", wants, false, "relics")), []);
  assert.equal(checkItem("Item Class: Rings\nRarity: Rare\nDoom Loop\nGold Ring", [preset("Safe", avoids)]), null);
});

test("roll ranges, signs and a roll of one read the same", () => {
  assert.equal(shape("24(20-30)% increased Monster Damage"), shape("#% increased Monster Damage"));
  assert.equal(shape("-12% maximum Player Resistances"), shape("-#% maximum Player Resistances"));
  assert.equal(shape("Map contains an additional Shrine"), shape("Map contains # additional Shrine"));
});

test("no two modifiers of one kind look the same", () => {
  for (const data of [waystones, tablets, relics]) {
    const owner = new Map<string, string>();
    for (const family of data.families) {
      for (const effect of family.effects) {
        assert.equal(owner.get(shape(effect)) ?? family.id, family.id, effect);
        owner.set(shape(effect), family.id);
      }
    }
  }
});
