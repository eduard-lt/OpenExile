// Run with `npm test` (Node's own test runner; Node 24 runs TypeScript directly).
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildSearch, MAX_LENGTH, shortestUnique } from "./search.ts";
import { waystoneMods } from "./waystone.ts";

test("finds the shortest piece missing from other lines", () => {
  const piece = shortestUnique(
    ["Monsters deal #% of Damage as Extra Fire"],
    ["Monsters deal #% of Damage as Extra Cold"],
  );
  assert.equal(piece, "fir");
});

test("never uses values, symbols or edge spaces", () => {
  const piece = shortestUnique(["+#% Monster Elemental Resistances"], ["#% Monster"]);
  assert.ok(piece);
  assert.match(piece, /^[a-z][a-z ]*[a-z]$/);
});

test("prefers a piece inside one word", () => {
  assert.equal(shortestUnique(["Extra Fire"], ["Extra Cold", "Fireball", "Ire"]), "a f");
  assert.equal(shortestUnique(["Extra Fire"], ["Extra Cold"]), "fir");
});

test("gives up when every piece appears elsewhere", () => {
  assert.equal(shortestUnique(["Pack size"], ["#% more Pack size"]), undefined);
});

test("builds the search groups", () => {
  assert.equal(buildSearch({ avoid: [], want: [], wantAll: false }), "");
  assert.equal(buildSearch({ avoid: ["fir", "cold"], want: [], wantAll: false }), '"!fir|cold"');
  assert.equal(buildSearch({ avoid: [], want: ["a b", "cd"], wantAll: false }), '"a b|cd"');
  assert.equal(buildSearch({ avoid: [], want: ["a b", "cd"], wantAll: true }), '"a b" "cd"');
  assert.equal(
    buildSearch({ avoid: ["x"], want: ["y"], wantAll: true }),
    '"!x" "y"',
  );
});

test("each waystone modifier gets a piece that matches only its own lines", () => {
  for (const mod of waystoneMods) {
    const own = mod.effects.map((line) => line.toLowerCase());
    assert.ok(own.some((line) => line.includes(mod.token)), `${mod.id} own line`);
    for (const other of waystoneMods) {
      if (other === mod) continue;
      const text = [...other.names, ...other.effects, ...other.bonuses].join("\n").toLowerCase();
      assert.ok(!text.includes(mod.token), `${mod.id} piece "${mod.token}" matches ${other.id}`);
    }
  }
});

test("all waystone modifiers fit in one search", () => {
  const all = buildSearch({ avoid: waystoneMods.map((mod) => mod.token), want: [], wantAll: false });
  assert.ok(all.length <= MAX_LENGTH, `${all.length} characters`);
});
