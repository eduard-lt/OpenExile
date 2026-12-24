import assert from "node:assert/strict";
import { test } from "node:test";
import { armies, battlesFor, enemyTypes, field, firstTarget, isType, plan, stayHome, tipsFor, troopNamed, typesIn } from "./army.ts";
import { battles, castles, troops } from "./troops.ts";

const battle = (name: string) => battles.find((b) => b.name === name)!;
const names = (p: ReturnType<typeof plan>) => p.picks.map(({ troop }) => troop.name);

test("every troop is there once, and every battle names troops we know", () => {
  assert.equal(troops.length, 77);
  assert.equal(new Set(troops.map(({ name }) => name)).size, 77);
  assert.equal(battles.length, 22);
  for (const { name, enemies } of [...battles, ...castles]) {
    assert.ok(enemies.length, name);
    for (const [enemy] of enemies) assert.ok(troopNamed(enemy), `${name}: ${enemy}`);
  }
});

test("each army always gets two troops for each row, whatever is tapped", () => {
  for (const { id } of armies) {
    for (const types of [[], ...enemyTypes.map((t) => [t.id]), enemyTypes.map((t) => t.id)]) {
      const { front, back } = field(plan(types, id).picks);
      assert.equal(front.length, 4);
      assert.equal(back.length, 4);
      assert.equal(new Set(front.concat(back).map(({ troop }) => troop.name)).size, 4);
    }
  }
});

test("every type has an answer in every army", () => {
  for (const army of armies) {
    for (const type of enemyTypes) assert.deepEqual(plan([type.id], army.id).open, [], `${army.id} ${type.id}`);
  }
});

test("the double-damage troop comes first", () => {
  assert.equal(names(plan(["undead"], "karui"))[0], "Hedge Knight");
  assert.equal(names(plan(["huge"], "ezomyte"))[0], "Azak Spearfighter");
  assert.equal(names(plan(["light"], "maraketh"))[0], "Elephant Tortoise");
  assert.equal(names(plan(["human"], "maraketh"))[0], "Faridun Butcher");
});

test("the first battle asks only for troops from Act 1, and none it is about to free", () => {
  for (const pick of plan(typesIn(battle("Forest Outpost")), "campaign", battle("Forest Outpost")).picks) {
    assert.equal(pick.troop.act, 1);
  }
  const cemetery = battle("Crimson Cemetery");
  assert.ok(!names(plan(typesIn(cemetery), "campaign", cemetery)).includes("Gargoyle Demon"));
});

test("a troop the player doesn't have is replaced, and the enemy's vampires are never offered", () => {
  const all = names(plan(["undead"], "ezomyte"));
  const less = names(plan(["undead"], "ezomyte", undefined, [all[0]!]));
  assert.ok(!less.includes(all[0]!));
  assert.equal(less.length, 4);
  for (const { id } of armies) {
    for (const { troop } of plan(["human", "ranged"], id).picks) assert.notEqual(troop.army, "sanguar");
  }
});

test("a battle ticks its own types, its first target and who to leave at home", () => {
  assert.deepEqual(typesIn(battle("Serpent Clan Stronghold")), ["beast"]);
  assert.deepEqual(typesIn(castles.find(({ name }) => name === "Sanguar castle")!), ["undead", "ranged"]);
  assert.equal(firstTarget(battle("Twilight Watchtower"))?.name, "Twilight Order Priest");
  assert.deepEqual(stayHome(battle("Foreboding Village")), { tag: "Beasts", enemies: ["Cultist Archer"] });
  assert.equal(stayHome(battle("Forest Outpost")), undefined);
  assert.equal(battlesFor("karui"), castles);
});

test("open types give at most one line for all tags together", () => {
  assert.equal(tipsFor(["human", "light"]).length, 1);
  assert.equal(tipsFor([]).length, 0);
  assert.ok(isType(troopNamed("Gargoyle Demon")!, "hard"));
});
