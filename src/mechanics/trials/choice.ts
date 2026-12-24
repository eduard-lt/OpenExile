// How the two Trial tools weigh a penalty for one player: 0 helps you, 5 ends the run. The
// numbers are our own judgement from guides for patch 1.0 (docs/TRIALS-TEST.md), not the game's.
import type { BuildTrait } from "../build.ts";
import type { TrialArtName } from "./glyphs.ts";

export type Lane = "good" | "fine" | "bad";

export interface Choice {
  id: string;
  name: string;
  /** What it does, in a few of our own words. */
  effect: string;
  art: TrialArtName;
  danger: number;
  /** Why it is worse or better than it looks. */
  why?: string;
  /** A build that relies on any of these should stay away. */
  hurts?: readonly BuildTrait[];
  /** A build with any of these hardly notices it. */
  spares?: readonly BuildTrait[];
}

export interface Verdict<C extends Choice = Choice> {
  choice: C;
  danger: number;
  lane: Lane;
  reason: string;
}

export const laneOf = (danger: number): Lane => (danger < 2 ? "good" : danger < 4 ? "fine" : "bad");

export function verdict<C extends Choice>(choice: C, danger: number, reason: string): Verdict<C> {
  const held = Math.min(5, Math.max(0, danger));
  return { choice, danger: held, lane: laneOf(held), reason };
}

/** Least harmful first; equals keep the order they came in. */
export const rank = <C extends Choice>(verdicts: readonly Verdict<C>[]) => [...verdicts].sort((a, b) => a.danger - b.danger);

export function lanes<C extends Choice>(verdicts: readonly Verdict<C>[]): Record<Lane, Verdict<C>[]> {
  const sorted: Record<Lane, Verdict<C>[]> = { good: [], fine: [], bad: [] };
  for (const each of verdicts) sorted[each.lane].push(each);
  for (const lane of Object.values(sorted)) lane.sort((a, b) => a.choice.name.localeCompare(b.choice.name));
  return sorted;
}

/** The three on offer: a click adds one, a second click takes it back, a fourth is ignored. */
export const OFFER = 3;
export function toggleOffer(offer: readonly string[], id: string): string[] {
  if (offer.includes(id)) return offer.filter((each) => each !== id);
  return offer.length < OFFER ? [...offer, id] : [...offer];
}
