// Checks the Impale estimate and the fight choices in bridge.lua against a real Path of
// Building copy, with a made-up build: node scripts/test-fight.mjs <folder of a PoB version>
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import path from "node:path";
import { createInterface } from "node:readline";

const pob = path.resolve(process.argv[2] ?? "");
const root = path.resolve(import.meta.dirname, "..");
const engine = spawn(path.join(root, "src-tauri/pob/bin/luajit.exe"), [path.join(root, "src-tauri/pob/bridge.lua")], {
  cwd: path.join(pob, "src"),
  env: { ...process.env, LUA_PATH: `${pob}\\runtime\\lua\\?.lua;${pob}\\runtime\\lua\\?\\init.lua;;`, LUA_CPATH: `${path.join(root, "src-tauri/pob/bin")}\\?.dll;;` },
});
const lines = createInterface({ input: engine.stdout })[Symbol.asyncIterator]();
const next = async () => {
  for (;;) {
    const { value, done } = await lines.next();
    assert(!done, "The engine stopped");
    if (value.startsWith("{")) return JSON.parse(value);
  }
};
let id = 0;
async function call(cmd, args = {}) {
  engine.stdin.write(`${JSON.stringify({ id: ++id, cmd, ...args })}\n`);
  const reply = await next();
  assert(reply.ok, `${cmd}: ${reply.error}`);
  return reply;
}
try {
  assert((await next()).ok);
  const dagger = (name, line) => `Rarity: RARE\n${name}\nWinged Dagger\nItem Level: 80\nImplicits: 0\nAdds 100 to 200 Physical Damage${line ? `\n${line}` : ""}`;
  let at = await call("from_planner", { name: "Fight", ascendancy: "Shadow1", level: 90, activeNames: ["Viper Strike", "Shroud", "Whispers of the Damned"] });
  let xml = (await call("save_xml")).xml;
  const edit = async (op, args = {}) => {
    at = await call("character", { xml, op, ...args });
    xml = at.xml;
    return at.stats;
  };
  await edit("equip", { slot: "Weapon 1", raw: dagger("Plain One") });
  const plain = await edit("equip", { slot: "Weapon 2", raw: dagger("Plain Two") });
  assert.equal(plain.ImpaleDamage, 0, "no Impale without a source");
  assert(Math.abs(plain.FightDamage - plain.WhispersDamage - plain.MainDamage) < 1);
  const bane = await edit("equip", { slot: "Weapon 1", raw: dagger("Impaler", "Hits with this Weapon Impale 5 times") });
  assert(bane.ImpaleDamage > 0, "the off hand takes out what the main hand puts in");
  assert(!at.summary.items.some((i) => i.skippedLines?.length), "the Impale line is read");
  const more = await edit("equip", { slot: "Weapon 1", raw: dagger("Impaler", "Hits with this Weapon Impale 5 times\n50% increased Impale Magnitude") });
  assert(more.ImpaleDamage > bane.ImpaleDamage * 1.3, "magnitude counts");
  const both = await edit("equip", { slot: "Weapon 2", raw: dagger("Impaler Two", "Hits with this Weapon Impale 5 times") });
  assert.equal(both.ImpaleDamage, 0, "a hit that can Impale takes none out");
  await edit("equip", { slot: "Weapon 2", raw: dagger("Plain Two") });
  const second = await edit("fight", { second: "Shroud", share: 0.25, ambush: true });
  assert.notEqual(second.FightDamage, more.FightDamage);
  assert.deepEqual([at.summary.setup.second, at.summary.setup.ambush], ["Shroud", true], "and shown with every step");
  const { fight } = (await call("numbers", { xml })).numbers;
  assert.deepEqual([fight.second, fight.share, fight.ambush], ["Shroud", 0.25, true], "the choices are saved with the build");
  assert(Math.abs((await edit("fight", { second: "", ambush: false })).FightDamage - more.FightDamage) < 1, "and can be taken back");
  const broken = await edit("fight", { broken: true });
  assert(broken.MainDamage > more.MainDamage, "broken armour raises hits");
  assert(at.summary.setup.broken);
  assert(Math.abs((await edit("fight", { broken: false })).MainDamage - more.MainDamage) < 1);
  const cry = at.summary.skills.findIndex((s) => s.gems[0].name === "Whispers of the Damned") + 1;
  assert(at.stats.WhispersDamage > 0, "empowered attacks gain Chaos damage");
  const loud = at.stats;
  const off = await edit("skill_enabled", { group: cry, enabled: false });
  assert.equal(off.WhispersDamage, 0);
  assert(Math.abs(off.MainDamage - loud.MainDamage) < 1, "Path of Building's own number stays");
  assert(Math.abs(off.FightDamage + loud.WhispersDamage - loud.FightDamage) < 1);
  const { passives } = await call("search_passives", { text: "increased impale magnitude" });
  assert(passives.length && passives.every((p) => p.status.length === p.stats.length));
  assert(passives.some((p) => p.status.includes("estimated")));
  console.log(`Fight check passed: ${Math.round(bane.ImpaleDamage)} Impale damage per second, ${Math.round(more.ImpaleDamage)} with 50% magnitude`);
} finally {
  engine.kill();
}
