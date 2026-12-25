// Build lab, step 4: what the AI connection's tools (mcp-tools.ts) send back, kept short so
// an AI can read a whole build without wading through every small passive. Pure functions,
// tested in mcp-view.test.ts. The tool list itself is in src-tauri/src/mcp_protocol.rs.
import { COMPARED_STATS, findVersion, history, modelWarnings, type LabBuild, type Summary, type Version } from "./history.ts";
import { headline as skillHeadline, spiritCheck } from "./numbers.ts";

/** The main numbers by readable name, rounded. Only stats Path of Building reported. */
export function statsView(stats: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const { key, label } of COMPARED_STATS) {
    const value = stats[key];
    if (key === "FullDPS" && !value) continue;
    if (typeof value === "number" && Number.isFinite(value)) out[label] = Math.round(value * 10) / 10;
  }
  return out;
}

const HEADLINE = ["FightDamage", "MainDamage", "TotalEHP", "Life"];

function headline(stats: Record<string, number>): Record<string, number> {
  return statsView(Object.fromEntries(HEADLINE.filter((k) => k in stats).map((k) => [k, stats[k]])));
}

export function overview(build: LabBuild) {
  const head = findVersion(build, build.branches[build.current]);
  return {
    build_id: build.id,
    name: build.name,
    class: head?.className,
    ascendancy: head?.ascendancy,
    level: head?.level,
    current_branch: build.current,
    branches: Object.keys(build.branches),
    versions: build.versions.length,
    newest: head ? headline(head.stats) : {},
  };
}

const DAMAGE = /damage|critical|attack|impale|poison|bleed|ignite|corrupted blood|wither|ambush|projectile|combo|empower|necrotic/i;

/** Passives nearby with damage lines nobody counts: worth a look, never "weak". */
export function unreadNotables(list: { passive: string; cost: number; lines: string[] }[] = []) {
  return list
    .map((n) => ({ passive: n.passive, points: n.cost, not_counted: n.lines.filter((l) => DAMAGE.test(l) && !/taken|recoup/i.test(l)) }))
    .filter((n) => n.not_counted.length)
    .slice(0, 15);
}

/** A version's build: class, skills (numbered as the tools expect), items and key passives. */
export function versionView(version: Version) {
  const passives = version.summary.passives;
  const fight = version.numbers?.fight;
  const setup = version.summary.setup;
  const lines = (estimated: boolean) => version.summary.unread?.filter((u) => !!u.estimated === estimated).map((u) => `${u.passive}: ${u.line}`);
  const named = (kind: string) => passives.filter((p) => p.kind === kind && !p.ascendancy).map((p) => p.name);
  return {
    version_id: version.id,
    class: version.className,
    ascendancy: version.ascendancy,
    level: version.level,
    stats: statsView(version.stats),
    main_skill_damage_is: version.stats.MainPerUse ? "damage of one use" : "hits plus damage over time, per second",
    full_dps: version.stats.FullDPS ? undefined : "not set up: no skill is ticked for Full DPS in Path of Building",
    spirit: spiritCheck(version),
    skill_numbers: version.numbers?.skills
      .filter((s) => s.enabled && !s.basic)
      .map((s) => {
        const top = skillHeadline(s);
        const round = (n?: number) => (n === undefined ? undefined : Math.round(n * 100) / 100);
        return {
          skill: s.group,
          name: s.name,
          from: s.from,
          spirit: s.spirit,
          damage: top && { value: Math.round(top.value), is: top.label },
          ...(top && {
            average_hit: round(s.average),
            hit_dps: round(s.hitDps),
            over_time_dps: round(s.dotDps),
            uses_per_second: round(s.rate),
            crit_chance: round(s.crit),
            crit_multiplier: round(s.critMultiplier),
            hit_chance: round(s.hitChance),
          }),
        };
      }),
    fight: setup && {
      second_skill: setup.second ?? "none",
      second_skill_share_of_time: setup.second ? setup.share : undefined,
      always_attacks_from_stealth: setup.ambush,
      enemy_armour_fully_broken: !!setup.broken,
      impale_dps: Math.round(version.stats.ImpaleDamage ?? 0),
      impales_put_in_per_second: fight && Math.round(fight.puts * 10) / 10,
      impales_that_could_be_taken_out_per_second: fight && Math.round(fight.takes * 10) / 10,
      whispers_of_the_damned_dps: Math.round(version.stats.WhispersDamage ?? 0) || undefined,
      note: "Impale and Whispers of the Damned are estimated by OpenExile, not by Path of Building. Whispers is counted as used whenever it is ready; damage it shares between linked enemies is not counted. A hit that can Impale never takes one out.",
    },
    assumes: (setup ?? version.numbers)?.assumptions.map((a) => (a.value ? `${a.label}: ${a.value}` : a.label)),
    skills: version.summary.skills.map((group, i) => ({
      skill: i + 1,
      label: group.label || undefined,
      main: group.main || undefined,
      enabled: group.enabled,
      gems: group.gems.map((g) => `${g.name}${g.support ? " (support)" : ""} ${g.level ?? "?"}/${g.quality ?? 0}${g.enabled ? "" : " (off)"}`),
    })),
    items: version.summary.items.map((item) => `${item.slot}: ${item.name}${item.rarity ? ` (${item.rarity.toLowerCase()})` : ""}`),
    passives: {
      points: passives.filter((p) => !p.ascendancy && !p.free).length,
      keystones: named("Keystone"),
      notables: named("Notable"),
      ascendancy: passives.filter((p) => p.ascendancy && p.kind !== "AscendClassStart").map((p) => p.name),
    },
    passive_lines_estimated: lines(true),
    passive_lines_not_counted: lines(false),
    gear_lines_not_counted: version.summary.items.flatMap((i) => (i.skippedLines ?? []).map((l) => `${i.name}: ${l}`)),
    not_modelled: modelWarnings(version),
  };
}

export function detail(build: LabBuild, branch: string) {
  if (!(branch in build.branches)) throw new Error(`There is no branch called "${branch}". Branches: ${Object.keys(build.branches).join(", ")}.`);
  const list = history(build, branch);
  return {
    build_id: build.id,
    name: build.name,
    branch,
    branches: Object.keys(build.branches),
    history: list.slice(0, 30).map((v) => ({
      version_id: v.id,
      note: v.note,
      saved: new Date(v.created).toISOString().slice(0, 16).replace("T", " "),
      how: v.source,
      ...headline(v.stats),
    })),
    newest: list[0] ? versionView(list[0]) : undefined,
  };
}

/** A skill group's 1-based number from a number or the name of a gem in it. */
export function findSkill(summary: Summary, skill: unknown): number {
  const groups = summary.skills;
  if (skill === undefined || skill === null || skill === "") {
    const main = groups.findIndex((g) => g.main);
    if (main < 0) throw new Error("The build has no main skill; give a skill number.");
    return main + 1;
  }
  const n = typeof skill === "number" ? skill : /^\d+$/.test(String(skill).trim()) ? Number(skill) : NaN;
  if (Number.isInteger(n)) {
    if (n < 1 || n > groups.length) throw new Error(`Skill numbers go from 1 to ${groups.length}.`);
    return n;
  }
  const name = String(skill).trim().toLowerCase();
  const exact = groups.findIndex((g) => g.gems.some((gem) => !gem.support && gem.name.toLowerCase() === name));
  if (exact >= 0) return exact + 1;
  const loose = groups.findIndex((g) => g.gems.some((gem) => gem.name.toLowerCase().includes(name)));
  if (loose >= 0) return loose + 1;
  throw new Error(`No skill with a gem called "${skill}". Use get_build to see the skills.`);
}

/** The 1-based slot of a gem, by name, in a skill group. */
export function findGem(summary: Summary, group: number, gem: unknown): number {
  const gems = summary.skills[group - 1]?.gems ?? [];
  const name = String(gem ?? "").trim().toLowerCase();
  if (!name) throw new Error("Name the gem.");
  let slot = gems.findIndex((g) => g.name.toLowerCase() === name);
  if (slot < 0) slot = gems.findIndex((g) => g.name.toLowerCase().includes(name));
  if (slot < 0) throw new Error(`Skill ${group} has no gem called "${gem}". It has: ${gems.map((g) => g.name).join(", ")}.`);
  return slot + 1;
}

/** Picks a gem from a list by id or name (exact first, then a part of the name). */
export function pickByName<T extends { id: string; name: string }>(list: T[], wanted: unknown): T | undefined {
  const text = String(wanted ?? "").trim().toLowerCase();
  if (!text) return undefined;
  return (
    list.find((g) => g.id.toLowerCase() === text || g.name.toLowerCase() === text) ??
    list.find((g) => g.name.toLowerCase() === `${text} support`) ??
    list.find((g) => g.name.toLowerCase().includes(text))
  );
}

/** Old and new numbers side by side, only where they differ or matter. */
export function statChanges(before: Record<string, number>, after: Record<string, number>) {
  const out: Record<string, { before?: number; after?: number; change?: string }> = {};
  for (const { key, label } of COMPARED_STATS) {
    const a = before[key];
    const b = after[key];
    if (typeof a !== "number" && typeof b !== "number") continue;
    if (a === b && !HEADLINE.includes(key)) continue;
    const round = (x: number | undefined) => (typeof x === "number" ? Math.round(x * 10) / 10 : undefined);
    let change: string | undefined;
    if (typeof a === "number" && typeof b === "number" && a !== b) {
      const diff = b - a;
      change = `${diff > 0 ? "+" : ""}${round(diff)}${a !== 0 ? ` (${diff > 0 ? "+" : ""}${((diff / Math.abs(a)) * 100).toFixed(1)}%)` : ""}`;
    }
    out[label] = { before: round(a), after: round(b), change };
  }
  return out;
}
