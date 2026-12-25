// Build lab, step 3: the explorer. Path of Building tries the changes (bridge.lua
// `explore_passives`, `explore_supports`); this file turns the player's choices into a goal
// and words the results. Pure functions, tested in explore.test.ts.

export interface Limit {
  stat: string;
  min: number;
}

export interface Goal {
  stat: string;
  limits: Limit[];
}

export const GOALS: { stat: string; label: string; help: string }[] = [
  { stat: "FightDamage", label: "Damage in a fight", help: "Per second: hits, poison, ignite and bleed of the main skill, the second skill you chose, the Impales your hits take out, and the extra Chaos damage of Whispers of the Damned." },
  { stat: "MainDamage", label: "Damage of the main skill", help: "Hits plus poison, ignite and bleed per second. A skill rated per use, without damage over time, counts the damage of one use." },
  { stat: "FullDPS", label: "Damage of all skills", help: "Full DPS: every skill ticked for it in Path of Building. Needs at least one ticked skill." },
  { stat: "TotalEHP", label: "Toughness", help: "Effective life: how much damage you can take, all hit types." },
  { stat: "Life", label: "Life", help: "Maximum life." },
];

export interface LimitChoices {
  /** Fire, cold and lightning stay at 75% or, if lower now, where they are. */
  keepResists: boolean;
  /** Life does not go below what the build has now. */
  keepLife: boolean;
}

const RESISTS = ["FireResist", "ColdResist", "LightningResist"];

/** The goal sent to the engine, with limits taken from the build's current stats. */
export function makeGoal(stat: string, choices: LimitChoices, current: Record<string, number>): Goal {
  const limits: Limit[] = [];
  if (choices.keepResists) {
    for (const key of RESISTS) {
      const now = current[key];
      if (typeof now === "number") limits.push({ stat: key, min: Math.min(75, Math.floor(now)) });
    }
  }
  if (choices.keepLife && typeof current.Life === "number" && current.Life > 0) {
    limits.push({ stat: "Life", min: Math.floor(current.Life) });
  }
  return { stat, limits };
}

export interface PassivePick {
  id: number;
  name: string;
  path: string[];
  cost: number;
  gain: number;
  value: number;
  broken: string[];
}

export interface PassiveCandidate {
  id: number;
  name: string;
  kind: string;
  path: string[];
  cost: number;
  value: number;
  gain: number;
  perPoint: number;
  broken: string[];
}

export interface SupportSwap {
  group: number;
  slot: number;
  from: string;
  to: string;
  gemId: string;
  value: number;
  gain: number;
  broken: string[];
  lineage?: boolean;
}

/** "+12.4%" of the starting value, or the plain change when the start is 0. */
export function gainText(gain: number, start: number): string {
  if (Math.abs(gain) < 1e-9) return "no change";
  const sign = gain > 0 ? "+" : "−";
  if (Math.abs(start) > 1e-9) return `${sign}${Math.abs((gain / Math.abs(start)) * 100).toFixed(1)}%`;
  return `${sign}${Math.abs(gain) >= 10 ? Math.round(Math.abs(gain)) : Math.abs(gain).toFixed(1)}`;
}

const STAT_WORDS: Record<string, string> = {
  FireResist: "fire resistance",
  ColdResist: "cold resistance",
  LightningResist: "lightning resistance",
  ChaosResist: "chaos resistance",
  Life: "life",
  TotalEHP: "toughness",
};

/** "lowers fire resistance and life below your limit" */
export function brokenText(broken: string[]): string {
  if (!broken.length) return "";
  const words = broken.map((s) => STAT_WORDS[s] ?? s);
  const list = words.length === 1 ? words[0] : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
  return `lowers ${list} below your limit`;
}

/** "Spell Damage, Spell Damage → Raw Power" for a path, collapsing the small steps. */
export function pathText(path: string[]): string {
  if (path.length <= 1) return path[0] ?? "";
  const last = path[path.length - 1];
  const before = path.slice(0, -1);
  return `${before.join(", ")} → ${last}`;
}

/** The note for a version saved from a passive plan. */
export function planNote(goalLabel: string, picks: PassivePick[], start: number, ascendancy = false): string {
  const points = picks.reduce((n, p) => n + p.cost, 0);
  const gain = picks.reduce((n, p) => n + p.gain, 0);
  const notables = picks.map((p) => p.name);
  return `Explorer: ${points} ${ascendancy ? "ascendancy " : ""}point${points === 1 ? "" : "s"} for ${goalLabel.toLowerCase()} (${gainText(gain, start)}): ${notables.join(", ")}`.slice(0, 200);
}

export interface RemovedPick {
  id: number;
  name: string;
  passives: string[];
  cost: number;
  loss: number;
}

/** The note for a version where spent points were moved. */
export function respecNote(goalLabel: string, removed: RemovedPick[], picks: PassivePick[], start: number, finish: number): string {
  const moved = removed.reduce((n, r) => n + r.cost, 0);
  const out = removed.map((r) => r.name).join(", ");
  const into = picks.map((p) => p.name).join(", ");
  return `Explorer: moved ${moved} point${moved === 1 ? "" : "s"} for ${goalLabel.toLowerCase()} (${gainText(finish - start, start)}): out ${out}; in ${into}`.slice(0, 200);
}

export function swapNote(swap: SupportSwap, start: number): string {
  return `Explorer: ${swap.to} instead of ${swap.from} (${gainText(swap.gain, start)})`;
}

/** A free branch name such as "explorer", "explorer 2", ... */
export function freeBranchName(existing: string[], base = "explorer"): string {
  const taken = new Set(existing.map((b) => b.toLowerCase()));
  if (!taken.has(base)) return base;
  for (let i = 2; ; i++) if (!taken.has(`${base} ${i}`)) return `${base} ${i}`;
}
