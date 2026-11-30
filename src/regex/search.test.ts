// Run with `npm test` (Node's own test runner; Node 24 runs TypeScript directly).
import assert from "node:assert/strict";
import { test } from "node:test";
import { searchItems } from "./items.ts";
import { buildSearch, leastShared, matches, MAX_LENGTH, shortestUnique } from "./search.ts";

test("pieces joined by .* match in order within one line", () => {
  assert.ok(matches("dds.*phy", "adds # to # physical damage"));
  assert.ok(!matches("phy.*dds", "adds # to # physical damage"));
  assert.ok(!matches("dds.*phy", "adds # to # fire damage"));
});

test("pairs are tried before a shared piece", () => {
  const found = leastShared(
    ["Adds # to # Physical Damage"],
    [],
    [["Adds # to # Fire Damage"], ["#% increased Physical Damage"]],
  );
  assert.deepEqual(found, { piece: "add.*phy", shared: [] });
});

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

test("falls back to the piece shared with the fewest other lines", () => {
  const found = leastShared(
    ["Monsters deal #% reduced Damage"],
    ["Item Class: Relics"],
    [["Rare Monsters deal #% reduced Damage"], ["Bosses deal #% reduced Damage"]],
  );
  assert.deepEqual(found, { piece: "mon", shared: [0] });
});

test("builds the search groups", () => {
  assert.equal(buildSearch({ avoid: [], want: [], wantAll: false }), "");
  assert.equal(buildSearch({ avoid: ["fir", "cold"], want: [], wantAll: false }), '"!fir|cold"');
  assert.equal(buildSearch({ avoid: [], want: ["a b", "cd"], wantAll: false }), '"a b|cd"');
  assert.equal(buildSearch({ avoid: [], want: ["a b", "cd"], wantAll: true }), '"a b" "cd"');
  assert.equal(buildSearch({ avoid: ["x"], want: ["y"], wantAll: true }), '"!x" "y"');
});

for (const item of searchItems) {
  test(`${item.title}: each piece matches its own modifier and only the listed others`, () => {
    for (const mod of item.mods) {
      const own = mod.effects.map((line) => line.toLowerCase());
      assert.ok(own.some((line) => matches(mod.token, line)), `${mod.id} own line`);
      for (const other of item.mods) {
        if (other === mod) continue;
        const lines = [...other.names, ...other.effects].map((line) => line.toLowerCase());
        const listed = mod.alsoMatches.includes(other.effects[0]);
        const found = lines.some((line) => matches(mod.token, line));
        assert.equal(found, listed, `${mod.id} "${mod.token}" vs ${other.id}`);
      }
    }
  });
}

test("all waystone and relic modifiers fit in one search", () => {
  for (const item of searchItems.filter((item) => item.id !== "tablets")) {
    const all = buildSearch({ avoid: item.mods.map((mod) => mod.token), want: [], wantAll: false });
    assert.ok(all.length <= MAX_LENGTH, `${item.title}: ${all.length} characters`);
  }
});
