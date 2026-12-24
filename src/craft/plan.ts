// Craft plans (roadmap Part 5, step C4): a list of steps, each one orb used once or again
// and again until it pays off, run thousands of times on pretend items. The result says how
// often the plan ends with every wanted modifier and how many of each orb it used on
// average. Plain simulation over the engine; the odds are only as good as the weights.

import {
  apply,
  bestOption,
  cannotUse,
  met,
  outcomes,
  reveal,
  revealChance,
  revealOptions,
  seeded,
  type Action,
  type Context,
  type CraftItem,
  type Want,
} from "./engine.ts";

export type Repeat = "once" | "untilBetter" | "untilDone";

export interface PlanStep {
  action: Action;
  repeat: Repeat;
  /** Most uses of this step in one try. */
  max: number;
}

export interface StepResult {
  /** Average uses per try. */
  uses: number;
  /** Share of tries where the step could not be used when reached. */
  blocked: number;
}

export interface PlanResult {
  tries: number;
  /**
   * A bone in the plan could give a wanted modifier, but no source says how often. The
   * numbers below then rest on a guess and must not be shown as odds.
   */
  unknown: boolean;
  /** Share of tries that end with every want met. */
  success: number;
  /** Share of tries that end with at least as many wants met as at the start. */
  noWorse: number;
  steps: StepResult[];
  /** A few finished items that met every want, as examples. */
  examples: CraftItem[];
}

function revealBest(ctx: Context, item: CraftItem, wants: Want[], reroll: boolean, rng: () => number): CraftItem {
  if (!item.mods.some((m) => m.hidden)) return item;
  let options = revealOptions(ctx, item, rng);
  const wanted = (list: number[]) => list.some((mod) => met(ctx, reveal(item, mod), wants) > met(ctx, item, wants));
  if (reroll && !wanted(options)) options = revealOptions(ctx, item, rng);
  const choice = bestOption(ctx, options, wants);
  return choice === undefined ? item : reveal(item, choice);
}

/** One use, revealing a bone's modifier the way a player chasing these wants would. */
function use(ctx: Context, item: CraftItem, action: Action, wants: Want[], rng: () => number): CraftItem {
  const next = apply(ctx, item, action, rng);
  return revealBest(ctx, next, wants, action.omens?.includes("abyssalEchoes") ?? false, rng);
}

/** Whether one use may reveal a wanted modifier with a chance nobody knows. */
function guesses(ctx: Context, item: CraftItem, action: Action, wants: Want[]): boolean {
  if (action.currency !== "desecrate") return false;
  const out = outcomes(ctx, item, action) ?? [];
  return out.some(
    ({ item: it }) => revealChance(ctx, it, (next) => met(ctx, next, wants) > met(ctx, it, wants)) === null,
  );
}

export function runPlan(
  ctx: Context,
  start: CraftItem,
  steps: PlanStep[],
  wants: Want[],
  tries = 2000,
  seed = 2024,
): PlanResult {
  const rng = seeded(seed);
  const uses = steps.map(() => 0);
  const blocked = steps.map(() => 0);
  let success = 0;
  let noWorse = 0;
  let unknown = false;
  const startMet = met(ctx, start, wants);
  const examples: CraftItem[] = [];
  for (let t = 0; t < tries; t++) {
    let item = start;
    steps.forEach((step, n) => {
      const limit = step.repeat === "once" ? 1 : Math.max(1, step.max);
      const before = met(ctx, item, wants);
      for (let k = 0; k < limit; k++) {
        if (cannotUse(ctx, item, step.action)) {
          if (k === 0) blocked[n]++;
          break;
        }
        unknown ||= guesses(ctx, item, step.action, wants);
        item = use(ctx, item, step.action, wants, rng);
        uses[n]++;
        const now = met(ctx, item, wants);
        if (step.repeat === "untilBetter" && now > before) break;
        if (step.repeat === "untilDone" && now === wants.length) break;
      }
    });
    const end = met(ctx, item, wants);
    if (wants.length && end === wants.length) {
      success++;
      if (examples.length < 3) examples.push(item);
    }
    if (end >= startMet) noWorse++;
  }
  return {
    tries,
    unknown,
    success: success / tries,
    noWorse: noWorse / tries,
    steps: steps.map((_, n) => ({ uses: uses[n] / tries, blocked: blocked[n] / tries })),
    examples,
  };
}
