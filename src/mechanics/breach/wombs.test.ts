import assert from "node:assert/strict";
import { test } from "node:test";
import { glyphs } from "../glyphs.ts";
import { byPrice, LEVELS, MADE, verdict, WOMBS } from "./wombs.ts";

const goal = (womb: string, id: string) => WOMBS.find((one) => one.id === womb)!.goals.find((one) => one.id === id)!;

test("every Wombgift has a picture, and every goal says what comes out", () => {
  for (const womb of WOMBS) {
    assert.ok(womb.glyph in glyphs, womb.id);
    for (const one of womb.goals) {
      assert.ok(one.result || one.makes?.length, `${womb.id} ${one.id}`);
      assert.ok(womb.id === "revelatory" || one.passives.length, `${womb.id} ${one.id}`);
    }
  }
});

test("the level only matters where a goal needs one", () => {
  for (const { id } of LEVELS) assert.ok(verdict(goal("lavish", "catalysts"), id).grow);
  const at = (womb: string, id: string) => LEVELS.map((one) => verdict(goal(womb, id), one.id).grow);
  assert.deepEqual(at("signet", "caster"), [false, false, true]);
  assert.deepEqual(at("banded", "minion"), [false, true, true]);
});

test("dearest first, unpriced last", () => {
  const prices = new Map([["Tul's Catalyst", 2], ["Flesh Catalyst", 9]]);
  const list = byPrice(goal("lavish", "catalysts"), prices);
  assert.equal(list.length, 13);
  assert.deepEqual(list.slice(0, 2).map((one) => one.item), ["Flesh Catalyst", "Tul's Catalyst"]);
  assert.equal(list[12].price, undefined);
});

test("every item a goal can make gets a price look-up, once", () => {
  for (const name of ["Divine Orb", "Flesh Catalyst", "Breachlord Sac", "Essence of the Breach", "Altered Collarbone", "Breachstone"]) {
    assert.equal(MADE.filter((one) => one === name).length, 1, name);
  }
  assert.equal(MADE.filter((one) => one === "Breach Splinter").length, 1, "made by two goals");
});
