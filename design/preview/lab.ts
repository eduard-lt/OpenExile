// Made-up Build lab builds for the design preview. The fake engine takes a moment, so the
// "working out" states can be seen. Not a real character.
import { commit, branchFrom, startBuild, writeBuild, type Snapshot } from "../../src/lab/history.ts";
import type { Character, TreeNode } from "../../src/lab/character.ts";
import type { EngineReply, Numbers } from "../../src/lab/numbers.ts";

const gem = (name: string, art: string, support = false) => ({ name, artId: `Metadata/Items/Gems/SkillGem${art}`, support, level: 20, quality: 0, enabled: true, known: true });
const summary: Snapshot["summary"] = {
  passives: [
    ...Array.from({ length: 98 }, (_, i) => ({ id: i, name: "Attribute", kind: "Normal" })),
    ...["Building Toxins", "Assassinate", "Lasting Venom"].map((name, i) => ({ id: 200 + i, name, kind: "Notable" })),
    { id: 300, name: "Chaos Inoculation", kind: "Keystone" },
    { id: 301, name: "Attack Damage", kind: "Normal", weaponSet: 1 },
    { id: 302, name: "Area of Effect", kind: "Normal", weaponSet: 2 },
    { id: 400, name: "Reaper's Touch", kind: "Notable", ascendancy: "Assassin" },
  ],
  skills: [
    { enabled: true, main: true, gems: [gem("Viper Strike", "ViperStrike"), gem("Rapid Attacks II", "RapidAttacksSupportTwo", true), gem("Brutality II", "BrutalitySupportTwo", true)] },
    { enabled: true, main: false, gems: [gem("Shroud", "Shroud"), gem("Brutality I", "BrutalitySupport", true)] },
    { enabled: true, main: false, gems: [gem("Withering Presence", "WitheringPresence")] },
    { enabled: true, main: false, gems: [gem("Withering Presence", "WitheringPresence")] },
    { enabled: true, main: false, gems: [gem("Ghost Dance", "GhostDance")] },
    { enabled: true, main: false, gems: [{ ...gem("Dagger Stab", "None"), artId: "" }] },
  ],
  items: [
    { slot: "Weapon 1", name: "Sample Edge, Winged Dagger", rarity: "RARE", unsupported: 1, skippedLines: ["Ambushing Hits inflict Corrupted Blood equal to 34% of Damage"] },
    { slot: "Flask 1", name: "Sample Life Flask", rarity: "MAGIC", unsupported: 1, skippedLines: ["Recover Life equal to 50% of Mana Flask's Recovery Amount when used"] },
  ],
};
const stats: Record<string, number> = {
  Life: 2010, LifeUnreserved: 2010, EnergyShield: 1900, Mana: 640, ManaUnreserved: 640, Spirit: 150, SpiritNeeded: 176, Armour: 0, Evasion: 24100, EvadeChance: 71,
  DeflectionRating: 14300, DeflectChance: 68, BlockChance: 0, FireResist: 75, ColdResist: 80, LightningResist: 75, ChaosResist: 48, TotalEHP: 41200,
  PhysicalMaximumHitTaken: 4100, FireMaximumHitTaken: 14900, ColdMaximumHitTaken: 18100, LightningMaximumHitTaken: 14900, ChaosMaximumHitTaken: 6200,
  LifeRegenRecovery: 28.4, ManaRegenRecovery: 49.7, EnergyShieldRecharge: 310, TotalDPS: 6900, TotalDotDPS: 88200, AverageDamage: 2100, CombinedDPS: 2100,
  MainDamage: 95100, MainPerUse: 0, CritChance: 18.3, CritMultiplier: 2.2, HitChance: 100, Speed: 1.67, Str: 69, Dex: 117, Int: 81, MovementSpeedMod: 1.3, PointsSpent: 104, CountedBy: 6, FightDamage: 121300, ImpaleDamage: 2200, WhispersDamage: 24000, PointsLimit: 113,
};
const numbers: Numbers = {
  fight: { impale: 2200, whispers: 24000, empowered: 0.36, chaosGain: 48, puts: 8.4, takes: 1.7, stored: 1200, limit: 20, stacks: 20, share: 0, ambush: false },
  skills: [
    { group: 1, name: "Viper Strike", enabled: true, main: true, set: 1, perUse: true, rate: 1.67, crit: 18.3, critMultiplier: 2.2, hitChance: 100, average: 2100, hitDps: 6900, dotDps: 88200, poison: 88200 },
    { group: 2, name: "Shroud", enabled: true, main: false, set: 0, rate: 0.16, crit: 18.3, critMultiplier: 2.2, hitChance: 100, average: 1800, hitDps: 283, dotDps: 0, radius: 2.6 },
    { group: 3, name: "Withering Presence", enabled: true, main: false, set: 0, spirit: 45 },
    { group: 4, name: "Withering Presence", enabled: true, main: false, set: 0, spirit: 27, from: "Sample Garb" },
    { group: 5, name: "Ghost Dance", enabled: true, main: false, set: 0, spirit: 104 },
    { group: 6, name: "Dagger Stab", enabled: true, main: false, set: 1, basic: true, average: 7000, hitDps: 15100 },
  ],
  slots: ["Weapon 1", "Weapon 2", "Helmet", "Body Armour", "Gloves", "Boots", "Amulet", "Ring 1", "Ring 2", "Belt", "Flask 1", "Flask 2", "Charm 1", "Prospero's Coin 1"].map((name, i) => ({ name, item: i === 7 ? 1 : i === 5 ? 2 : 0 })),
  inventory: [
    { id: 1, name: "Sample Loop, Amethyst Ring", raw: "Rarity: RARE\nSample Loop\nAmethyst Ring\nItem Level: 70\nImplicits: 0\n+13% to Chaos Resistance\n{range:0.5}+(50-70) to maximum Life", fits: ["Ring 1", "Ring 2"], rarity: "RARE", baseId: "Metadata/Items/Rings/FourRing6" },
    { id: 2, name: "Sample Tread, Velour Shoes", raw: "Rarity: RARE\nSample Tread\nVelour Shoes\nImplicits: 0\n30% increased Movement Speed", fits: ["Boots"], rarity: "RARE", baseId: "Metadata/Items/Armours/Boots/FourBootsDex1" },
  ],
  assumptions: [{ label: "Rage", value: "30" }, { label: "Have you Crit Recently" }, { label: "Enemy Level", value: "82" }, { label: "Is the enemy a Boss", value: "Guardian/Pinnacle Boss" }],
};

const base: Snapshot = { className: "Shadow", ascendancy: "Assassin", level: 90, pobVersion: "0.27.0", stats: { CombinedDPS: 2100, FullDPS: 0, Life: 2010, TotalEHP: 41200, Spirit: 150 }, summary };
const respec: Record<string, number> = { ...stats, MainDamage: 171000, FightDamage: 172500, ImpaleDamage: 1500, TotalDotDPS: 160000, CritMultiplier: 4.1, TotalEHP: 33000, Evasion: 20400, DeflectChance: 52, Spirit: 129, SpiritNeeded: 190, PointsSpent: 115 };
const NOW = Date.UTC(2026, 11, 20, 18);
let sample = startBuild("sample1", "Sample poison Assassin", NOW, base, "v1", "code", "Imported from a Path of Building code");
sample = branchFrom(sample, "more damage", undefined, NOW + 1);
sample = commit(sample, { ...base, stats: respec }, "v2", NOW + 2, "Moved 20 points for damage", "ai");
sample = { ...sample, current: "main" };

// The fake engine's "XML" is what was changed since one of the two sample steps.
interface Fake { from: string; level: number; off: number[]; took: number[]; boots: string }
const read = (xml: string): Fake => (xml.startsWith("{") ? JSON.parse(xml) : { from: xml, level: 90, off: [], took: [], boots: "" });
const nodes: TreeNode[] = Array.from({ length: 60 }, (_, i) => ({
  id: 1000 + i, name: i % 7 ? "Attack Damage" : "Building Toxins", kind: i % 7 ? "Normal" : "Notable", stats: ["10% increased Damage"], start: false,
  x: Math.cos(i / 4) * (400 + i * 60), y: Math.sin(i / 4) * (400 + i * 60), links: i ? [999 + i] : [],
}));

export function labPreview(empty: boolean) {
  const files = new Map<string, string>(empty ? [] : [[sample.id, writeBuild(sample)]]);
  const xmls = new Map<string, string>();
  const wait = <T>(value: T, ms: number) => new Promise<T>((done) => setTimeout(() => done(value), ms));
  const reply = (f: Fake) => {
    const own = f.from === "v2" ? respec : stats;
    const spirit = numbers.skills.reduce((sum, s) => sum + (f.off.includes(s.group) ? 0 : (s.spirit ?? 0)), 0);
    return {
      version: "0.27.0", class: "Shadow", ascendancy: "Assassin", level: f.level,
      stats: { ...own, SpiritNeeded: f.off.length ? spirit : own.SpiritNeeded, MainDamage: own.MainDamage + f.took.length * 4000, PointsSpent: own.PointsSpent + f.took.length },
      summary: {
        passives: [...summary.passives, ...f.took.map((id) => ({ id, name: nodes[id - 1000].name, kind: "Normal" }))],
        skills: summary.skills.map((s, i) => ({ ...s, enabled: !f.off.includes(i + 1) })),
        items: f.boots ? [...summary.items, { slot: "Boots", name: f.boots, rarity: "RARE" }] : summary.items,
      },
    } satisfies EngineReply;
  };
  const open = (f: Fake, changed = ""): Character => ({
    ...reply(f), xml: JSON.stringify(f), weapon: 1, calculatedSet: 1, equippedSlot: changed || undefined,
    skillSets: summary.skills.map((_, i) => ({ set: 0, locked: false, granted: i === 3 })),
    slots: numbers.slots,
    inventory: numbers.inventory.map((i) => (i.id === 2 && f.boots ? { ...i, name: f.boots, raw: `Rarity: RARE\n${f.boots}\nVelour Shoes\nImplicits: 0\n+80 to maximum Life` } : i)),
    nodes: [1000, 1001, 1002, ...f.took], attribute: "Dexterity",
    tree: (() => {
      const have = [1000, 1001, 1002, ...f.took];
      const next = Object.fromEntries(nodes.filter((n) => !have.includes(n.id)).map((n) => [n.id, have.includes(n.id - 1) ? 1 - n.id : n.id - 1]));
      return { next, setNext: [next, next], detour: {}, promote: {}, refund: {}, jewels: {}, setLimit: 24 };
    })(),
    pointsUsed: 104 + f.took.length, ascendancyPointsUsed: 1,
  });
  let pending = "";
  return (cmd: string, a: Record<string, unknown>): unknown => {
    const xml = String(a.xml ?? "");
    switch (cmd) {
      case "pob_status":
        return { installed: "0.27.0", latest: "0.27.0", updateAvailable: false, runtimeReady: true, busy: false, autoUpdate: true, lastError: null, folder: "" };
      case "pob_classes":
        return { classes: [{ name: "Shadow", ascendancies: [{ id: "Shadow1", name: "Assassin" }] }] };
      case "lab_list":
        return [...files.values()];
      case "lab_read":
        return files.get(String(a.id));
      case "lab_write":
        files.set(String(a.id), String(a.json));
        return null;
      case "lab_delete":
        files.delete(String(a.id));
        return null;
      case "lab_read_xml":
        return xmls.get(String(a.version)) ?? a.version;
      case "lab_write_xml":
        xmls.set(String(a.version), xml);
        return null;
      case "lab_delete_xml":
        return null;
      case "lab_resolve":
        return { xml: "v1", site: null };
      case "pob_load_xml":
        return wait(reply(read(xml)), 200);
      case "pob_numbers": {
        // Like the engine, a few skills at a time.
        if (a.count && a.xml) {
          pending = xml;
          return wait({ more: true }, 450);
        }
        const f = read(xml || pending);
        return wait({ ...reply(f), numbers: { ...numbers, inventory: open(f).inventory, skills: numbers.skills.map((s) => ({ ...s, enabled: !f.off.includes(s.group), ...(f.off.includes(s.group) && { spirit: undefined }) })) } }, 900);
      }
      case "pob_explore":
        return wait(a.kind === "supports"
          ? { start: 95100, tried: 400, timedOut: false, swaps: [{ group: 1, slot: 2, from: "Rapid Attacks II", to: "Rageforged I", gemId: "x", gain: 30000, value: 125100, broken: [], lineage: false }] }
          : { start: 95100, plan: [{ id: 1005, name: "Building Toxins", path: ["Building Toxins"], cost: 1, gain: 4000, value: 99100, broken: [] }], pointsSpent: 1, tried: 90, timedOut: false, result: open({ ...read("v1"), took: [1005] }) }, 400);
      case "pob_apply_support":
        return wait(open(read("v1")), 200);
      case "pob_edit": {
        // Skills on and off, level, boots and passives; everything else is ignored.
        const args = (a.args ?? {}) as { op?: string; xml?: string; group?: number; enabled?: boolean; level?: number; node?: number; path?: number[]; raw?: string };
        if (args.op === "supports") return wait({ supports: [{ id: "s1", name: "Deadly Poison II" }] }, 200);
        const f = read(args.xml ?? "v1");
        if (args.op === "skill_enabled") f.off = args.enabled ? f.off.filter((g) => g !== args.group) : [...f.off, args.group ?? 0];
        if (args.op === "set_level") f.level = args.level ?? 90;
        if (args.op === "alloc") f.took = [...f.took, ...(args.path ?? [args.node ?? 0])];
        if (args.op === "dealloc") f.took = f.took.filter((n) => n !== args.node);
        if (args.op === "equip" && args.raw) f.boots = args.raw.split("\n")[1];
        const character = open(f, args.op === "equip" && args.raw ? "Boots" : "");
        return wait(args.op === "open" ? { ...character, catalog: { gems: [{ id: "g1", name: "Sandstorm Swipe" }], bases: [{ name: "Velour Shoes", kind: "Boots" }], nodes } } : character, 300);
      }
      case "mcp_status":
        return { running: false, port: 39217, error: null };
      default:
        return undefined;
    }
  };
}
