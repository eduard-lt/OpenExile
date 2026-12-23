// Build page: every change is saved as a step. The player can look at any step; changing the
// newest step of a branch continues that branch, and changing an older one starts a new
// branch, so nothing is ever overwritten. Pure functions, tested in steps.test.ts.
import { branchFrom, checkBranchName, commit, findVersion, headVersion, history, MAIN, type LabBuild, type Snapshot, type Version, type VersionSource } from "./history.ts";

/** The step on screen: the one the player picked, else the newest of the branch. */
export function viewed(build: LabBuild): Version | undefined {
  return findVersion(build, build.at) ?? headVersion(build);
}

/** The step the numbers are compared with: the one the player picked, else the first. */
export function comparedWith(build: LabBuild): Version | undefined {
  return findVersion(build, build.compared) ?? history(build).at(-1);
}

function look(build: LabBuild, branch: string, id: string): LabBuild {
  return { ...build, current: branch, at: build.branches[branch] === id ? undefined : id };
}

/** Shows a step, on its own branch where that still exists. Changes nothing in the history. */
export function select(build: LabBuild, id: string): LabBuild {
  const step = findVersion(build, id);
  if (!step) return build;
  const names = [step.branch, build.current, ...Object.keys(build.branches)];
  const branch = names.find((n) => n in build.branches && history(build, n).some((v) => v.id === id));
  return branch ? look(build, branch, id) : build;
}

export function stepBack(build: LabBuild): LabBuild | undefined {
  const parent = viewed(build)?.parent;
  return parent && findVersion(build, parent) ? look(build, build.current, parent) : undefined;
}

export function stepForward(build: LabBuild): LabBuild | undefined {
  const line = history(build);
  const at = line.findIndex((v) => v.id === viewed(build)?.id);
  return at > 0 ? look(build, build.current, line[at - 1].id) : undefined;
}

/** "Branch 1", "Branch 2"... */
export function nextBranchName(build: LabBuild): string {
  let n = 1;
  while (checkBranchName(build, `Branch ${n}`)) n++;
  return `Branch ${n}`;
}

/**
 * Saves a change made to the step `from` (the one on screen by default). `topic` says what
 * was changed, such as "skill:Viper Strike", so small steps in a row can be shown as one.
 */
export function record(
  build: LabBuild,
  snapshot: Snapshot,
  id: string,
  now: number,
  note: string,
  source: VersionSource,
  topic?: string,
  from: string | undefined = viewed(build)?.id,
): LabBuild {
  const onHead = from === build.branches[build.current];
  const base = onHead ? build : branchFrom(build, nextBranchName(build), from, now);
  const next = commit(base, snapshot, id, now, note.slice(0, 200), source);
  if (topic) next.versions[next.versions.length - 1].topic = topic;
  return { ...next, at: undefined };
}

export function renameBranch(build: LabBuild, from: string, to: string): LabBuild {
  const name = to.trim();
  if (from === MAIN || !(from in build.branches)) throw new Error("That branch cannot be renamed.");
  if (name === from) return build;
  const rest = { ...build.branches };
  delete rest[from];
  const problem = checkBranchName({ ...build, branches: rest }, name);
  if (problem) throw new Error(problem);
  return {
    ...build,
    current: build.current === from ? name : build.current,
    branches: Object.fromEntries(Object.entries(build.branches).map(([k, v]) => [k === from ? name : k, v])),
    versions: build.versions.map((v) => (v.branch === from ? { ...v, branch: name } : v)),
  };
}

export function togglePin(build: LabBuild, id: string): LabBuild {
  return { ...build, versions: build.versions.map((v) => (v.id === id ? { ...v, pinned: v.pinned ? undefined : true } : v)) };
}

export interface HistoryRow {
  step: Version;
  /** 0 for main, then one further in per branch. */
  lane: number;
  /** Branches whose newest step this is. */
  newestOn: string[];
  /** For a branch's newest step: the branch it started from. */
  startedFrom?: string;
  /** Older steps on the same thing, shown as one with this step. */
  folded: Version[];
}

/** Every step, newest first, with small steps in a row on the same thing folded together. */
export function historyRows(build: LabBuild, unfolded: ReadonlySet<string> = new Set()): HistoryRow[] {
  const names = Object.keys(build.branches);
  const children = new Map<string, number>();
  for (const v of build.versions) if (v.parent) children.set(v.parent, (children.get(v.parent) ?? 0) + 1);
  const heads = new Set(Object.values(build.branches));
  const shown = new Set([viewed(build)?.id, build.compared]);
  const origin = (branch: string) => {
    const first = build.versions.find((v) => v.branch === branch);
    return first?.parent ? findVersion(build, first.parent)?.branch : undefined;
  };
  // Saved order breaks ties, since two steps can share a moment.
  const steps = build.versions.map((step, i) => ({ step, i })).sort((a, b) => b.step.created - a.step.created || b.i - a.i);
  const rows: HistoryRow[] = [];
  let top = "";
  for (const { step } of steps) {
    const last = rows.at(-1);
    const oldest = last?.folded.at(-1) ?? last?.step;
    const joins =
      last && oldest && step.topic && step.topic === oldest.topic && oldest.parent === step.id && step.branch === oldest.branch &&
      !step.pinned && !heads.has(step.id) && !shown.has(step.id) && children.get(step.id) === 1 && !unfolded.has(top);
    if (joins) {
      last.folded.push(step);
      continue;
    }
    // An unfolded run stays unfolded down to its last step.
    if (!(oldest && unfolded.has(top) && step.topic && step.topic === oldest.topic && oldest.parent === step.id)) top = step.id;
    const newestOn = names.filter((n) => build.branches[n] === step.id);
    const from = newestOn.includes(step.branch) && step.branch !== MAIN ? origin(step.branch) : undefined;
    rows.push({ step, lane: Math.min(3, Math.max(0, names.indexOf(step.branch))), newestOn, startedFrom: from, folded: [] });
  }
  return rows;
}

export function branchLabel(name: string): string {
  return name === MAIN ? "Main" : name;
}

export interface PointCheck {
  spent: number;
  /** The most this character can have. */
  limit: number;
  over: number;
}

/**
 * Points spent against what the character can have: what Path of Building allows for the
 * level, or what the imported character already had, whichever is more.
 */
export function pointCheck(step: Version, first: Version | undefined): PointCheck | undefined {
  const { PointsSpent: spent, PointsLimit: allowed } = step.stats;
  if (spent === undefined || allowed === undefined) return undefined;
  const had = first?.stats.PointsSpent;
  const limit = had === undefined ? allowed : Math.max(allowed, had + (step.level ?? 1) - (first?.level ?? 1));
  return { spent, limit, over: Math.max(0, spent - limit) };
}
