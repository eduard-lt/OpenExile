// Run with node scripts/test-character.mjs <PoB folder containing src and runtime>.
// Uses a separate engine process. Never touches the player's build library.
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { createInterface } from "node:readline";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import art from "../src/lab/art/catalog.json" with { type: "json" };
import passiveArt from "../src/lab/art/passives.json" with { type: "json" };

const root = fileURLToPath(new URL("../src-tauri/pob/", import.meta.url));
assert(process.argv[2], "Pass the installed Path of Building directory.");
const engine = spawn(resolve(root, "bin/luajit.exe"), [resolve(root, "bridge.lua")], {
  cwd: resolve(process.argv[2], "src"),
  windowsHide: true,
  env: {
    ...process.env,
    LUA_PATH: "?.lua;../runtime/lua/?.lua;../runtime/lua/?/init.lua",
    LUA_CPATH: "!\\?.dll",
  },
});
engine.stderr.resume();
const lines = createInterface({ input: engine.stdout })[Symbol.asyncIterator]();
let xml;
let id = 0;
async function edit(op, args = {}) {
  engine.stdin.write(JSON.stringify({ cmd: "character", id: ++id, op, xml, ...args }) + "\n");
  const reply = JSON.parse((await lines.next()).value);
  assert.equal(reply.id, id);
  assert(reply.ok, reply.error);
  if (reply.xml) xml = reply.xml;
  return reply;
}

try {
  assert(JSON.parse((await lines.next()).value).ready);
  const blank = await edit("open", { class: "Ranger", ascendancy: "Deadeye" });
  for (const gem of blank.catalog.gems) assert(Object.hasOwn(art.g,gem.id),gem.name);
  for (const node of blank.catalog.nodes) {
    if (!node.start && node.kind !== "Socket") assert(Object.hasOwn(passiveArt.icons,node.icon),node.name);
  }
  const helm = "Rarity: RARE\nTest Crown\nSentinel Greathelm\nImplicits: 0\n+65 to maximum Life";
  const geared = await edit("equip", { slot: "Boots", raw: helm, auto: true });
  assert.equal(geared.equippedSlot, "Helmet");
  assert.equal(geared.stats.Life, blank.stats.Life + 65);
  assert(Object.hasOwn(art.b,geared.inventory[0].baseId));
  const baseline = xml;
  const swapped = await edit("equip", { slot: "Helmet", raw: "Rarity: UNIQUE\nAbyssus\nGoliath Greathelm" });
  const unique = swapped.inventory.find(i => i.id === swapped.slots.find(s => s.name === "Helmet").item);
  assert.equal(unique.title,"Abyssus");
  assert(Number.isInteger(art.u[unique.title]));
  assert.notEqual(art.u[unique.title],art.b[unique.baseId]);
  xml = baseline;
  await assert.rejects(edit("equip", { slot: "Boots", raw: helm }), /does not fit/);
  const bow = name => "Rarity: RARE\nTest Bow\n" + name + "\nImplicits: 0\nAdds 3 to 5 Physical Damage";
  await edit("equip", { slot: "Weapon 1", raw: bow("Crude Bow") });
  const swap = await edit("weapon", { set: 2 });
  await edit("equip", { slot: swap.slots.find(s => s.name.startsWith("Weapon 1")).name, raw: bow("Shortbow") });
  const gemId = blank.catalog.gems.find(g => g.name === "Lightning Arrow").id;
  const skills = await edit("add_skill", { gemId });
  const group = skills.summary.skills.findIndex(g => g.gems.some(gem => gem.name === "Lightning Arrow")) + 1;
  await edit("set_main", { group });
  await edit("gem", { group, slot: 1, level: 12, quality: 10 });
  const first = await edit("weapon", { set: 1 });
  const second = await edit("weapon", { set: 2 });
  assert.notEqual(first.stats.CombinedDPS, second.stats.CombinedDPS);
  assert.equal(second.stats.Life, geared.stats.Life);
  const { supports } = await edit("supports", { group });
  await edit("add_support", { group, gemId: supports[0].id });
  const node = blank.catalog.nodes.find(n => !n.start && second.costs[n.id] === 1).id;
  await edit("alloc", { node });
  const restored = await edit("open");
  assert(restored.nodes.includes(node));
  assert.equal(restored.weapon, 2);
  assert.equal(restored.summary.items.length, 3);
  const gems = restored.summary.skills[group - 1].gems;
  assert.equal(gems[0].level, 12);
  assert.equal(gems[0].quality, 10);
  assert(gems[1].support);
  assert.equal(gems[0].artId,gemId);
  assert(Object.hasOwn(art.g,gems[1].artId));
  assert(!(await edit("dealloc", { node })).nodes.includes(node));
  const normal = blank.catalog.nodes.find(n => n.kind === "Normal" && !n.ascendancy && second.costs[n.id] === 1);
  assert(normal);
  await edit("alloc", { node: normal.id, set: 2 });
  const saved = await edit("open");
  assert.equal(saved.summary.passives.find(p => p.id === normal.id).weaponSet, 2);
  console.log("Character editor round trip passed with PoB " + restored.version);
} finally {
  engine.kill();
}
