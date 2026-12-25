// Run with node scripts/test-character.mjs <PoB folder containing src and runtime>.
// Uses a separate engine process. Never touches the player's build library.
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { createInterface } from "node:readline";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import art from "../src/lab/art/catalog.json" with { type: "json" };
import { planClick, pointsSpent, treeCounts } from "../src/lab/tree.ts";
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
  const flagged = await edit("equip", { slot: "Helmet", raw: helm + "\nUnrecognised test modifier" });
  const warning = flagged.summary.items.find(i => i.slot === "Helmet");
  assert.equal(warning.unsupported, 1);
  assert.deepEqual(warning.skippedLines, ["Unrecognised test modifier"]);
  xml = baseline;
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
  const node = blank.catalog.nodes.find(n => !n.start && second.tree.next[n.id] < 0).id;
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
  const normal = blank.catalog.nodes.find(n => n.kind === "Normal" && !n.ascendancy && second.tree.setNext[1][n.id] < 0);
  assert(normal);
  await edit("alloc", { node: normal.id, set: 2 });
  const saved = await edit("open");
  assert.equal(saved.summary.passives.find(p => p.id === normal.id).weaponSet, 2);

  // Random clicks on the tree cost and return exactly what the app says before the click.
  const nodes = new Map(blank.catalog.nodes.map(n => [n.id, n]));
  let seed = 7;
  const pick = list => list[(seed = (seed * 1103515245 + 12345) % 2147483648) % list.length];
  let now = saved, taken = 0, returned = 0, refused = 0;
  for (let i = 0; i < 60; i++) {
    const have = new Set(now.summary.passives.map(p => p.id));
    const remove = i % 4 === 3;
    let mode = i % 3;
    const at = pick(blank.catalog.nodes.filter(n => remove === have.has(n.id) && !n.start && n.kind !== "OnlyImage" &&
      (remove || (now.tree.next[n.id] !== undefined && (now.tree.next[n.id] < 0 || i % 5 === 0)))));
    if (at.free) mode = 0;
    const plan = planClick(now, nodes, at.id, mode);
    if (typeof plan === "string") { refused++; continue; }
    const attribute = ["Strength", "Dexterity", "Intelligence"][i % 3];
    now = await edit(remove ? "dealloc" : "alloc", { node: at.id, set: mode, path: remove ? undefined : [...plan.ids, ...plan.promoted], attribute });
    const after = new Set(now.summary.passives.map(p => p.id));
    const label = `${plan.kind} ${at.name} (${at.id}) with mode ${mode}`;
    const expected = new Set(have);
    for (const id of plan.ids) remove ? expected.delete(id) : expected.add(id);
    assert.deepEqual([...after].sort(), [...expected].sort(), label);
    assert.equal(now.stats.PointsSpent, pointsSpent(plan.after), label);
    assert.deepEqual(treeCounts(now, nodes), plan.after, label);
    if (!remove) for (const id of plan.ids) if (nodes.get(id).attribute) assert.equal(now.summary.passives.find(p => p.id === id).name, attribute);
    remove ? returned++ : taken++;
  }
  const near = blank.catalog.nodes.find(n => n.attribute && now.tree.next[n.id] < 0);
  if (near) now = await edit("alloc", { node: near.id, path: [near.id], attribute: "Strength" });
  const own = now.summary.passives.find(p => nodes.get(p.id)?.attribute);
  now = await edit("attribute", { node: own.id, attribute: "Intelligence" });
  assert.equal(now.summary.passives.find(p => p.id === own.id).name, "Intelligence");
  console.log(`Tree: ${taken} paths taken, ${returned} taken back, ${refused} refused, all as announced`);
  console.log("Character editor round trip passed with PoB " + restored.version);
} finally {
  engine.kill();
}
