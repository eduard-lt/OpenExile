// The Currency Exchange route check: is it better to trade one currency straight for
// another, or to go through a third one? Rates come from GGG's last finished hour of the
// exchange; the player can type the ratio the game shows right now for any step.
// Read-only: the app never places orders.

import type { Pair } from "./types.ts";

/** One step of a route: give one currency, get another. */
export interface Leg {
  give: string;
  get: string;
  /** How many `get` for one `give`: the hour's average, or what the player typed. */
  rate: number;
  /** The hour's average, when the pair traded. */
  hourRate: number | null;
  /** The cheapest and dearest trades of the hour, `get` per one `give`. */
  low: number | null;
  high: number | null;
  /** How much of `give` changed hands in the hour. */
  volume: number;
  typed: boolean;
}

export interface Route {
  /** The currency in the middle, or null for the direct trade. */
  via: string | null;
  legs: Leg[];
  /** How much of the wanted currency the route gives for the amount. */
  result: number;
  /** True when the player typed every step, so the result is what the game shows now. */
  exact: boolean;
}

/** Ratios the player typed, by `legKey`. */
export type Typed = Record<string, number | undefined>;

/**
 * Below this gap in percent, a verdict built on the last hour's averages is a close call:
 * the hour's single cheapest and dearest trades are far too wild to judge by (live data on
 * 2026-12-16: Divine to Exalted from 1:5 to 1:235 around an average of 1:222).
 */
export const CLOSE = 3;

/**
 * A step only counts when the last hour moved at least this many times what the player
 * puts through it; less than that may not fill.
 */
export const DEPTH = 10;

export function legKey(give: string, get: string): string {
  return `${give}>${get}`;
}

/** Both directions of every pair, by `legKey`. */
export function rateTable(pairs: Pair[]): Map<string, Leg> {
  const table = new Map<string, Leg>();
  for (const pair of pairs) {
    if (pair.volumeA <= 0 || pair.volumeB <= 0) continue;
    const forward = pair.volumeB / pair.volumeA;
    table.set(legKey(pair.a, pair.b), {
      give: pair.a,
      get: pair.b,
      rate: forward,
      hourRate: forward,
      low: pair.low,
      high: pair.high,
      volume: pair.volumeA,
      typed: false,
    });
    table.set(legKey(pair.b, pair.a), {
      give: pair.b,
      get: pair.a,
      rate: 1 / forward,
      hourRate: 1 / forward,
      low: pair.high ? 1 / pair.high : null,
      high: pair.low ? 1 / pair.low : null,
      volume: pair.volumeB,
      typed: false,
    });
  }
  return table;
}

/** One step, with the player's typed ratio over the hour's when there is one. */
export function findLeg(table: Map<string, Leg>, give: string, get: string, typed: Typed): Leg | null {
  const key = legKey(give, get);
  const hour = table.get(key) ?? null;
  const mine = typed[key];
  if (mine !== undefined && Number.isFinite(mine) && mine > 0) {
    return {
      give,
      get,
      rate: mine,
      hourRate: hour?.rate ?? null,
      low: mine,
      high: mine,
      volume: hour?.volume ?? 0,
      typed: true,
    };
  }
  return hour;
}

function walk(via: string | null, legs: Leg[], amount: number): Route {
  const result = legs.reduce((sum, leg) => sum * leg.rate, amount);
  return { via, legs, result, exact: legs.every((leg) => leg.typed) };
}

/** Whether the hour moved too little of a step's currency for this amount to fill. */
function thin(leg: Leg, through: number): boolean {
  return !leg.typed && leg.volume < DEPTH * through;
}

export interface Routes {
  direct: Route | null;
  /** True when the direct pair traded, but too little for this amount. */
  directThin: boolean;
  /** Routes through one other currency, best first. */
  via: Route[];
  /** Routes left out because a step traded too little. */
  hidden: number;
}

/** The direct trade and every route through one of `coins`, for `amount` of `from`. */
export function routes(
  table: Map<string, Leg>,
  coins: string[],
  from: string,
  to: string,
  amount: number,
  typed: Typed = {},
): Routes {
  const empty = { direct: null, directThin: false, via: [], hidden: 0 };
  if (from === to || !(amount > 0)) return empty;
  let direct: Route | null = null;
  let directThin = false;
  const straight = findLeg(table, from, to, typed);
  if (straight) {
    if (thin(straight, amount)) directThin = true;
    else direct = walk(null, [straight], amount);
  }
  const via: Route[] = [];
  let hidden = 0;
  for (const middle of coins) {
    if (middle === from || middle === to) continue;
    const first = findLeg(table, from, middle, typed);
    const second = findLeg(table, middle, to, typed);
    if (!first || !second) continue;
    // A route the player typed a ratio into stays, so it does not vanish while they type.
    const mine = first.typed || second.typed;
    if (!mine && (thin(first, amount) || thin(second, amount * first.rate))) {
      hidden += 1;
      continue;
    }
    via.push(walk(middle, [first, second], amount));
  }
  via.sort((x, y) => y.result - x.result);
  return { direct, directThin, via, hidden };
}

export interface Verdict {
  winner: Route;
  loser: Route | null;
  /** How much more of the wanted currency the winner gives. */
  gain: number;
  percent: number;
  /**
   * False when the gap is under `CLOSE` percent and a step still uses the last hour's
   * average: the edge may be gone by the time the player trades.
   */
  clear: boolean;
}

/** Which of the direct trade and the best route gives more. */
export function compare(direct: Route | null, best: Route | null): Verdict | null {
  if (!direct && !best) return null;
  if (!direct || !best) return { winner: (direct ?? best)!, loser: null, gain: 0, percent: 0, clear: true };
  const [winner, loser] = best.result > direct.result ? [best, direct] : [direct, best];
  const gain = winner.result - loser.result;
  const percent = loser.result > 0 ? (gain / loser.result) * 100 : 0;
  return { winner, loser, gain, percent, clear: (winner.exact && loser.exact) || percent >= CLOSE };
}

/** How a typed ratio compares with the hour's average, in percent; null without both. */
export function againstHour(leg: Leg): number | null {
  if (!leg.typed || !leg.hourRate) return null;
  return ((leg.rate - leg.hourRate) / leg.hourRate) * 100;
}

function positive(text: string): number | undefined {
  const value = Number(text.trim().replace(",", "."));
  return text.trim() && Number.isFinite(value) && value > 0 ? value : undefined;
}

/**
 * A typed ratio as "get per one give": "25", "0.04", or the game's own form "1:25"
 * (give : get). Undefined when the box is empty or holds no positive number.
 */
export function readRatio(text: string): number | undefined {
  const parts = text.split(":");
  if (parts.length === 2) {
    const give = positive(parts[0]);
    const get = positive(parts[1]);
    return give && get ? get / give : undefined;
  }
  return parts.length === 1 ? positive(text) : undefined;
}
