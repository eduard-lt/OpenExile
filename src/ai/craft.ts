// The crafting simulator for the AI connection: which modifiers an item can roll, and the
// odds of every orb for the ones the player wants. The engine does the maths, not the AI.
import {
  cannotUse, info, makeContext, met, newItem, odds, shareOf,
  type Action, type Context, type CraftData, type CraftItem, type Want,
} from "../craft/engine.ts";
import { pasteItem } from "../craft/paste.ts";
import { CURRENCIES, GRADE_NAMES, NOT_YET, OMENS, type Grade, type Kind } from "../craft/rules.ts";
import { EQUAL, type WeightSource } from "../craft/weights.ts";
import { fold, only, pick, text, whole, type Args } from "./input.ts";

/** What the player has on the Crafting page. */
export interface Simulator {
  item: CraftItem | null;
  wants: Want[];
  source: WeightSource;
}
export const NO_SIMULATOR: Simulator = { item: null, wants: [], source: EQUAL };

const flat = (value: string) => value.replace(/\s*\n\s*/g, " / ");
const percent = (share: number) => Math.round(share * 1000) / 10;

function baseOf(data: CraftData, args: Args) {
  const cls = pick(data.classes, args.item_class, "item_class", (one) => [one.name]);
  const base = args.base === undefined ? cls.bases.at(-1)! : cls.bases.find((one) => fold(one.name) === fold(text(args.base)));
  if (!base) {
    const near = cls.bases.filter((one) => fold(one.name).includes(fold(text(args.base)))).slice(0, 20);
    throw new Error(`No base "${args.base}" in ${cls.name}. ${near.length ? "Close" : "Some"}: ${(near.length ? near : cls.bases.slice(-20)).map((one) => one.name).join(", ")}.`);
  }
  return { cls, base };
}

interface Family {
  family: string;
  kind: Kind;
  /** Only from an Abyssal bone. */
  bone: boolean;
  /** Tier 1 first. */
  mods: number[];
  share: number;
}

/** The base's modifiers, tiers of one kind together, as the Crafting page groups them. */
function families(ctx: Context, item: CraftItem): Family[] {
  const share = new Map([...shareOf(ctx, item, "prefix"), ...shareOf(ctx, item, "suffix")]);
  const bones = new Set(ctx.desecrated);
  const all = new Map<string, Family>();
  for (const mod of [...ctx.pool, ...ctx.desecrated]) {
    const { kind, family } = ctx.data.mods[mod];
    const bone = bones.has(mod);
    const key = `${bone}:${kind}:${family}`;
    const one = all.get(key) ?? { family, kind, bone, mods: [], share: 0 };
    one.mods.push(mod);
    one.share += share.get(mod) ?? 0;
    all.set(key, one);
  }
  for (const one of all.values()) one.mods.sort((a, b) => ctx.tiers.get(a)!.tier - ctx.tiers.get(b)!.tier);
  return [...all.values()].sort((a, b) => b.share - a.share);
}

/** "increased maximum life" finds "(40-49)% increased maximum Life": numbers and signs don't count. */
const words = (value: string) => fold(value.replace(/\([^)]*\)|[\d.+%#-]+/g, " ")).split(" ").filter(Boolean);
function matching(ctx: Context, list: Family[], query: string): Family[] {
  const wanted = words(query);
  if (!wanted.length) return [];
  const texts = (one: Family) => words(ctx.data.mods[one.mods[0]].text);
  const exact = list.filter((one) => texts(one).join(" ") === wanted.join(" "));
  return exact.length ? exact : list.filter((one) => wanted.every((word) => texts(one).includes(word)));
}

const bestRollable = (ctx: Context, one: Family, ilvl: number) => one.mods.find((mod) => ctx.data.mods[mod].level <= ilvl);

const weightsNote = (source: WeightSource) =>
  source.id === EQUAL.id
    ? "The game does not publish modifier weights. These odds count every tier as equally likely, so high tiers look more common than they are. Good for comparing orbs, not as real chances: say so."
    : `Weights: ${source.credit}`;

export function findModifiers(data: CraftData, args: Args, simulator: Simulator = NO_SIMULATOR) {
  only(args, ["item_class", "base", "item_level", "search", "kind"]);
  const { cls, base } = baseOf(data, args);
  const ilvl = whole(args.item_level, "item_level", 1, 100, 82);
  const ctx = makeContext(data, cls.name, base.name, simulator.source.weights, simulator.source.fallback);
  const query = text(args.search);
  const kind = args.kind === undefined ? undefined : pick(["prefix", "suffix"] as Kind[], args.kind, "kind", (one) => [one]);
  const all = families(ctx, newItem(cls.name, base.name, ilvl)).filter((one) => !kind || one.kind === kind);
  const found = query ? matching(ctx, all, query) : all;
  const full = found.length <= 8;
  return {
    item_class: cls.name, base: base.name, item_level: ilvl, found: found.length,
    modifiers: found.slice(0, 120).map((one) => {
      const best = bestRollable(ctx, one, ilvl);
      const shown = data.mods[best ?? one.mods[0]];
      return {
        modifier: flat(shown.text), kind: one.kind, ...(best === undefined ? { needs_item_level: data.mods[one.mods.at(-1)!].level } : { best_tier: ctx.tiers.get(best)!.tier }),
        ...(one.bone ? { only_from: `Abyssal bones${shown.lord ? ` (${shown.lord})` : ""}` } : { share_percent: percent(one.share) }),
        ...(full ? { tiers: one.mods.map((mod) => ({ tier: ctx.tiers.get(mod)!.tier, item_level: data.mods[mod].level, text: flat(data.mods[mod].text) })) } : {}),
      };
    }),
    note: `${full ? "" : "Search for one modifier to see all its tiers. "}share_percent: its share of all ${kind ? `${kind}es` : "prefixes, or of all suffixes,"} an orb can add to an empty item. ${weightsNote(simulator.source)}`,
    game_version: data.version,
  };
}

function wantsOf(ctx: Context, item: CraftItem, value: unknown): Want[] {
  if (!Array.isArray(value) || !value.length || value.length > 6) throw new Error("wants must be a list of 1 to 6 modifiers.");
  const all = families(ctx, item);
  return value.map((raw) => {
    const one: Args = raw && typeof raw === "object" ? (raw as Args) : { modifier: raw };
    only(one, ["modifier", "tier"]);
    const found = matching(ctx, all, text(one.modifier));
    const distinct = [...new Map(found.map((f) => [`${f.kind}:${f.family}`, f])).values()];
    if (distinct.length !== 1) {
      const some = distinct.slice(0, 8).map((f) => `"${flat(ctx.data.mods[f.mods[0]].text)}" (${f.kind})`).join(", ");
      throw new Error(distinct.length ? `"${one.modifier}" fits several modifiers: ${some}. Use the full text of one.` : `No modifier "${one.modifier}" on ${item.base}. find_modifiers lists them.`);
    }
    const { family, kind, mods } = distinct[0];
    return { family, kind, tier: whole(one.tier, "tier", 1, 99, ctx.tiers.get(mods.at(-1)!)!.tier) };
  });
}

function itemView(ctx: Context, item: CraftItem) {
  return {
    item_class: item.className, base: item.base, item_level: item.ilvl, rarity: item.rarity,
    modifiers: item.mods.map((mod) => {
      const tier = ctx.tiers.get(mod.mod);
      return `${info(ctx, mod).kind}: ${mod.hidden ? "hidden, not revealed yet" : flat(info(ctx, mod).text)}${tier ? ` (tier ${tier.tier} of ${tier.of})` : ""}${mod.fractured ? " (fractured)" : ""}${mod.desecrated ? " (desecrated)" : ""}`;
    }),
  };
}

/** Every orb and bone in each grade, alone and with each Omen that changes it. */
function actions(): { action: Action; name: string }[] {
  return CURRENCIES.filter(({ id }) => id !== "reset" && id !== "essence").flatMap((currency) => {
    const grades: (Grade | undefined)[] = currency.grades ? (Object.keys(currency.grades) as Grade[]) : [undefined];
    const omens = [undefined, ...OMENS.filter(({ on }) => on === currency.id)];
    return grades.flatMap((grade) =>
      omens.map((omen) => ({
        action: { currency: currency.id, ...(grade ? { grade } : {}), ...(omen ? { omens: [omen.id] } : {}) },
        name: `${grade && grade !== "normal" ? `${GRADE_NAMES[grade]} ` : ""}${currency.name}${omen ? ` with ${omen.name}` : ""}`,
      })),
    );
  });
}

export function craftOdds(data: CraftData, args: Args, simulator: Simulator = NO_SIMULATOR) {
  only(args, ["item_text", "item_class", "base", "item_level", "wants"]);
  let item: CraftItem;
  let unknown: string[] = [];
  let own = false;
  if (text(args.item_text)) {
    const read = pasteItem(data, text(args.item_text));
    if (typeof read === "string") throw new Error(read);
    ({ item, unknown } = read);
  } else if (args.item_class !== undefined) {
    const { cls, base } = baseOf(data, args);
    item = newItem(cls.name, base.name, whole(args.item_level, "item_level", 1, 100, 82));
  } else if (simulator.item) {
    item = simulator.item;
    own = true;
  } else throw new Error("Give item_text (copied with Ctrl+Alt+C), or item_class. The player has no item in the crafting simulator.");

  const ctx = makeContext(data, item.className, item.base, simulator.source.weights, simulator.source.fallback);
  const wants = args.wants === undefined && own ? simulator.wants : wantsOf(ctx, item, args.wants);
  if (!wants.length) throw new Error("Give wants: the player marked none in the simulator.");
  const rows = actions().flatMap(({ action, name }) => {
    if (cannotUse(ctx, item, action)) return [];
    const chance = odds(ctx, item, action, wants);
    return chance ? [{ use: name, chance }] : [];
  });
  const shown = (value: number | null) => (value === null ? "possible, how often is not known" : percent(value));
  const order = rows.sort((a, b) => (b.chance.better ?? 0.0001) - (a.chance.better ?? 0.0001) || a.chance.worse - b.chance.worse);
  return {
    item: { ...itemView(ctx, item), from: own ? "the player's crafting simulator" : undefined },
    not_recognised: unknown.length ? unknown : undefined,
    wants: wants.map((want) => {
      const mod = [...ctx.pool, ...ctx.desecrated].find((m) => data.mods[m].family === want.family && data.mods[m].kind === want.kind && ctx.tiers.get(m)!.tier === want.tier);
      return { modifier: mod === undefined ? want.family : flat(data.mods[mod].text), kind: want.kind, tier_or_better: want.tier };
    }),
    has_already: met(ctx, item, wants),
    next_step: order.filter(({ chance }) => chance.better !== 0).slice(0, 12).map(({ use, chance }) => ({
      use, gains_a_wanted_modifier_percent: shown(chance.better), loses_one_percent: percent(chance.worse), all_wanted_percent: shown(chance.done), estimated: chance.exact ? undefined : true,
    })),
    note: `One use each, from the item as it is. ${weightsNote(simulator.source)}`,
    essences: "Not in these odds: mechanic_helper 'essences' says which Essence adds what to an item for certain.",
    not_simulated: NOT_YET,
  };
}
