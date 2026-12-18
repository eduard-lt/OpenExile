// Where the crafting simulator's modifier weights come from (roadmap Part 5, step C2).
//
// PoE2's game files do not hold the real weights, so every number is an estimate. The
// page lets the player pick a source:
// - a shipped source (src/data/craft-weights.json), for example Craft of Exile's estimates
//   once they allow it, or our own community file;
// - "Counted on this PC": estimated from real crafts the player records in the simulator;
// - "Equal": every tier equally likely, the honest default when nothing else is known.
//
// Estimating from records: each record says which modifiers could have rolled (the
// candidates on that item, worked out by the engine) and which one did. With weights w,
// the chance of the one that rolled is w / (sum of the candidates' w). The weights that
// make all records most likely are found with the standard minorise-maximise update
// (Hunter 2004, the Luce choice model), with a small pull towards "all equal" so a few
// records cannot swing a weight to zero or to huge numbers.

import {
  addRulesOf,
  beforeAdd,
  candidates,
  makeContext,
  type Action,
  type Context,
  type CraftData,
  type CraftItem,
  type Weights,
} from "./engine.ts";

export interface WeightSource {
  id: string;
  name: string;
  /** Shown next to the odds: who made the numbers. */
  credit: string;
  url?: string;
  weights: Weights;
  /** Weight for mods the source does not list. */
  fallback: number;
}

export const EQUAL: WeightSource = {
  id: "equal",
  name: "Equal (no weights)",
  credit: "Every tier counts as equally likely: rough.",
  weights: {},
  fallback: 1,
};

/** One real craft: the item before, the orb, and what the game gave. Mods by id. */
export interface CraftRecord {
  className: string;
  base: string;
  ilvl: number;
  rarity: CraftItem["rarity"];
  /** Mod ids on the item before, with fractured ones marked by a trailing "!". */
  mods: string[];
  action: Action;
  added: string;
  /** Chaos only: the mod it removed. */
  removed?: string;
  at: string;
}

export interface CountsFile {
  format: "openexile-craft-records";
  version: 1;
  /** Game version of the data the records were made with. */
  game: string;
  records: CraftRecord[];
}

export function recordOf(
  ctx: Context,
  item: CraftItem,
  action: Action,
  added: number,
  removed?: number,
  at = new Date().toISOString(),
): CraftRecord {
  const id = (m: number) => ctx.data.mods[m].id;
  return {
    className: item.className,
    base: item.base,
    ilvl: item.ilvl,
    rarity: item.rarity,
    mods: item.mods.filter((m) => !m.hidden).map((m) => id(m.mod) + (m.fractured ? "!" : "")),
    action: { currency: action.currency, grade: action.grade, omens: action.omens ?? [] },
    added: id(added),
    ...(removed !== undefined ? { removed: id(removed) } : {}),
    at,
  };
}

/** The candidate mod ids and the mod that rolled, or null when the record no longer fits the data. */
function choiceOf(
  data: CraftData,
  record: CraftRecord,
  cache: Map<string, Context>,
  index: Map<string, number>,
): { from: string[]; got: string } | null {
  const key = `${record.className}|${record.base}`;
  let ctx = cache.get(key);
  if (!ctx) {
    try {
      ctx = makeContext(data, record.className, record.base);
    } catch {
      return null;
    }
    cache.set(key, ctx);
  }
  const mods = [];
  for (const id of record.mods) {
    const n = index.get(id.replace(/!$/, ""));
    if (n === undefined) return null;
    mods.push({ mod: n, ...(id.endsWith("!") ? { fractured: true } : {}) });
  }
  const item: CraftItem = { className: record.className, base: record.base, ilvl: record.ilvl, rarity: record.rarity, mods };
  const rules = addRulesOf(record.action);
  if (!rules) return null;
  const removed = record.removed !== undefined ? index.get(record.removed) : undefined;
  const before = beforeAdd(item, record.action, removed);
  const from = candidates(ctx, before, rules).map((c) => data.mods[c.mod].id);
  if (!from.includes(record.added)) return null;
  return { from, got: record.added };
}

export interface Estimate {
  weights: Weights;
  /** Records used, and records that no longer fit the current game data. */
  used: number;
  skipped: number;
  /** How many times each mod was seen rolling. */
  seen: Record<string, number>;
}

/**
 * Weights from recorded crafts, scaled so a mod with no records stays at 1 (the same as
 * "Equal"). `prior` is how many pretend "equal" records each mod starts with.
 */
export function estimate(data: CraftData, records: CraftRecord[], prior = 0.5, rounds = 200): Estimate {
  const cache = new Map<string, Context>();
  const index = new Map(data.mods.map((m, n) => [m.id, n]));
  const choices = [];
  let skipped = 0;
  for (const r of records) {
    const c = choiceOf(data, r, cache, index);
    if (c) choices.push(c);
    else skipped++;
  }
  const seen: Record<string, number> = {};
  for (const c of choices) seen[c.got] = (seen[c.got] ?? 0) + 1;
  const ids = [...new Set(choices.flatMap((c) => c.from))];
  const w = new Map(ids.map((id) => [id, 1]));
  for (let round = 0; round < rounds; round++) {
    const denom = new Map<string, number>();
    for (const c of choices) {
      const total = c.from.reduce((s, id) => s + w.get(id)!, 0);
      for (const id of c.from) denom.set(id, (denom.get(id) ?? 0) + 1 / total);
    }
    let change = 0;
    for (const id of ids) {
      // The prior adds `prior` pretend wins and `prior` pretend unit-weight trials.
      const next = ((seen[id] ?? 0) + prior) / ((denom.get(id) ?? 0) + prior);
      change = Math.max(change, Math.abs(next - w.get(id)!) / w.get(id)!);
      w.set(id, next);
    }
    if (change < 1e-6) break;
  }
  const weights: Weights = {};
  for (const id of ids) weights[id] = Math.round(w.get(id)! * 1000) / 1000;
  return { weights, used: choices.length, skipped, seen };
}

export function countsFile(game: string, records: CraftRecord[]): CountsFile {
  return { format: "openexile-craft-records", version: 1, game, records };
}

/** Reads a counts file pasted by the player. Returns the records or a message. */
export function readCountsFile(text: string): CraftRecord[] | string {
  try {
    const file = JSON.parse(text) as Partial<CountsFile>;
    if (file.format !== "openexile-craft-records" || !Array.isArray(file.records)) {
      return "This is not an OpenExile craft records file.";
    }
    return file.records.filter(
      (r) => r && typeof r.base === "string" && typeof r.added === "string" && Array.isArray(r.mods) && r.action,
    );
  } catch {
    return "Could not read that text as a records file.";
  }
}

/** Shipped sources from src/data/craft-weights.json. */
export function shippedSources(file: { sources?: Partial<WeightSource>[] }): WeightSource[] {
  return (file.sources ?? [])
    .filter((s) => s.id && s.name && s.weights && Object.keys(s.weights).length)
    .map((s) => ({
      id: s.id!,
      name: s.name!,
      credit: s.credit ?? s.name!,
      url: s.url,
      weights: s.weights!,
      fallback: s.fallback ?? median(Object.values(s.weights!)),
    }));
}

function median(values: number[]): number {
  if (!values.length) return 1;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}
