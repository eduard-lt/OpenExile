// Build lab Overview: what Path of Building says about every skill, Spirit, gear and the
// fight it assumes (bridge.lua `numbers`), worded for the page. Pure functions, tested in
// numbers.test.ts.
import type { Character } from "./character.ts";
import type { LabBuild, Snapshot, Version } from "./history.ts";

export interface SkillNumbers {
  /** 1-based place in the build's skill list. */
  group: number;
  name?: string;
  enabled: boolean;
  main: boolean;
  /** 0 both weapon sets, 1 or 2 one of them. */
  set: number;
  /** A default weapon attack that every character has. */
  basic?: boolean;
  /** The item or passive that grants it. */
  from?: string;
  /** Path of Building's second copy of an item's skill that is already in the list. */
  copy?: boolean;
  /** Path of Building rates it per use, not per second. */
  perUse?: boolean;
  spirit?: number;
  rate?: number;
  crit?: number;
  critMultiplier?: number;
  hitChance?: number;
  average?: number;
  hitDps?: number;
  dotDps?: number;
  poison?: number;
  ignite?: number;
  bleed?: number;
  minionDps?: number;
  radius?: number;
  duration?: number;
}

/** How the player fights, and what Impale and Whispers of the Damned add to that. Worked out by OpenExile. */
export interface Fight {
  impale: number;
  /** Whispers of the Damned: what it adds, the part of attacks it empowers, and their extra Chaos in %. */
  whispers?: number;
  empowered?: number;
  chaosGain?: number;
  /** Impales per second put in, and the most that could be taken out. */
  puts: number;
  takes: number;
  stored: number;
  limit?: number;
  stacks?: number;
  second?: string;
  share: number;
  ambush: boolean;
  broken?: boolean;
}

export interface Numbers {
  fight?: Fight;
  skills: SkillNumbers[];
  slots: Character["slots"];
  inventory: Character["inventory"];
  assumptions: { label: string; value?: string }[];
}

export interface Headline {
  value: number;
  /** What the number is, so an average hit is never read as DPS. */
  label: string;
}

/** The number that says most about a skill, and what it is. Undefined without damage. */
export function headline(skill: SkillNumbers): Headline | undefined {
  const { dotDps = 0, hitDps = 0, average = 0, minionDps = 0 } = skill;
  if (minionDps > Math.max(dotDps, hitDps)) return { value: minionDps, label: "Minion DPS" };
  if (dotDps > 0 && dotDps >= hitDps) {
    const kinds = [["Poison", skill.poison], ["Ignite", skill.ignite], ["Bleed", skill.bleed]] as const;
    const main = kinds.find(([, value]) => (value ?? 0) > dotDps / 2);
    return { value: dotDps, label: main ? `${main[0]} DPS` : "DPS over time" };
  }
  if (skill.perUse && average > 0) return { value: average, label: "Per use" };
  if (hitDps > 0) return { value: hitDps, label: "Hit DPS" };
  return average > 0 ? { value: average, label: "Per use" } : undefined;
}

/** "95k", "4.9k", "283". */
export function short(value: number): string {
  const units: [number, string][] = [[1e9, "b"], [1e6, "m"], [1e3, "k"]];
  for (const [size, unit] of units) {
    if (value >= size * 0.9995) {
      const n = value / size;
      return `${n >= 99.95 ? Math.round(n) : Number(n.toFixed(1))}${unit}`;
    }
  }
  return value >= 10 ? String(Math.round(value)) : String(Number(value.toFixed(1)));
}

export interface SkillGroups {
  /** Skills that deal damage: the main one first, then by size. */
  damage: SkillNumbers[];
  /** Skills that hold Spirit. */
  spirit: SkillNumbers[];
  /** Everything else: no damage of its own, default attacks, turned off. */
  other: SkillNumbers[];
}

export function groupSkills(skills: SkillNumbers[]): SkillGroups {
  const out: SkillGroups = { damage: [], spirit: [], other: [] };
  for (const skill of skills) {
    if (skill.copy) continue;
    if (skill.spirit) out.spirit.push(skill);
    else if (skill.main || (skill.enabled && !skill.basic && headline(skill))) out.damage.push(skill);
    else out.other.push(skill);
  }
  // Per-use and per-second numbers do not rank against each other, so hits per second decide.
  const size = (s: SkillNumbers) => Math.max(s.dotDps ?? 0, s.hitDps ?? 0, s.minionDps ?? 0);
  out.damage.sort((a, b) => Number(b.main) - Number(a.main) || size(b) - size(a));
  out.spirit.sort((a, b) => (b.spirit ?? 0) - (a.spirit ?? 0));
  return out;
}

export interface SpiritCheck {
  have: number;
  needed: number;
  /** How much is missing; 0 when everything fits. */
  short: number;
  /** Skills that are in the build twice, such as a gem and the same skill from an item. */
  twice: string[];
}

export function spiritCheck(version: Pick<Version, "stats" | "numbers">): SpiritCheck | undefined {
  const { Spirit: have, SpiritNeeded: needed } = version.stats;
  if (have === undefined || needed === undefined) return undefined;
  const names = (version.numbers?.skills ?? []).filter((s) => s.spirit).map((s) => s.name ?? "");
  const twice = [...new Set(names.filter((n, i) => n && names.indexOf(n) !== i))];
  return { have, needed, short: Math.max(0, needed - have), twice };
}

export interface SkippedLine {
  item: string;
  line: string;
  /** Why it does not change the main skill's damage. */
  why?: string;
}
export interface Uncounted {
  /** Would change the main skill's damage in game. */
  damage: SkippedLine[];
  /** Mentions damage, but changes nothing for the main skill or is counted another way. */
  harmless: SkippedLine[];
  defence: string[];
  other: string[];
}

/** A modifier that wraps over two lines on the item, as one. */
function joined(lines: string[]): string[] {
  const out: string[] = [];
  for (const line of lines) {
    if (/\b(on|of|to|with|by|for|from|the|your|and|or|equal|per)$/.test(out.at(-1) ?? "")) out[out.length - 1] += ` ${line}`;
    else out.push(line);
  }
  return out;
}

/**
 * Item lines Path of Building skipped, by the numbers they probably change. A guess from the
 * wording, so the page says "may". A line can be in both lists.
 */
export function uncounted(version: Pick<Version, "summary">, numbers?: Pick<Numbers, "skills" | "assumptions">): Uncounted {
  const out: Uncounted = { damage: [], harmless: [], defence: [], other: [] };
  const main = numbers?.skills.find((s) => s.main);
  const assumed = (label: RegExp) => Number(numbers?.assumptions.find((a) => label.test(a.label))?.value ?? 0);
  const withered = assumed(/withered stacks$/i), rage = assumed(/^rage$/i);
  for (const item of version.summary.items) {
    const weapon = /^Weapon [12]( Swap)?$/.exec(item.slot);
    const otherSet = !!weapon && !!main?.set && main.set !== (weapon[1] ? 2 : 1);
    let blood = false;
    for (const line of joined(item.skippedLines ?? [])) {
      const text = line.toLowerCase();
      // Imported items can have the same modifier in the old and the new wording.
      if (/ambushing hits.*inflict corrupted blood/.test(text)) {
        if (blood) continue;
        blood = true;
      }
      const breaks = /break\w* .*armour|armour break/.test(text);
      const taken = /you take|taken from|when you become/.test(text);
      const recovers = /recover|regenerat|leech|flask|charm/.test(text);
      const defence = taken || recovers || (!breaks && /armour|evasion|energy shield|maximum life|resist|block|deflect/.test(text));
      const damage = breaks || (!taken && !recovers && /damage|hit|attack|impale|crit|poison|wither|bleed|corrupted blood|ignite|shock|chain|projectile|rage/.test(text)) || /maximum rage/.test(text);
      const why = otherSet ? `Only on the weapon set ${main?.name ?? "the main skill"} does not use`
        : /chain/.test(text) ? "Reaches more enemies, not more damage to one"
        : /withered.*duration/.test(text) && withered ? `Counted already: the enemy has ${withered} Withered`
        : /maximum rage/.test(text) && rage ? `Counted already: you have ${rage} Rage`
        : "";
      if (damage) (why ? out.harmless : out.damage).push({ item: item.name, line, ...(why && { why }) });
      if (defence && !otherSet) out.defence.push(line);
      if (!damage && !defence) out.other.push(line);
    }
  }
  return out;
}

/** Damage of two steps only compares when the enemy and the player's choices are the same. */
export function sameFight(a: Pick<Version, "summary">, b: Pick<Version, "summary">): boolean {
  const [x, y] = [a.summary.setup, b.summary.setup];
  if (!x || !y) return true;
  const key = (s: typeof x) => JSON.stringify([s.second ?? "", s.second ? s.share : 0, s.ambush, !!s.broken, s.assumptions.map((q) => `${q.label}=${q.value ?? ""}`).sort()]);
  return key(x) === key(y);
}

/** Passives taken: the shared tree, each weapon set's own, the ascendancy, and free ones. */
export function pointCounts(version: Pick<Version, "summary">) {
  const out = { tree: 0, set1: 0, set2: 0, ascendancy: 0, free: 0 };
  for (const p of version.summary.passives) {
    if (p.free) out.free++;
    else if (p.ascendancy) out.ascendancy++;
    else if (p.weaponSet === 1) out.set1++;
    else if (p.weaponSet === 2) out.set2++;
    else out.tree++;
  }
  return out;
}

/** Raised together with `RULES` in bridge.lua when the engine counts something differently. */
const RULES = 6;

/** Saved before the app counted as it does now, so its numbers have to be worked out again. */
export function lacksStats(version: Version): boolean {
  return (version.stats.CountedBy ?? 0) < RULES;
}

/**
 * What to show for a new step until its own numbers are worked out (a few seconds): the
 * numbers from before, matched to the skills by name. New skills have none yet.
 */
export function carryNumbers(before: { numbers: Numbers; summary: Version["summary"] } | undefined, now: Version["summary"]): Numbers {
  const active = (g: Version["summary"]["skills"][number]) => g.gems.find((x) => !x.support)?.name ?? g.label ?? "";
  const taken = new Set<number>();
  const skills = now.skills.map((g, i): SkillNumbers => {
    const name = active(g);
    const at = before ? before.summary.skills.findIndex((old, j) => !taken.has(j) && active(old) === name) : -1;
    if (at >= 0) taken.add(at);
    const known = before?.numbers.skills.find((s) => s.group === at + 1);
    return { set: 0, name, ...known, group: i + 1, enabled: g.enabled, main: g.main };
  });
  return { slots: [], inventory: [], assumptions: [], ...before?.numbers, skills };
}

/** What the engine replies when it opens a build. */
export interface EngineReply {
  version?: string;
  class?: string;
  ascendancy?: string;
  level?: number;
  stats: Record<string, number>;
  summary?: Version["summary"];
  numbers?: Numbers;
}

export function snapshotOf(reply: EngineReply, before?: Version["summary"]): Snapshot {
  return {
    className: reply.class,
    ascendancy: reply.ascendancy,
    level: reply.level,
    pobVersion: reply.version,
    stats: reply.stats ?? {},
    summary: reply.summary ?? before ?? { passives: [], skills: [], items: [] },
    numbers: reply.numbers,
  };
}

/** The build with one version's numbers brought up to date; its history stays as it was. */
export function withNumbers(build: LabBuild, versionId: string, reply: EngineReply): LabBuild {
  return {
    ...build,
    versions: build.versions.map((v) =>
      v.id === versionId ? { ...v, ...snapshotOf(reply, v.summary), numbers: reply.numbers ?? v.numbers } : v,
    ),
  };
}
