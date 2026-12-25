// The crafting simulator's engine (roadmap Part 5). Plain maths, no AI: each currency is a
// short list of random steps ("remove one modifier", "add one modifier"), and the same
// steps either pick one result (Apply) or list every result with its chance (odds).
//
// Odds are exact when the list stays small, and estimated from many simulated tries when
// it does not (Alchemy, Greater Exaltation, bones). They are only as good as the weights:
// see "Weights" in docs/ROADMAP-ECONOMY-AI.md Part 5.

import {
  ALCHEMY_MODS,
  CURRENCY,
  FRACTURE_MIN_MODS,
  GNAWED_MAX_ILVL,
  JEWEL_RARE_LIMIT,
  LIMITS,
  MAX_DESECRATED,
  REVEAL_OPTIONS,
  type CurrencyId,
  type Grade,
  type Kind,
  type OmenId,
  type Rarity,
} from "./rules.ts";

export interface ModData {
  id: string;
  name: string;
  kind: Kind;
  /** Mods of one family are tiers of each other. */
  family: string;
  /** An item holds at most one mod of each group. */
  groups: string[];
  level: number;
  tags: string[];
  text: string;
  /** Desecrated mods: the Abyssal lord they belong to, when any. */
  lord?: string;
}

export interface CraftData {
  notice: string;
  source: string;
  version: string;
  mods: ModData[];
  pools: { prefix: number[]; suffix: number[]; desecrated: number[] }[];
  classes: { name: string; group: string; bases: { name: string; level: number; pool: number }[] }[];
}

/** Mod id -> weight. Missing ids use DEFAULT_WEIGHT. */
export type Weights = Record<string, number>;
export const DEFAULT_WEIGHT = 1;

/** A desecrated modifier not revealed yet: it holds a slot but has no modifier. */
export interface Hidden {
  kind: Kind;
  minLevel: number;
  /** Lord omen used with the bone: one reveal option comes from this lord. */
  lord?: string;
}

export interface ItemMod {
  /** Index in CraftData.mods, or -1 for a hidden desecrated modifier. */
  mod: number;
  fractured?: boolean;
  desecrated?: boolean;
  hidden?: Hidden;
}

export interface CraftItem {
  className: string;
  base: string;
  ilvl: number;
  rarity: Rarity;
  mods: ItemMod[];
}

export interface Action {
  currency: CurrencyId;
  grade?: Grade;
  omens?: OmenId[];
  /** Essence: the modifier it adds. */
  mod?: number;
}

/** A wanted modifier: any tier of this family at `tier` or better (1 is best). */
export interface Want {
  family: string;
  kind: Kind;
  tier: number;
}

/** Everything the engine needs for one base. */
export interface Context {
  data: CraftData;
  /** Mod indices that orbs can roll on this base. */
  pool: number[];
  /** Mod indices that a bone can reveal on this base. */
  desecrated: number[];
  weights: Weights;
  /** Weight for mods the source has no number for. */
  fallback: number;
  jewel: boolean;
  /** Mod index -> tier on this base (1 is best) and how many tiers the family has. */
  tiers: Map<number, { tier: number; of: number }>;
}

export function makeContext(
  data: CraftData,
  className: string,
  base: string,
  weights: Weights = {},
  fallback = DEFAULT_WEIGHT,
): Context {
  const cls = data.classes.find((c) => c.name === className);
  const entry = cls?.bases.find((b) => b.name === base);
  if (!cls || !entry) throw new Error(`Unknown base ${base} (${className})`);
  const p = data.pools[entry.pool];
  const pool = [...p.prefix, ...p.suffix];
  const desecrated = p.desecrated ?? [];
  const families = new Map<string, number[]>();
  for (const m of [...pool, ...desecrated]) {
    const key = `${data.mods[m].kind}:${data.mods[m].family}`;
    families.set(key, [...(families.get(key) ?? []), m]);
  }
  const tiers = new Map<number, { tier: number; of: number }>();
  for (const list of families.values()) {
    list.sort((a, b) => data.mods[b].level - data.mods[a].level);
    list.forEach((m, n) => tiers.set(m, { tier: n + 1, of: list.length }));
  }
  return { data, pool, desecrated, weights, fallback, jewel: className === "Jewels", tiers };
}

export function newItem(className: string, base: string, ilvl: number): CraftItem {
  return { className, base, ilvl, rarity: "normal", mods: [] };
}

const NONE: Omit<ModData, "kind"> = { id: "", name: "", family: "", groups: [], level: 0, tags: [], text: "" };

/** The modifier's data; a hidden desecrated modifier gets an empty stand-in. */
export function info(ctx: Context, m: ItemMod): ModData {
  return m.hidden ? { ...NONE, kind: m.hidden.kind, level: m.hidden.minLevel } : ctx.data.mods[m.mod];
}

const kindOf = (ctx: Context, m: ItemMod) => info(ctx, m).kind;
const count = (ctx: Context, item: CraftItem, kind: Kind) => item.mods.filter((m) => kindOf(ctx, m) === kind).length;

export function limit(ctx: Context, rarity: Rarity): number {
  return rarity === "rare" && ctx.jewel ? JEWEL_RARE_LIMIT : LIMITS[rarity];
}

function room(ctx: Context, item: CraftItem, kind: Kind) {
  return count(ctx, item, kind) < limit(ctx, item.rarity);
}

export function weightOf(ctx: Context, mod: number): number {
  return ctx.weights[ctx.data.mods[mod].id] ?? ctx.fallback;
}

// ---- Random steps -------------------------------------------------------------------

interface Option {
  item: CraftItem;
  w: number;
}
type Step = (ctx: Context, item: CraftItem) => Option[];

export interface AddRules {
  minLevel: number;
  only?: Kind;
  homogenise?: boolean;
}

/** Mods that could be added now, with their weights. */
export function candidates(ctx: Context, item: CraftItem, rules: AddRules): { mod: number; w: number }[] {
  const held = new Set(item.mods.flatMap((m) => info(ctx, m).groups));
  const tags = new Set(item.mods.flatMap((m) => info(ctx, m).tags));
  const out: { mod: number; w: number }[] = [];
  for (const mod of ctx.pool) {
    const d = ctx.data.mods[mod];
    if (d.level > item.ilvl || d.level < rules.minLevel) continue;
    if (rules.only && d.kind !== rules.only) continue;
    if (!room(ctx, item, d.kind)) continue;
    if (d.groups.some((g) => held.has(g))) continue;
    if (rules.homogenise && !d.tags.some((t) => tags.has(t))) continue;
    const w = weightOf(ctx, mod);
    if (w > 0) out.push({ mod, w });
  }
  return out;
}

const addOne =
  (rules: AddRules): Step =>
  (ctx, item) => {
    const list = candidates(ctx, item, rules);
    if (!list.length) return [{ item, w: 1 }];
    return list.map(({ mod, w }) => ({ item: { ...item, mods: [...item.mods, { mod }] }, w }));
  };

/** Adds one chosen mod when it fits (essences). */
const addChosen =
  (mod: number): Step =>
  (ctx, item) => [{ item: fits(ctx, item, mod) ? { ...item, mods: [...item.mods, { mod }] } : item, w: 1 }];

function fits(ctx: Context, item: CraftItem, mod: number): boolean {
  const d = ctx.data.mods[mod];
  const held = new Set(item.mods.flatMap((m) => info(ctx, m).groups));
  return room(ctx, item, d.kind) && !d.groups.some((g) => held.has(g));
}

interface RemoveRules {
  only?: Kind;
  lowest?: boolean;
  desecratedOnly?: boolean;
}

const removable = (ctx: Context, item: CraftItem, rules: RemoveRules) =>
  item.mods.filter(
    (m) =>
      !m.fractured &&
      (!rules.only || kindOf(ctx, m) === rules.only) &&
      (!rules.desecratedOnly || m.desecrated),
  );

const removeOne =
  (rules: RemoveRules): Step =>
  (ctx, item) => {
    let list = removable(ctx, item, rules);
    if (rules.lowest && list.length) {
      const low = Math.min(...list.map((m) => info(ctx, m).level));
      list = list.filter((m) => info(ctx, m).level === low);
    }
    if (!list.length) return [{ item, w: 1 }];
    return list.map((gone) => ({ item: { ...item, mods: item.mods.filter((m) => m !== gone) }, w: 1 }));
  };

const fractureOne: Step = (_ctx, item) =>
  item.mods
    .filter((m) => !m.desecrated)
    .map((target) => ({
      item: { ...item, mods: item.mods.map((m) => (m === target ? { ...m, fractured: true } : m)) },
      w: 1,
    }));

const setRarity =
  (rarity: Rarity, clear = false): Step =>
  (_ctx, item) => [{ item: { ...item, rarity, mods: clear ? [] : item.mods }, w: 1 }];

/** Bone, first part: on a full side (or a full item) a random modifier makes room. */
const boneRoom =
  (only?: Kind): Step =>
  (ctx, item) => {
    const free = only ? room(ctx, item, only) : room(ctx, item, "prefix") || room(ctx, item, "suffix");
    return free ? [{ item, w: 1 }] : removeOne({ only })(ctx, item);
  };

/** Bone, second part: the hidden modifier takes a free slot. */
const boneHide =
  (only: Kind | undefined, minLevel: number, lord?: string): Step =>
  (ctx, item) => {
    const sides = (only ? [only] : (["prefix", "suffix"] as Kind[])).filter(
      (kind) => room(ctx, item, kind) && revealable(ctx, item, kind, minLevel).length > 0,
    );
    if (!sides.length) return [{ item, w: 1 }];
    return sides.map((kind) => ({
      item: { ...item, mods: [...item.mods, { mod: -1, desecrated: true, hidden: { kind, minLevel, lord } }] },
      w: 1,
    }));
  };

// ---- Currencies ---------------------------------------------------------------------

function minLevel(action: Action): number {
  return CURRENCY.get(action.currency)?.grades?.[action.grade ?? "normal"] ?? 0;
}

function has(action: Action, omen: OmenId) {
  return action.omens?.includes(omen) ?? false;
}

function onlyKind(action: Action, prefix: OmenId, suffix: OmenId): Kind | undefined {
  if (has(action, prefix)) return "prefix";
  if (has(action, suffix)) return "suffix";
  return undefined;
}

const LORD_OMENS: [OmenId, string][] = [
  ["blackblooded", "Kurgal"],
  ["liege", "Amanamu"],
  ["sovereign", "Ulaman"],
];
const lordOf = (action: Action) => LORD_OMENS.find(([omen]) => has(action, omen))?.[1];

const groupOf = (ctx: Context, item: CraftItem) => ctx.data.classes.find((c) => c.name === item.className)?.group;
/** No bone works on flasks and charms. */
const takesBone = (ctx: Context, item: CraftItem) => ctx.jewel || groupOf(ctx, item) !== "Other";
/** The lord Omens name only weapon and jewellery desecration; the game refuses them on armour. */
const takesLordOmen = (ctx: Context, item: CraftItem) => ["Weapons", "Jewellery"].includes(groupOf(ctx, item) ?? "");

/** Why this action cannot be used on this item, or null when it can. */
export function cannotUse(ctx: Context, item: CraftItem, action: Action): string | null {
  const free = (kind?: Kind) =>
    kind ? room(ctx, item, kind) : room(ctx, item, "prefix") || room(ctx, item, "suffix");
  const canRemove = (rules: RemoveRules) => removable(ctx, item, rules).length > 0;
  const rules: AddRules = { minLevel: minLevel(action) };
  if (item.mods.some((m) => m.hidden) && action.currency !== "annul" && action.currency !== "reset") {
    return "Reveal the desecrated modifier first.";
  }
  switch (action.currency) {
    case "essence": {
      if (action.mod === undefined) return "Pick the modifier the essence adds.";
      const d = ctx.data.mods[action.mod];
      if (!d || !ctx.pool.includes(action.mod)) return "That modifier cannot roll on this base.";
      if (d.level > item.ilvl) return `Needs item level ${d.level}.`;
      if (action.grade === "perfect") {
        if (item.rarity !== "rare") return "A Perfect Essence needs a rare item.";
        const only = onlyKind(action, "sinistralCrystallisation", "dextralCrystallisation");
        if (!canRemove({ only })) return only ? `No ${only} that can be removed.` : "No modifier that can be removed.";
        const same = item.mods.find((m) => info(ctx, m).groups.some((g) => d.groups.includes(g)));
        if (same && (same.fractured || (only && kindOf(ctx, same) !== only))) return "The item already has a modifier of this group.";
        return null;
      }
      if (item.rarity !== "magic") return "Needs a magic item (Perfect Essence: a rare one).";
      if (!fits(ctx, { ...item, rarity: "rare" }, action.mod)) return "The item already has a modifier of this group.";
      return null;
    }
    case "desecrate": {
      if (!takesBone(ctx, item)) return "No bone works on this item.";
      if (item.rarity !== "rare") return "Needs a rare item.";
      if (item.mods.filter((m) => m.desecrated).length >= MAX_DESECRATED) return "The item already has a desecrated modifier.";
      if (action.grade === "gnawed" && item.ilvl > GNAWED_MAX_ILVL) return `Gnawed bones work up to item level ${GNAWED_MAX_ILVL}.`;
      const only = onlyKind(action, "sinistralNecromancy", "dextralNecromancy");
      const sides = only ? [only] : (["prefix", "suffix"] as Kind[]);
      const can = (lord?: string) =>
        sides.some((kind) => revealable(ctx, { ...item, mods: [] }, kind, minLevel(action), lord).length > 0);
      if (!can()) return `No ${only ?? "modifier"} this bone could add can roll here.`;
      const lord = lordOf(action);
      if (lord && !takesLordOmen(ctx, item)) return "The lords' Omens work only on weapons and jewellery.";
      if (lord && !can(lord)) return `No ${lord} ${only ?? "modifier"} can roll here at item level ${item.ilvl}.`;
      if (!free(only) && !canRemove({ only })) return "No modifier that can be removed to make room.";
      return null;
    }
    case "transmute":
      if (item.rarity !== "normal") return "Needs a normal item.";
      return addable(ctx, { ...item, rarity: "magic" }, rules);
    case "augment":
      if (item.rarity !== "magic") return "Needs a magic item.";
      if (!free()) return "The item has no free prefix or suffix.";
      return addable(ctx, item, rules);
    case "regal": {
      if (item.rarity !== "magic") return "Needs a magic item.";
      const only = onlyKind(action, "sinistralCoronation", "dextralCoronation");
      return addable(ctx, { ...item, rarity: "rare" }, { ...rules, only, homogenise: has(action, "homogenisingCoronation") });
    }
    case "alchemy":
      if (item.rarity === "rare") return "Needs a normal or magic item.";
      return addable(ctx, { ...item, rarity: "rare", mods: [] }, rules);
    case "exalt": {
      if (item.rarity !== "rare") return "Needs a rare item.";
      const only = onlyKind(action, "sinistralExaltation", "dextralExaltation");
      if (!free(only)) return only ? `The item has no free ${only}.` : "The item has no free prefix or suffix.";
      return addable(ctx, item, { ...rules, only, homogenise: has(action, "homogenisingExaltation") });
    }
    case "chaos": {
      if (item.rarity !== "rare") return "Needs a rare item.";
      const only = onlyKind(action, "sinistralErasure", "dextralErasure");
      if (!canRemove({ only })) return only ? `No ${only} that can be removed.` : "No modifier that can be removed.";
      return null;
    }
    case "annul": {
      if (item.rarity === "normal") return "Needs a magic or rare item.";
      const only = onlyKind(action, "sinistralAnnulment", "dextralAnnulment");
      if (has(action, "light") && !canRemove({ desecratedOnly: true })) return "No desecrated modifier to remove.";
      if (!canRemove({ only })) return only ? `No ${only} that can be removed.` : "No modifier that can be removed.";
      return null;
    }
    case "fracture":
      if (item.rarity !== "rare") return "Needs a rare item.";
      if (item.mods.filter((m) => !m.desecrated).length < FRACTURE_MIN_MODS) {
        return `Needs at least ${FRACTURE_MIN_MODS} modifiers that are not desecrated.`;
      }
      if (item.mods.some((m) => m.fractured)) return "The item already has a fractured modifier.";
      return null;
    case "reset":
      return null;
  }
}

function addable(ctx: Context, item: CraftItem, rules: AddRules): string | null {
  if (candidates(ctx, item, rules).length) return null;
  if (rules.minLevel > item.ilvl) return `Item level ${item.ilvl} is below this orb's minimum modifier level ${rules.minLevel}.`;
  return "No modifier can roll with these choices.";
}

function steps(action: Action): Step[] {
  const rules: AddRules = { minLevel: minLevel(action) };
  switch (action.currency) {
    case "essence":
      if (action.grade === "perfect") {
        return [
          removeOne({ only: onlyKind(action, "sinistralCrystallisation", "dextralCrystallisation") }),
          addChosen(action.mod!),
        ];
      }
      return [setRarity("rare"), addChosen(action.mod!)];
    case "desecrate": {
      const only = onlyKind(action, "sinistralNecromancy", "dextralNecromancy");
      return [boneRoom(only), boneHide(only, minLevel(action), lordOf(action))];
    }
    case "transmute":
      return [setRarity("magic"), addOne(rules)];
    case "augment":
      return [addOne(rules)];
    case "regal":
      return [
        setRarity("rare"),
        addOne({
          ...rules,
          only: onlyKind(action, "sinistralCoronation", "dextralCoronation"),
          homogenise: has(action, "homogenisingCoronation"),
        }),
      ];
    case "alchemy":
      return [setRarity("rare", true), ...Array.from({ length: ALCHEMY_MODS }, () => addOne(rules))];
    case "exalt": {
      const add = addOne({
        ...rules,
        only: onlyKind(action, "sinistralExaltation", "dextralExaltation"),
        homogenise: has(action, "homogenisingExaltation"),
      });
      return has(action, "greaterExaltation") ? [add, add] : [add];
    }
    case "chaos":
      return [
        removeOne({ only: onlyKind(action, "sinistralErasure", "dextralErasure"), lowest: has(action, "whittling") }),
        addOne(rules),
      ];
    case "annul":
      return [
        removeOne({
          only: onlyKind(action, "sinistralAnnulment", "dextralAnnulment"),
          desecratedOnly: has(action, "light"),
        }),
      ];
    case "fracture":
      return [fractureOne];
    case "reset":
      return [setRarity("normal", true)];
  }
}

/** The add rules an action uses, for recording real crafts. Null for actions that add nothing. */
export function addRulesOf(action: Action): AddRules | null {
  const rules: AddRules = { minLevel: minLevel(action) };
  switch (action.currency) {
    case "transmute":
    case "augment":
    case "chaos":
      return rules;
    case "regal":
      return {
        ...rules,
        only: onlyKind(action, "sinistralCoronation", "dextralCoronation"),
        homogenise: has(action, "homogenisingCoronation"),
      };
    case "exalt":
      return has(action, "greaterExaltation")
        ? null
        : {
            ...rules,
            only: onlyKind(action, "sinistralExaltation", "dextralExaltation"),
            homogenise: has(action, "homogenisingExaltation"),
          };
    default:
      return null;
  }
}

/**
 * The item before the random add of a recordable action: rarity changed, and for Chaos the
 * removed mod gone. The candidates at that point are what the game picked from.
 */
export function beforeAdd(item: CraftItem, action: Action, removed?: number): CraftItem {
  switch (action.currency) {
    case "transmute":
      return { ...item, rarity: "magic" };
    case "regal":
      return { ...item, rarity: "rare" };
    case "chaos": {
      const gone = item.mods.findIndex((m) => m.mod === removed && !m.fractured);
      return { ...item, mods: item.mods.filter((_, n) => n !== gone) };
    }
    default:
      return item;
  }
}

/** Use an action with a known result (what the game really gave): records stay honest. */
export function applyKnown(ctx: Context, item: CraftItem, action: Action, added: number, removed?: number): CraftItem {
  const why = cannotUse(ctx, item, action);
  if (why) throw new Error(why);
  const rules = addRulesOf(action);
  if (!rules) throw new Error("Only single-modifier orbs can be recorded.");
  const before = beforeAdd(item, action, removed);
  if (action.currency === "chaos" && before.mods.length === item.mods.length) throw new Error("Pick the modifier Chaos removed.");
  if (!candidates(ctx, before, rules).some((c) => c.mod === added)) throw new Error("That modifier cannot roll here.");
  return { ...before, mods: [...before.mods, { mod: added }] };
}

/** One random use. Throws when the action cannot be used. */
export function apply(ctx: Context, item: CraftItem, action: Action, rng: () => number = Math.random): CraftItem {
  const why = cannotUse(ctx, item, action);
  if (why) throw new Error(why);
  let now = item;
  for (const step of steps(action)) now = pickItem(step(ctx, now), rng);
  return now;
}

function pick<T extends { w: number }>(options: T[], rng: () => number): T {
  const total = options.reduce((s, o) => s + o.w, 0);
  let r = rng() * total;
  for (const o of options) {
    r -= o.w;
    if (r < 0) return o;
  }
  return options[options.length - 1];
}

const pickItem = (options: Option[], rng: () => number) => pick(options, rng).item;

// ---- Revealing a desecrated modifier -----------------------------------------------

/**
 * Mods that a hidden modifier of this side could become: the ordinary ones of the base and
 * the ones only bones add. With a lord, only that lord's.
 */
export function revealable(ctx: Context, item: CraftItem, kind: Kind, minLevel: number, lord?: string): number[] {
  const held = new Set(item.mods.filter((m) => !m.hidden).flatMap((m) => info(ctx, m).groups));
  return [...ctx.pool, ...ctx.desecrated].filter((mod) => {
    const d = ctx.data.mods[mod];
    return (
      weightOf(ctx, mod) > 0 &&
      d.kind === kind &&
      d.level <= item.ilvl &&
      d.level >= minLevel &&
      (!lord || d.lord === lord) &&
      !d.groups.some((g) => held.has(g))
    );
  });
}

/**
 * Three different options for the hidden modifier, as an example. The draw is even because
 * no source says how often ordinary and lord modifiers come up, so never count odds from it:
 * see revealChance.
 */
export function revealOptions(ctx: Context, item: CraftItem, rng: () => number = Math.random): number[] {
  const hidden = item.mods.find((m) => m.hidden)?.hidden;
  if (!hidden) return [];
  const list = revealable(ctx, item, hidden.kind, hidden.minLevel);
  const out: number[] = [];
  if (hidden.lord) {
    const lordList = revealable(ctx, item, hidden.kind, hidden.minLevel, hidden.lord);
    if (lordList.length) out.push(lordList[Math.floor(rng() * lordList.length)]);
  }
  const rest = list.filter((m) => !out.includes(m));
  while (out.length < REVEAL_OPTIONS && rest.length) out.push(rest.splice(Math.floor(rng() * rest.length), 1)[0]);
  return out;
}

/** The player picks one option: the hidden modifier becomes it. */
export function reveal(item: CraftItem, mod: number): CraftItem {
  return { ...item, mods: item.mods.map((m) => (m.hidden ? { mod, desecrated: true } : m)) };
}

// ---- Odds ---------------------------------------------------------------------------

export function keyOf(item: CraftItem): string {
  const mods = item.mods
    .map((m) => (m.hidden ? `h${m.hidden.kind}` : `${m.mod}${m.fractured ? "f" : ""}${m.desecrated ? "d" : ""}`))
    .sort();
  return `${item.rarity}|${mods.join(",")}`;
}

export interface Outcome {
  item: CraftItem;
  p: number;
}

/** Above this many results, odds are estimated by simulation instead. */
const EXACT_CAP = 20000;
export const TRIES = 4000;

/** Every result of one use with its chance, or null when the list would be too long. */
export function outcomes(ctx: Context, item: CraftItem, action: Action): Outcome[] | null {
  let dist = new Map<string, Outcome>([[keyOf(item), { item, p: 1 }]]);
  for (const step of steps(action)) {
    const next = new Map<string, Outcome>();
    for (const { item: it, p } of dist.values()) {
      const options = step(ctx, it);
      const total = options.reduce((s, o) => s + o.w, 0);
      for (const o of options) {
        const key = keyOf(o.item);
        const prev = next.get(key);
        if (prev) prev.p += (p * o.w) / total;
        else next.set(key, { item: o.item, p: (p * o.w) / total });
      }
      if (next.size > EXACT_CAP) return null;
    }
    dist = next;
  }
  return [...dist.values()];
}

function meets(ctx: Context, mod: number, want: Want): boolean {
  const d = ctx.data.mods[mod];
  return d.family === want.family && d.kind === want.kind && (ctx.tiers.get(mod)?.tier ?? 99) <= want.tier;
}

/** How many wants the item meets. */
export function met(ctx: Context, item: CraftItem, wants: Want[]): number {
  return wants.filter((want) => item.mods.some((m) => !m.hidden && meets(ctx, m.mod, want))).length;
}

/** The option a player chasing these wants would pick: a wanted one if offered. */
export function bestOption(ctx: Context, options: number[], wants: Want[]): number | undefined {
  return options.find((mod) => wants.some((w) => meets(ctx, mod, w))) ?? options[0];
}

export interface Odds {
  /** Chance to meet more wants than now; null when it is not known (bones). */
  better: number | null;
  /** Chance to meet fewer wants than now. */
  worse: number;
  /** Chance to meet every want; null when it is not known (bones). */
  done: number | null;
  exact: boolean;
}

/** Seeded random numbers so the same question gives the same estimate. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Odds of one use. For a bone, the loss is counted when it makes room; the gain is only
 * given when it is certain either way.
 */
export function odds(ctx: Context, item: CraftItem, action: Action, wants: Want[]): Odds | null {
  if (cannotUse(ctx, item, action)) return null;
  const now = met(ctx, item, wants);
  if (action.currency === "desecrate") {
    const o: Odds = { better: 0, worse: 0, done: 0, exact: true };
    const add = (sum: number | null, p: number, chance: number | null) =>
      sum === null || chance === null ? null : sum + p * chance;
    for (const { item: it, p } of outcomes(ctx, item, action)!) {
      if (met(ctx, it, wants) < now) o.worse += p;
      o.better = add(o.better, p, revealChance(ctx, it, (next) => met(ctx, next, wants) > now));
      o.done = add(o.done, p, revealChance(ctx, it, (next) => wants.length > 0 && met(ctx, next, wants) === wants.length));
    }
    return o;
  }
  const score = (list: Outcome[], exact: boolean): Odds => {
    const o = { better: 0, worse: 0, done: 0, exact };
    for (const { item: it, p } of list) {
      const m = met(ctx, it, wants);
      if (m > now) o.better += p;
      if (m < now) o.worse += p;
      if (wants.length && m === wants.length) o.done += p;
    }
    return o;
  };
  const exact = outcomes(ctx, item, action);
  if (exact) return score(exact, true);
  const rng = seeded(12345);
  const tries: Outcome[] = [];
  for (let n = 0; n < TRIES; n++) {
    tries.push({ item: apply(ctx, item, action, rng), p: 1 / TRIES });
  }
  return score(tries, false);
}

/**
 * Chance that one of the reveal's three options makes a good item: 1 when every draw has
 * one, 0 when none can, null in between, because no source says how often ordinary and lord
 * modifiers come up.
 */
export function revealChance(ctx: Context, item: CraftItem, good: (next: CraftItem) => boolean): 0 | 1 | null {
  const hidden = item.mods.find((m) => m.hidden)?.hidden;
  if (!hidden) return 0;
  const isGood = (mod: number) => good(reveal(item, mod));
  const list = revealable(ctx, item, hidden.kind, hidden.minLevel);
  const others = list.filter((mod) => !isGood(mod)).length;
  if (others === list.length) return 0;
  if (others < REVEAL_OPTIONS) return 1;
  const lordList = hidden.lord ? revealable(ctx, item, hidden.kind, hidden.minLevel, hidden.lord) : [];
  return lordList.length && lordList.every(isGood) ? 1 : null;
}

/** Chance that a mod of each wanted family rolls, for the pool list. */
export function shareOf(ctx: Context, item: CraftItem, kind: Kind, minLevel = 0): Map<number, number> {
  const probe: CraftItem = { ...item, rarity: "rare", mods: [] };
  const list = candidates(ctx, probe, { minLevel, only: kind });
  const total = list.reduce((s, c) => s + c.w, 0);
  return new Map(list.map((c) => [c.mod, total ? c.w / total : 0]));
}

