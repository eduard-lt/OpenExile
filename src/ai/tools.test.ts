import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import craftData from "../data/craft-data.json" with { type: "json" };
import { mechanics } from "../mechanics/list.ts";
import { newConsole } from "../temple/architect.ts";
import { emptyBoard, saveBoard } from "../temple/board.ts";
import reading from "../temple/sample-reading.json" with { type: "json" };
import type { Saved } from "../temple/saved.ts";
import { craftOdds, findModifiers } from "./craft.ts";
import { getMechanic, HELPERS, listMechanics, mechanicHelper } from "./mechanics.ts";
import { NOBODY, currentPlayer, playerView } from "./player.ts";
import { namesOf, pricesView } from "./prices.ts";
import { templeNow, templeView } from "./temple.ts";
import { GAME_TOOLS } from "./tools.ts";

const data = craftData as unknown as Parameters<typeof craftOdds>[0];
const run = (mechanic: string, input: Record<string, unknown> = {}, player = NOBODY) =>
  // An AI only sees what JSON keeps.
  JSON.parse(JSON.stringify((mechanicHelper({ mechanic, input }, player) as { answer: unknown }).answer));

test("the AI is offered exactly the tools the app carries out", () => {
  const rust = readFileSync(new URL("../../src-tauri/src/mcp_protocol.rs", import.meta.url), "utf8");
  const offered = [...rust.slice(rust.indexOf("pub fn tools()"), rust.indexOf("pub fn tool_names()")).matchAll(/^ {12}"name": "(\w+)"/gm)].map((m) => m[1]);
  const lab = readFileSync(new URL("../lab/mcp-tools.ts", import.meta.url), "utf8");
  const table = lab.slice(lab.indexOf("const TOOLS:"), lab.indexOf("/**\n * Runs one tool"));
  const build = [...table.matchAll(/^ {2}(?:async )?(\w+)(?:,|:)/gm)].map((m) => m[1]);
  assert.ok(build.length >= 11, String(build));
  assert.deepEqual([...offered].sort(), [...Object.keys(GAME_TOOLS), ...build].sort());
});

test("every mechanic is there with facts, doubts and a source", () => {
  const listed = listMechanics().mechanics;
  assert.deepEqual(listed.map(({ id }) => id), mechanics.map(({ id }) => id));
  for (const { id, tool } of mechanics) {
    const one = JSON.parse(JSON.stringify(getMechanic({ mechanic: id })));
    assert.ok(one.do_this.length >= 2 && one.doubts.length && /Not tested/.test(one.source), id);
    assert.ok(Object.keys(one.details).length, `${id} has no details`);
    // A tab with a tool of its own must offer it to the AI too.
    if (tool && id !== "temple") assert.ok(HELPERS[id], `${id} needs a helper`);
    const size = JSON.stringify(one).length;
    assert.ok(size < 40_000, `${id} is ${size} characters`);
    assert.ok(!/"(glyph|art|colour)":/.test(JSON.stringify(one)), id);
  }
  assert.equal(getMechanic({ mechanic: "trial of chaos" }).id, "chaos");
  assert.throws(() => getMechanic({ mechanic: "harvest" }), /One of: expedition/);
});

test("every helper answers its own example", () => {
  for (const [id, helper] of Object.entries(HELPERS)) {
    const said = run(id, helper.example);
    assert.ok(said && Object.keys(said).length, id);
    assert.ok(Object.keys(helper.example).every((key) => key in helper.input), id);
    assert.throws(() => run(id, { nonsense: 1 }), /Unknown input nonsense/, id);
  }
  assert.throws(() => run("temple"), /get_temple/);
});

test("trials: the build and the run so far change the order", () => {
  const offer = ["Volatile Fiends", "Random Projectiles", "Chaotic Monsters"];
  const melee = run("chaos", { penalties: offer, build: ["melee"], taken: [] });
  assert.equal(melee.best_first[0].name, "Random Projectiles");
  assert.equal(melee.best_first.at(-1).name, "Volatile Fiends");
  const ticked = run("chaos", { penalties: offer }, { ...NOBODY, build: ["ranged"], chaosTaken: ["speed", "speed", "speed"] });
  assert.deepEqual([ticked.round, ticked.boss_round, ticked.build], [4, true, ["ranged"]]);
  assert.throws(() => run("chaos", { penalties: ["Drougt"] }), /Unknown penalties "Drougt"/);
  const water = run("sekhemas", { afflictions: ["Blunt Sword", "Spiked Exit"], boons: ["Ornate Dagger"] });
  assert.equal(water.best_first[0].name, "Blunt Sword");
});

test("abyss: lists the lords' modifiers, then says how to get one", () => {
  const list = run("abyss", { item: "Ring", item_level: 80, goal: "lord" });
  assert.ok(list.choices.length > 3);
  const said = run("abyss", { item: "Rings", item_level: 80, prefixes: 3, suffixes: 2, goal: "lord", modifier: list.choices[0].modifier });
  assert.equal(said.bone.name, "Preserved Collarbone");
  assert.ok(said.omens_before_the_bone.length);
  assert.throws(() => run("abyss", { item: "Ring", item_level: 60, goal: "lord" }), /these goals: any/);
});

test("keys, army, Tribute, passives", () => {
  const keys = run("bosses", {}, { ...NOBODY, bossKeys: { "Origin Spark": 1, "Breachlord Sac": 1 } });
  assert.deepEqual(keys.ready.map((one: { boss: string }) => one.boss), ["Xesht"]);
  assert.deepEqual(keys.begun[0].needs.map((one: { piece: string }) => one.piece), ["Origin Cradle"]);
  const army = run("conquerors", { battle: "Garrisoned Estate", without: ["Ezomyte Soldier"] });
  assert.equal(army.troops.length, 4);
  assert.ok(!army.troops.some((one: { name: string }) => one.name === "Ezomyte Soldier"));
  assert.match(run("ritual", { tribute: 3200, favour_cost: 9000 }).advice, /^Defer it/);
  assert.throws(() => run("ritual", { tribute: 3200 }), /favour_cost/);
  const found = run("delirium", { find: "Acceleration" });
  assert.equal(found.passives[0].emotions.length, 3);
});

test("player state works before anything is ticked", () => {
  assert.deepEqual(currentPlayer().build, []);
  assert.ok(playerView(currentPlayer()).elsewhere);
});

const saved: Saved = {
  board: saveBoard(emptyBoard()), architect: newConsole(), hand: [], medals: [], modifiers: 0, goal: "balanced",
  tier4: false, arteries: false, guide: { open: false, chapter: 0, step: 0 }, read: 0,
};

test("temple: an F2 reading counts before the tab was opened, and the plan comes with it", () => {
  assert.ok("empty" in templeView(templeNow(saved, null)));
  const seen = JSON.parse(JSON.stringify(templeView(templeNow(saved, { ...reading, at: 5 }))));
  assert.ok(seen.rooms.length && seen.hand.length && seen.best_moves.length);
  assert.equal(seen.grid.length, 9);
  assert.equal(templeView(templeNow(saved, { ...reading, at: 5 }), { goal: "rush" }).goal?.id, "rush");
  // Older than what the planner already took over: the saved board wins.
  assert.ok("empty" in templeView(templeNow({ ...saved, read: 9 }, { ...reading, at: 5 })));
});

test("prices: exact names first, age and missing ones said", () => {
  const league = { name: "L", base: "Exalted Orb", baseId: null, divine: 200, baseIcon: null, divineIcon: null };
  const hit = (name: string, price: number | null) => ({ id: 1, name, base: null, category: "c", price, icon: null });
  const names = namesOf({ names: ["Xoph's Blood", "orb", "Nothing"] });
  const found = [[hit("Xoph’s Blood", 12.3456), hit("Xoph's Blood Two", 1)], [hit("Chaos Orb", null)], []];
  const view = pricesView(names, { data: { league, found }, fetchedAt: 0, note: null }, 10 * 3600 * 1000);
  assert.deepEqual(view.items[0].found, [{ name: "Xoph’s Blood", base: undefined, price: 12.3 }]);
  assert.match(JSON.stringify(view.items[1]), /no price yet/);
  assert.match(String(view.items[2].found), /Not on poe2scout/);
  assert.ok(view.old && view.saved_hours_ago === 10);
  assert.throws(() => namesOf({}), /1 to 40/);
});

test("crafting: modifiers by words, odds from the engine, the simulator's own item", () => {
  const speed = findModifiers(data, { item_class: "Boots", search: "movement speed" });
  assert.equal(speed.found, 1);
  assert.ok(speed.modifiers[0].tiers!.length > 3);
  const odds = craftOdds(data, { item_class: "Boots", wants: [{ modifier: speed.modifiers[0].modifier, tier: 3 }] });
  assert.ok(odds.next_step.length && odds.next_step.every(({ use }) => /Transmutation|Alchemy/.test(use)));
  assert.match(odds.note, /equally likely/);
  assert.throws(() => craftOdds(data, { item_class: "Boots", wants: ["life"] }), /fits several/);
  assert.throws(() => craftOdds(data, {}), /Give item_text/);
  assert.throws(() => findModifiers(data, { item_class: "Boots", base: "Sandals of Nothing" }), /No base/);
  const { family, kind } = data.mods.find(({ text }) => text === "35% increased Movement Speed")!;
  const base = data.classes.find(({ name }) => name === "Boots")!.bases.at(-1)!.name;
  const item = { className: "Boots", base, ilvl: 82, rarity: "rare" as const, mods: [] };
  const own = craftOdds(data, {}, { item, wants: [{ family, kind, tier: 1 }], source: { id: "equal", name: "", credit: "", weights: {}, fallback: 1 } });
  assert.equal(own.item.from, "the player's crafting simulator");
  assert.match(own.next_step[0].use, /Sinistral Exaltation|Greater Exaltation/);
});
