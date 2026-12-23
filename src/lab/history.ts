import type { Numbers } from "./numbers.ts";
import { pack, unpack, type PackedBuild } from "./pack.ts";

// Build lab, step 1 (docs/PLAN.md, "Build lab"): a build's history, like git for builds.
//
// Every change is a version with a note. A branch is a named line of versions, such as
// "main" or "sandstorm". Versions keep a summary of the build (passives, skills, items by
// name, and Path of Building's stats) so two versions can be compared without the engine.
// The build itself (Path of Building's XML) is stored next to it, one file per version.
//
// Pure functions: the page stores the result through the Rust commands in build_lab.rs.

/** What the engine reports about a build (bridge.lua `summary`). */
export interface Summary {
  passives: { id: number; name: string; kind: string; ascendancy?: string; weaponSet?: number; /** A campaign reward or granted by an item: costs no point. */ free?: boolean }[];
  skills: {
    label?: string;
    enabled: boolean;
    main: boolean;
    gems: {
      name: string;
      id?: string;
      artId?: string;
      support: boolean;
      level?: number;
      quality?: number;
      enabled: boolean;
      known: boolean;
    }[];
  }[];
  items: { slot: string; name: string; rarity?: string; unsupported?: number; skippedLines?: string[] }[];
  /** Lines of passives that Path of Building does not read; `estimated` ones OpenExile adds. */
  unread?: { passive: string; line: string; estimated?: boolean }[];
  /** What the damage assumes: the player's fight choices and PoB's Config tab. */
  setup?: { second?: string; share: number; ambush: boolean; broken?: boolean; assumptions: { label: string; value?: string }[] };
}

export type VersionSource = "code" | "link" | "guide" | "blank" | "paste" | "merge" | "explorer" | "edit" | "ai";

export interface Version {
  id: string;
  /** The version this one was made from; null for the first. */
  parent: string | null;
  /** For a merge: the last version of the branch that was brought in. */
  merged?: string;
  branch: string;
  note: string;
  created: number;
  source: VersionSource;
  /** What a change was about; steps in a row on the same thing are shown as one. */
  topic?: string;
  pinned?: boolean;
  className?: string;
  ascendancy?: string;
  level?: number;
  pobVersion?: string;
  stats: Record<string, number>;
  summary: Summary;
  /** Damage per skill, gear and assumptions; worked out when the version is opened. */
  numbers?: Numbers;
}

export interface LabBuild {
  /** Also the folder name, so letters, digits, - and _ only. */
  id: string;
  name: string;
  created: number;
  updated: number;
  /** The branch the player is on. */
  current: string;
  /** The step on screen, when it is not the newest of the branch. */
  at?: string;
  /** The step the numbers are compared with; the first one when not set. */
  compared?: string;
  /** Branch name -> its newest version id. */
  branches: Record<string, string>;
  versions: Version[];
}

/** What the engine knows about a version, before it gets an id and a place. */
export type Snapshot = Pick<Version, "className" | "ascendancy" | "level" | "pobVersion" | "stats" | "summary" | "numbers">;

export const MAIN = "main";
/** 2 (2026-12-23): steps share their passives, skills and items through a pool. */
export const FILE_VERSION = 2;

/** A short random id, safe for a folder or file name. */
export function newId(random: () => number = Math.random): string {
  const alphabet = "abcdefghijkmnpqrstuvwxyz23456789";
  let id = "";
  for (let i = 0; i < 10; i++) id += alphabet[Math.floor(random() * alphabet.length)];
  return id;
}

/** "" when the name is fine for a branch, else why not. */
export function checkBranchName(build: LabBuild, raw: string): string {
  const name = raw.trim();
  if (!name) return "Give the branch a name.";
  if (name.length > 40) return "Keep the name under 40 letters.";
  if (Object.keys(build.branches).some((b) => b.toLowerCase() === name.toLowerCase())) {
    return `There is already a branch called "${name}".`;
  }
  return "";
}

export function startBuild(id: string, name: string, now: number, first: Snapshot, firstId: string, source: VersionSource, note: string): LabBuild {
  const version: Version = { ...first, id: firstId, parent: null, branch: MAIN, note: note.trim() || "First version", created: now, source };
  return { id, name: name.trim() || "Untitled build", created: now, updated: now, current: MAIN, branches: { [MAIN]: firstId }, versions: [version] };
}

export function findVersion(build: LabBuild, id: string | null | undefined): Version | undefined {
  return id ? build.versions.find((v) => v.id === id) : undefined;
}

/** The newest version of the branch the player is on. */
export function headVersion(build: LabBuild): Version | undefined {
  return findVersion(build, build.branches[build.current]);
}

/** Adds a version on top of a branch (the current one by default). */
export function commit(
  build: LabBuild,
  snapshot: Snapshot,
  id: string,
  now: number,
  note: string,
  source: VersionSource,
  branch: string = build.current,
): LabBuild {
  if (!(branch in build.branches)) throw new Error(`There is no branch called "${branch}".`);
  const version: Version = { ...snapshot, id, parent: build.branches[branch], branch, note: note.trim() || "No note", created: now, source };
  return {
    ...build,
    updated: now,
    at: branch === build.current ? undefined : build.at,
    branches: { ...build.branches, [branch]: id },
    versions: [...build.versions, version],
  };
}

/** A new branch starting at a version (the current head by default); the player moves onto it. */
export function branchFrom(build: LabBuild, name: string, from: string | undefined, now: number): LabBuild {
  const problem = checkBranchName(build, name);
  if (problem) throw new Error(problem);
  const start = from ?? build.branches[build.current];
  if (!findVersion(build, start)) throw new Error("That version is not in this build.");
  const clean = name.trim();
  return { ...build, updated: now, current: clean, at: undefined, branches: { ...build.branches, [clean]: start } };
}

export function switchBranch(build: LabBuild, branch: string): LabBuild {
  if (!(branch in build.branches)) throw new Error(`There is no branch called "${branch}".`);
  return { ...build, current: branch, at: undefined };
}

/**
 * Brings one branch's newest version into another as a new version there. Builds cannot be
 * mixed line by line like code, so a merge takes the other branch's build as it is: "this
 * variant won, make it the main line".
 */
export function merge(build: LabBuild, from: string, into: string, id: string, now: number, note: string): LabBuild {
  if (from === into) throw new Error("Pick two different branches.");
  const source = findVersion(build, build.branches[from]);
  if (!source || !(into in build.branches)) throw new Error("That branch is not in this build.");
  const snapshot: Snapshot = {
    className: source.className,
    ascendancy: source.ascendancy,
    level: source.level,
    pobVersion: source.pobVersion,
    stats: source.stats,
    summary: source.summary,
    numbers: source.numbers,
  };
  const next = commit(build, snapshot, id, now, note.trim() || `Took "${from}"`, "merge", into);
  const version = next.versions[next.versions.length - 1];
  version.merged = source.id;
  return { ...next, current: into, at: undefined };
}

/** Removes a branch name; its versions stay while another branch or a merge still reaches them. */
export function deleteBranch(build: LabBuild, branch: string): LabBuild {
  if (branch === MAIN) throw new Error("The main branch stays.");
  if (!(branch in build.branches)) return build;
  const branches = { ...build.branches };
  delete branches[branch];
  const current = build.current === branch ? MAIN : build.current;
  return { ...build, branches, current, at: current === build.current ? build.at : undefined };
}

/** A branch's versions, newest first, following parents back to the first version. */
export function history(build: LabBuild, branch: string = build.current): Version[] {
  const list: Version[] = [];
  const seen = new Set<string>();
  let at = findVersion(build, build.branches[branch]);
  while (at && !seen.has(at.id)) {
    list.push(at);
    seen.add(at.id);
    at = findVersion(build, at.parent);
  }
  return list;
}

/** Version ids no branch reaches any more (after a branch was deleted), for cleaning up files. */
export function unreachable(build: LabBuild): string[] {
  const reached = new Set<string>();
  const visit = (id: string | null | undefined) => {
    while (id && !reached.has(id)) {
      reached.add(id);
      const version = findVersion(build, id);
      if (version?.merged) visit(version.merged);
      id = version?.parent;
    }
  };
  Object.values(build.branches).forEach(visit);
  return build.versions.filter((v) => !reached.has(v.id)).map((v) => v.id);
}

export function dropVersions(build: LabBuild, ids: string[]): LabBuild {
  const drop = new Set(ids);
  const keep = (id?: string) => (id && drop.has(id) ? undefined : id);
  return { ...build, at: keep(build.at), compared: keep(build.compared), versions: build.versions.filter((v) => !drop.has(v.id)) };
}

// ---- Comparing two versions ----

export interface NameCount {
  name: string;
  count: number;
}

export interface StatChange {
  key: string;
  label: string;
  from: number | undefined;
  to: number | undefined;
  /** to - from, when both are there. */
  change: number | undefined;
  /** True when the change is good for the player (more damage, more life, less taken). */
  better: boolean | undefined;
}

export interface Comparison {
  passivesAdded: NameCount[];
  passivesRemoved: NameCount[];
  pointsFrom: number;
  pointsTo: number;
  skillsAdded: string[];
  skillsRemoved: string[];
  /** Per active skill in both: supports that came or went. */
  supportsChanged: { skill: string; added: string[]; removed: string[] }[];
  itemsChanged: { slot: string; from: string | undefined; to: string | undefined }[];
  stats: StatChange[];
  /** Nothing differs in passives, skills or items. */
  same: boolean;
}

function countNames(names: string[]): NameCount[] {
  const counts = new Map<string, number>();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

function activeName(group: Summary["skills"][number]): string | undefined {
  return group.gems.find((g) => !g.support)?.name;
}

/** Stats compared, in order. `higher` says which way is better. */
export const COMPARED_STATS: { key: string; label: string; higher: boolean }[] = [
  { key: "FightDamage", label: "Damage in a fight, per second", higher: true },
  { key: "ImpaleDamage", label: "Of that from Impale", higher: true },
  { key: "WhispersDamage", label: "Of that from Whispers of the Damned", higher: true },
  { key: "MainDamage", label: "Main skill damage", higher: true },
  { key: "AverageDamage", label: "Average hit", higher: true },
  { key: "TotalDPS", label: "Hits per second (DPS)", higher: true },
  { key: "TotalDotDPS", label: "Damage over time (DPS)", higher: true },
  { key: "CritChance", label: "Crit chance", higher: true },
  { key: "CritMultiplier", label: "Crit multiplier", higher: true },
  { key: "FullDPS", label: "Full DPS (all skills)", higher: true },
  { key: "TotalEHP", label: "Effective life (all hits)", higher: true },
  { key: "Life", label: "Life", higher: true },
  { key: "EnergyShield", label: "Energy shield", higher: true },
  { key: "Mana", label: "Mana", higher: true },
  { key: "Spirit", label: "Spirit", higher: true },
  { key: "SpiritNeeded", label: "Spirit needed", higher: false },
  { key: "Str", label: "Strength", higher: true },
  { key: "Dex", label: "Dexterity", higher: true },
  { key: "Int", label: "Intelligence", higher: true },
  { key: "BlockChance", label: "Block chance", higher: true },
  { key: "SpellSuppressionChance", label: "Spell suppression", higher: true },
  { key: "Armour", label: "Armour", higher: true },
  { key: "Evasion", label: "Evasion", higher: true },
  { key: "EvadeChance", label: "Evade chance", higher: true },
  { key: "DeflectionRating", label: "Deflection rating", higher: true },
  { key: "DeflectChance", label: "Deflect chance", higher: true },
  { key: "PhysicalMaximumHitTaken", label: "Largest physical hit survived", higher: true },
  { key: "FireMaximumHitTaken", label: "Largest fire hit survived", higher: true },
  { key: "ColdMaximumHitTaken", label: "Largest cold hit survived", higher: true },
  { key: "LightningMaximumHitTaken", label: "Largest lightning hit survived", higher: true },
  { key: "ChaosMaximumHitTaken", label: "Largest chaos hit survived", higher: true },
  { key: "FireResist", label: "Fire resistance", higher: true },
  { key: "ColdResist", label: "Cold resistance", higher: true },
  { key: "LightningResist", label: "Lightning resistance", higher: true },
  { key: "ChaosResist", label: "Chaos resistance", higher: true },
  { key: "MovementSpeedMod", label: "Movement speed", higher: true },
];

/** Stats PoB keeps as a factor: 2.2 is shown as 220%. */
const FACTORS = new Set(["CritMultiplier", "MovementSpeedMod"]);
const PERCENT = /(Resist|Chance)$/;

/** A stat as the player reads it: "75%", "220%", "27,260", "1.7". */
export function formatStat(key: string, value: number | undefined): string {
  if (value === undefined) return "–";
  if (FACTORS.has(key)) return `${Math.round(value * 100)}%`;
  if (PERCENT.test(key)) return `${Number(value.toFixed(1))}%`;
  return Math.abs(value) >= 10 || Number.isInteger(value) ? Math.round(value).toLocaleString("en") : value.toFixed(1);
}

/** A saved stat that means something. Older versions stored Full DPS as 0 when it was not set up. */
function known(stats: Record<string, number>, key: string): number | undefined {
  return key === "FullDPS" && !stats.FullDPS ? undefined : stats[key];
}

/** What changed from `a` to `b`. */
export function compare(a: Version, b: Version): Comparison {
  const named = (s: Summary) => s.passives.map((p) => p.name);
  const before = new Map(a.summary.passives.map((p) => [p.id, p.name]));
  const after = new Map(b.summary.passives.map((p) => [p.id, p.name]));
  const passivesAdded = countNames([...after].filter(([id]) => !before.has(id)).map(([, n]) => n));
  const passivesRemoved = countNames([...before].filter(([id]) => !after.has(id)).map(([, n]) => n));

  const activesA = new Map<string, Summary["skills"][number]>();
  const activesB = new Map<string, Summary["skills"][number]>();
  for (const g of a.summary.skills) {
    const n = activeName(g);
    if (n && !activesA.has(n)) activesA.set(n, g);
  }
  for (const g of b.summary.skills) {
    const n = activeName(g);
    if (n && !activesB.has(n)) activesB.set(n, g);
  }
  const skillsAdded = [...activesB.keys()].filter((n) => !activesA.has(n));
  const skillsRemoved = [...activesA.keys()].filter((n) => !activesB.has(n));
  const supportsChanged: Comparison["supportsChanged"] = [];
  for (const [skill, groupB] of activesB) {
    const groupA = activesA.get(skill);
    if (!groupA) continue;
    const supA = groupA.gems.filter((g) => g.support).map((g) => g.name);
    const supB = groupB.gems.filter((g) => g.support).map((g) => g.name);
    const added = supB.filter((n) => !supA.includes(n));
    const removed = supA.filter((n) => !supB.includes(n));
    if (added.length || removed.length) supportsChanged.push({ skill, added, removed });
  }

  const itemsA = new Map(a.summary.items.map((i) => [i.slot, i.name]));
  const itemsB = new Map(b.summary.items.map((i) => [i.slot, i.name]));
  const slots = [...new Set([...itemsA.keys(), ...itemsB.keys()])];
  const itemsChanged = slots
    .filter((slot) => itemsA.get(slot) !== itemsB.get(slot))
    .map((slot) => ({ slot, from: itemsA.get(slot), to: itemsB.get(slot) }));

  const stats: StatChange[] = [];
  for (const { key, label, higher } of COMPARED_STATS) {
    const from = known(a.stats, key);
    const to = known(b.stats, key);
    if (from === undefined && to === undefined) continue;
    // Damage per use and damage per second cannot be compared.
    if (key === "MainDamage" && (a.stats.MainPerUse ?? 0) !== (b.stats.MainPerUse ?? 0)) continue;
    const change = from !== undefined && to !== undefined ? to - from : undefined;
    const better = change === undefined || Math.abs(change) < 1e-9 ? undefined : higher ? change > 0 : change < 0;
    stats.push({ key, label, from, to, change, better });
  }

  return {
    passivesAdded,
    passivesRemoved,
    pointsFrom: named(a.summary).length,
    pointsTo: named(b.summary).length,
    skillsAdded,
    skillsRemoved,
    supportsChanged,
    itemsChanged,
    stats,
    same:
      !passivesAdded.length &&
      !passivesRemoved.length &&
      !skillsAdded.length &&
      !skillsRemoved.length &&
      !supportsChanged.length &&
      !itemsChanged.length,
  };
}

/** "+12.5%" / "-3" style text for a stat change. */
export function changeText(change: StatChange): string {
  if (change.change === undefined) return change.to === undefined ? "gone" : "new";
  if (Math.abs(change.change) < 1e-9) return "same";
  const sign = change.change > 0 ? "+" : "−";
  const size = Math.abs(change.change) * (FACTORS.has(change.key) ? 100 : 1);
  const amount = size >= 1000 ? Math.round(size).toLocaleString("en") : size >= 10 ? Math.round(size).toString() : size.toFixed(1);
  if (change.from && Math.abs(change.from) > 1e-9 && !PERCENT.test(change.key) && !FACTORS.has(change.key)) {
    const pct = (change.change / Math.abs(change.from)) * 100;
    return `${sign}${amount} (${sign}${Math.abs(pct).toFixed(1)}%)`;
  }
  return `${sign}${amount}`;
}

/** Things Path of Building could not model in this version, worded for the page. */
export function modelWarnings(version: Version): string[] {
  const out: string[] = [];
  for (const item of version.summary.items) {
    if (item.unsupported) {
      const lines = item.unsupported === 1 ? "1 line" : `${item.unsupported} lines`;
      out.push(`${item.slot}: ${lines} on ${item.name} ${item.unsupported === 1 ? "is" : "are"} not counted by Path of Building.`);
    }
  }
  for (const group of version.summary.skills) {
    for (const gem of group.gems) {
      if (!gem.known) out.push(`Path of Building does not know the gem "${gem.name}".`);
    }
  }
  return out;
}

// ---- Stored file ----

/** Reads a stored build.json; throws with a reason if it is not one. */
export function readBuild(json: string): LabBuild {
  const data = JSON.parse(json) as { fileVersion?: number; build?: LabBuild | PackedBuild };
  if (!data || typeof data !== "object" || !data.build) throw new Error("Not a build lab file.");
  if ((data.fileVersion ?? 1) > FILE_VERSION) throw new Error("This build was saved by a newer OpenExile.");
  const build = "pool" in data.build ? unpack(data.build) : data.build;
  if (typeof build.id !== "string" || !Array.isArray(build.versions) || !build.branches || !(MAIN in build.branches)) {
    throw new Error("The build file is damaged.");
  }
  return build;
}

export function writeBuild(build: LabBuild): string {
  return JSON.stringify({ fileVersion: FILE_VERSION, build: pack(build) });
}
