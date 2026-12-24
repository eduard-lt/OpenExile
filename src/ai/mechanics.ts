// The Mechanics tabs for the AI connection: the same facts and the same tools as the pages,
// as data. A tab added to list.ts shows up here by itself; a tab with a tool of its own also
// needs an entry in HELPERS, which mechanics.test.ts checks.
import { answer, benchFor, choices, defencesOf, goalsOf, lords, mods, readItem, tileOf, tiles, type Bench, type Goal, type Side } from "../mechanics/abyss/bones.ts";
import { order as abyssOrder, returns as abyssReturns } from "../mechanics/abyss/scene.ts";
import { bosses, missing, progress, shelves as keyShelves, type Boss } from "../mechanics/bosses/bosses.ts";
import { CATALYSTS, LEVELS, verdict as wombVerdict, WOMBS } from "../mechanics/breach/wombs.ts";
import { TRAITS, type BuildTrait } from "../mechanics/build.ts";
import { armies, battlesFor, enemyTypes, field, firstTarget, plan as armyPlan, stayHome, tipsFor, typesIn } from "../mechanics/conquerors/army.ts";
import { troops } from "../mechanics/conquerors/troops.ts";
import { emotion, EMOTIONS, findPassives, POTENT, type Emotion, type Passive } from "../mechanics/delirium/emotions.ts";
import { advice as fogAdvice, CAP, FULL, mapsTo, now } from "../mechanics/delirium/fog.ts";
import instil from "../mechanics/delirium/instil.json" with { type: "json" };
import {
  CHAOS_FATES, CHAOS_KEYS, EXPEDITION_DOUBTS, EXPEDITION_MARKS, EXPEDITION_PATH, EXPEDITION_STEPS, EXPEDITION_TABLETS,
  FOG_SHARDS, FOG_STOPS, SEKHEMAS_FLOORS, SEKHEMAS_KEYS,
} from "../mechanics/drawn.ts";
import { RUNE_TRAITS, RUNES, sortRunes } from "../mechanics/expedition/runes.ts";
import { ATLAS, BOX_LANES, GILDED, isExtra, NAMED_BOXES, reopenCosts, SHRINE_LANES, SHRINE_SECONDS, SPIRITS, VENTOR } from "../mechanics/extras/boards.ts";
import { ADVICE, essenceName, fitsFor, FOUND, PLACES, SLOTS, VAAL, type Fit, type Slot } from "../mechanics/extras/essences.ts";
import { mechanics, shelves, type Mechanic, type MechanicId } from "../mechanics/list.ts";
import { goals, later, masterOf, masters, picks } from "../mechanics/masters/masters.ts";
import { ALTARS } from "../mechanics/ritual/altars.ts";
import { advise, feeShare, REROLL } from "../mechanics/ritual/spend.ts";
import { AFFLICTIONS, BOONS, cureFor, SEKHEMAS_TRAITS, weighAffliction } from "../mechanics/trials/afflictions.ts";
import { CHAOS_TRAITS, isBossRound, PENALTIES, ROMAN, stepNow, weigh } from "../mechanics/trials/chaos.ts";
import { rank, type Choice, type Verdict } from "../mechanics/trials/choice.ts";
import { added, PRESETS, rangeText, revives, slots, TABLETS, used, type Plan } from "../mechanics/waystones/plan.ts";
import { GOALS as TEMPLE_GOALS, joinsText, ROOMS, roomModifier, TO_CHECK, upgradeText } from "../temple/rules.ts";
import { fold, only, pick, pickAll, text, whole, type Args } from "./input.ts";
import type { Player } from "./player.ts";

export const SOURCE =
  "Player guides and the game's data on PoE2DB, read 2026-12-24 for patch 1.0 to 1.0.1. Not tested in the game yet: say so when it matters, and pass on the doubts.";

interface Helper {
  /** What it answers. */
  does: string;
  /** Each input and what it takes. All are optional unless it says so. */
  input: Record<string, string>;
  example: Args;
  run: (input: Args, player: Player) => unknown;
}

const idName = (one: { id: string; name: string }) => [one.name, one.id];
const byName = (one: { name: string }) => [one.name];
const names = (list: readonly { name: string }[]) => list.map(({ name }) => name).join(", ");
const traitList = (ids: readonly BuildTrait[]) => ids.map((id) => ({ id, name: TRAITS[id] }));
const traitInput = (ids: readonly BuildTrait[]) =>
  `What the build relies on, any of: ${ids.join(", ")}. Left out: what the player ticked in OpenExile.`;

function traits(value: unknown, known: readonly BuildTrait[], player: Player): BuildTrait[] {
  if (value === undefined) return player.build.filter((id) => known.includes(id));
  return pickAll(traitList(known), value, "build trait", (one) => [one.id, one.name]).map(({ id }) => id);
}

/** Pictures and colours mean nothing to an AI. */
const DRAWING = new Set(["glyph", "art", "colour", "shape", "left", "top", "tone", "dots", "short"]);
function plain(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(plain);
  if (!value || typeof value !== "object" || value instanceof RegExp) return value;
  return Object.fromEntries(Object.entries(value).filter(([key]) => !DRAWING.has(key)).map(([key, one]) => [key, plain(one)]));
}

const ranked = (verdicts: Verdict<Choice>[]) =>
  verdicts.map(({ choice, danger, lane, reason }) => ({
    name: choice.name, effect: choice.effect, danger, verdict: { good: "take it", fine: "careful", bad: "avoid" }[lane], why: reason,
  }));

const emotionView = (one: Emotion & { from?: string }) => ({
  name: one.name, waystone: `${one.delirious}% Delirious${one.map ? `, ${one.map}` : ""}`,
  ruby: one.jewel.ruby, sapphire: one.jewel.sapphire, emerald: one.jewel.emerald, ...(one.from ? { drops_from: one.from } : {}),
});
const fitView = (fit: Fit) => ({ essence: essenceName(fit), adds: fit.effect });
const bossView = (boss: Boss) => ({
  boss: boss.name, place: boss.place, atlas_points: boss.points, how: boss.how, drops: boss.drops,
  key: boss.pieces.map(({ name, from, count }) => ({ piece: name, count, from })),
});

export const HELPERS: Partial<Record<MechanicId, Helper>> = {
  expedition: {
    does: "Sorts the Remnant runes into: blast early, fine, and keep out of every circle, for a build.",
    input: { build: traitInput(RUNE_TRAITS) },
    example: { build: ["melee", "leech"] },
    run(input, player) {
      const build = traits(input.build, RUNE_TRAITS, player);
      const lanes = sortRunes(build);
      const view = (list: typeof lanes.early) => list.map(({ name, effect }) => `${name}: ${effect}`);
      return { build, blast_early: view(lanes.early), fine: view(lanes.fine), keep_out: view(lanes.out) };
    },
  },
  breach: {
    does: "Whether to grow a Wombgift for a goal, and which Genesis Tree passives to take.",
    input: {
      wombgift: `Required. ${names(WOMBS)}.`,
      goal: `Required when it has more than one. ${WOMBS.map((womb) => `${womb.name}: ${names(womb.goals)}`).join("; ")}.`,
      level: "The Wombgift's level, 1 to 100. Default 79.",
    },
    example: { wombgift: "Signet", goal: "Caster ring", level: 72 },
    run(input) {
      const womb = pick(WOMBS, input.wombgift, "wombgift", idName);
      const goal = womb.goals.length === 1 && !input.goal ? womb.goals[0] : pick(womb.goals, input.goal, "goal", idName);
      const level = whole(input.level, "level", 1, 100, 79);
      const band = LEVELS.filter((one) => level >= one.level).at(-1)!;
      const { grow, title, text: why } = wombVerdict(goal, band.id);
      return { wombgift: womb.name, goal: goal.name, level, grow, verdict: `${title}. ${why}`, passives: goal.passives, makes: goal.makes, result: goal.result };
    },
  },
  delirium: {
    does: "Finds the amulet Instilling (three Liquid Emotions) that gives a passive, or says what to do with a fog bank.",
    input: {
      find: "Words in the passive's name or effect, such as 'maximum Life'.",
      fog_percent: "How Delirious the fog bank is, 0 to 200. Without either input: the bank the player tracks in OpenExile.",
    },
    example: { find: "increased Movement Speed" },
    run(input, player) {
      const query = text(input.find);
      if (query) {
        const found = findPassives(instil.passives as Passive[], query, new Map());
        return {
          found: found.length,
          passives: found.slice(0, 15).map(([name, recipe, effect]) => ({ name, effect, emotions: [...recipe].map((letter) => emotion(letter).name) })),
          note: "Done at the Withered Willow; the order of the three matters. Cheaper grades come first; ask item_prices for prices.",
        };
      }
      const given = input.fog_percent !== undefined;
      const percent = given ? whole(input.fog_percent, "fog_percent", 0, CAP) : now(player.fog);
      const { title, text: why } = fogAdvice(percent);
      return { fog_percent: percent, advice: `${title}. ${why}`, maps_to_next_stage: given ? undefined : mapsTo(player.fog, percent < FULL ? FULL : CAP) };
    },
  },
  ritual: {
    does: "Buy, defer, reroll or give to the King: what the Tribute can still do for one Favour.",
    input: {
      tribute: "Required. Tribute the player has.",
      favour_cost: "The Favour's price in Tribute. Needed when they want it.",
      want: "Whether they want this Favour. Default true.",
      rerolls: "Rerolls left. Default 1.",
      reroll_cost: `Default ${REROLL}.`,
      patient_devotion: "Atlas passive Patient Devotion. Left out: as ticked in OpenExile.",
      tablets: "Ritual Tablets with cheaper deferring on the map, 0 to 3. Left out: as ticked in OpenExile.",
    },
    example: { tribute: 3200, favour_cost: 9000 },
    run(input, player) {
      const cuts = {
        devotion: typeof input.patient_devotion === "boolean" ? input.patient_devotion : player.ritual.devotion,
        tablets: whole(input.tablets, "tablets", 0, 3, player.ritual.tablets),
      };
      const want = input.want !== false;
      if (want && input.favour_cost === undefined) throw new Error("Give favour_cost, or want: false.");
      const purse = {
        ...cuts, want,
        tribute: whole(input.tribute, "tribute", 1, 1_000_000),
        cost: input.favour_cost === undefined ? null : whole(input.favour_cost, "favour_cost", 1, 1_000_000),
        rerolls: whole(input.rerolls, "rerolls", 0, 20, 1),
        rerollCost: whole(input.reroll_cost, "reroll_cost", 0, 100_000, REROLL),
      };
      const share = feeShare(cuts);
      const said = advise(purse);
      return { advice: said && `${said.title}. ${said.why}`, deferring_costs: `${share.low * 100} to ${share.high * 100}% of the price (guides disagree)` };
    },
  },
  abyss: {
    does: "Which bone and Omens an item needs, where the new modifier lands and what may be lost. With goal 'lord' and no modifier it lists the lords' modifiers the item can get.",
    input: {
      item_text: "The item as copied in the game with Ctrl+Alt+C. Fills in everything below except goal, side and modifier.",
      item: `Instead of item_text. ${names(tiles)}, or an item class such as Bows.`,
      defence: "Worn armour and shields: Armour, Evasion, Energy Shield, or two joined with ' and '.",
      item_level: "Default 65.",
      prefixes: "How many it has. Default 2.",
      suffixes: "How many it has. Default 2.",
      desecrated: "'prefix' or 'suffix' when it already has a desecrated modifier.",
      goal: "'any' (default), 'lord' for a modifier of Amanamu, Kurgal or Ulaman, or 'breach' for an otherworldly one.",
      side: "With goal 'any': 'prefix' or 'suffix'.",
      modifier: "With the other goals: words of the wanted modifier.",
    },
    example: { item: "Ring", item_level: 80, prefixes: 3, suffixes: 2, goal: "lord" },
    run(input) {
      let bench: Bench;
      let note: string | undefined;
      if (text(input.item_text)) {
        const read = readItem(text(input.item_text));
        if (typeof read === "string") throw new Error(read);
        if (read.stop) return { stop: read.stop };
        ({ bench, note } = read);
      } else {
        const wanted = fold(text(input.item));
        const cls = tiles.flatMap((tile) => tile.classes).find((one) => fold(one) === wanted);
        const tile = cls ? tiles.find(({ classes }) => classes.includes(cls))! : pick(tiles, input.item, "item", idName);
        const kinds = defencesOf(tileOf(tile.id));
        bench = benchFor(tile.id, {
          cls, high: whole(input.item_level, "item_level", 1, 100, 65) >= 65,
          prefix: whole(input.prefixes, "prefixes", 0, 3, 2), suffix: whole(input.suffixes, "suffixes", 0, 3, 2),
          old: side(input.desecrated, "desecrated"),
          defence: kinds.length && input.defence !== undefined ? pick(kinds, input.defence, "defence", (one) => [one]) : undefined,
        });
      }
      if (input.side !== undefined) bench.side = side(input.side, "side");
      const goal = input.goal === undefined ? "any" : (text(input.goal).toLowerCase() as Goal);
      if (!goalsOf(bench).includes(goal)) throw new Error(`This item has these goals: ${goalsOf(bench).join(", ")}.`);
      bench.goal = goal;
      const list = choices(bench);
      const view = (n: number) => ({ side: mods[n].side, modifier: mods[n].text, from: lords.find(({ id }) => id === mods[n].from)?.name ?? mods[n].from });
      if (text(input.modifier)) {
        const chosen = pick(list, input.modifier, "modifier", (n) => [mods[n].text]);
        bench.mod = chosen;
      } else if (goal !== "any") {
        return { goal, choices: list.map(view), next: "Call again with modifier: words of the one they want.", note };
      }
      const said = answer(bench);
      return plain({
        item: { kind: tileOf(bench.tile).name, item_class: bench.cls, defence: bench.defence || undefined, level_65_or_more: bench.high, prefixes: bench.prefix, suffixes: bench.suffix },
        wanted: bench.mod === null ? undefined : view(bench.mod),
        first_remove_the_old_one: said.light, omens_before_the_bone: said.omens, bone: said.bone, better_bone: said.ancient,
        omen_before_the_reveal: said.echoes, lands_on: said.lands, may_lose_a_random: said.loses, reveal: said.draw, certain: said.certain, note,
      });
    },
  },
  conquerors: {
    does: "Four troops against an enemy army, why each, and where they stand from left to right.",
    input: {
      army: `Who the player leads: ${armies.map(({ id }) => id).join(", ")}. Left out: as set in OpenExile.`,
      battle: "A battle's name (get_mechanic lists them): fills in the enemy.",
      enemies: `Instead of battle, what the enemy has: ${enemyTypes.map(({ id, name }) => `${id} (${name})`).join(", ")}.`,
      without: "Troops the player doesn't have. Left out: as set in OpenExile.",
    },
    example: { army: "campaign", battle: "Menacing Ritual Site" },
    run(input, player) {
      const army = input.army === undefined ? player.army : pick(armies, input.army, "army", idName).id;
      const battle = input.battle === undefined ? undefined : pick(battlesFor(army), input.battle, "battle", byName);
      const types = battle ? typesIn(battle) : pickAll(enemyTypes, input.enemies, "enemies", (one) => [one.id, one.name]).map(({ id }) => id);
      const without = input.without === undefined ? [...player.withoutTroops] : pickAll(troops, input.without, "without", byName).map(({ name }) => name);
      const result = armyPlan(types, army, battle, without);
      const places = field(result.picks);
      return {
        army, battle: battle?.name, enemy: types,
        troops: result.picks.map(({ troop, row, why, from }) => ({ name: troop.name, row, why, power: troop.power, hire_at: from })),
        front_row: places.front.map(({ troop }) => troop.name), back_row: places.back.map(({ troop }) => troop.name),
        tips: tipsFor(result.open), kill_first: battle && firstTarget(battle), leave_at_home: battle && stayHome(battle),
      };
    },
  },
  essences: {
    does: "What every Essence adds to an item, or what to do with an Essence that was found.",
    input: {
      item: `${names(Object.values(SLOTS))}.`,
      where: `Instead of item: ${PLACES.map(({ id, name }) => `'${id}' (${name.toLowerCase()})`).join(" or ")}.`,
      grade: `With where: ${FOUND.map(({ id, name }) => `'${id}' (${name.toLowerCase()})`).join(", ")}.`,
    },
    example: { item: "Boots" },
    run(input) {
      if (input.where !== undefined) {
        const place = pick(PLACES, input.where, "where", (one) => [one.id, one.name]);
        const found = pick(FOUND, input.grade, "grade", (one) => [one.id, one.name]);
        const said = ADVICE[place.id][found.id];
        return { advice: `${said.title}. ${said.why}`, use_on: said.item && `a ${said.item} item`, vaal_orb: place.id === "crystal" ? plain(VAAL) : undefined };
      }
      const slot = pick(Object.entries(SLOTS), input.item, "item", ([id, { name }]) => [name, id]);
      const { magic, rare } = fitsFor(slot[0] as Slot);
      return { item: slot[1].name, on_a_magic_item: magic.map(fitView), on_a_rare_item: rare.map(fitView) };
    },
  },
  strongboxes: {
    does: "What it costs in gold to open a box again and again.",
    input: { box: "'ventor' (Ventor's Contraption, default) or 'gilded'.", first_cost: "Gold for the first opening. Default 200." },
    example: { box: "ventor", first_cost: 200 },
    run(input) {
      const box = pick([{ id: "ventor", more: VENTOR }, { id: "gilded", more: GILDED }], input.box ?? "ventor", "box", (one) => [one.id]);
      return { box: box.id, gold_per_opening: reopenCosts(box.more, whole(input.first_cost, "first_cost", 1, 1_000_000, 200)), note: "Worked out from the middle of the increase the game shows." };
    },
  },
  shrines: {
    does: "Touch a Shrine now or save it for the map boss.",
    input: { shrine: `Required. ${SHRINE_LANES.map(({ kinds }) => names(kinds)).join(", ")}.` },
    example: { shrine: "Diamond" },
    run(input) {
      const all = SHRINE_LANES.flatMap((lane) => lane.kinds.map((kind) => ({ ...kind, lane: lane.name })));
      const found = pick(all, input.shrine, "shrine", byName);
      return { shrine: found.name, gives: found.gives, advice: found.lane, seconds: SHRINE_SECONDS };
    },
  },
  sekhemas: {
    does: "Ranks the afflictions on offer, least harmful first, for a build and the boons held.",
    input: {
      afflictions: "Required. The names on the rooms the player can choose.",
      boons: `Boons held. ${names(BOONS)}. Left out: as set in OpenExile.`,
      few_rooms_left: "True near the end of the run. Left out: as set in OpenExile.",
      build: traitInput(SEKHEMAS_TRAITS),
    },
    example: { afflictions: ["Honed Claws", "Spiked Exit", "Purple Smoke"], build: ["melee"] },
    run(input, player) {
      const offer = pickAll(AFFLICTIONS, input.afflictions, "afflictions", idName);
      if (!offer.length) throw new Error("Give the afflictions on offer.");
      const build = traits(input.build, SEKHEMAS_TRAITS, player);
      const boons = input.boons === undefined ? player.sekhemasBoons : pickAll(BOONS, input.boons, "boons", idName).map(({ id }) => id);
      const late = typeof input.few_rooms_left === "boolean" ? input.few_rooms_left : player.sekhemasLate;
      const best = rank(offer.map((one) => weighAffliction(one, build, boons, late)));
      return { build, boons, few_rooms_left: late, best_first: ranked(best).map((one, i) => ({ ...one, undone_by: cureFor(best[i].choice)?.name })) };
    },
  },
  chaos: {
    does: "Ranks the penalties on offer, least harmful first, for a build and the penalties taken so far.",
    input: {
      penalties: "Required. The three on offer.",
      taken: "Penalties taken so far this run, in order, one entry each time. Left out: as counted in OpenExile.",
      build: traitInput(CHAOS_TRAITS),
    },
    example: { penalties: ["Drought", "Volatile Fiends", "Time Paradox"], taken: ["Toxic Monsters"], build: ["melee", "flasks"] },
    run(input, player) {
      const offer = pickAll(PENALTIES, input.penalties, "penalties", idName);
      if (!offer.length) throw new Error("Give the penalties on offer.");
      const build = traits(input.build, CHAOS_TRAITS, player);
      const taken = input.taken === undefined ? player.chaosTaken : pickAll(PENALTIES, input.taken, "taken", idName).map(({ id }) => id);
      const best = rank(offer.map((one) => weigh(one, build, taken)));
      const round = taken.length + 1;
      return {
        build, round, boss_round: isBossRound(round),
        best_first: ranked(best).map((one, i) => {
          const { choice } = best[i];
          return { ...one, step: choice.steps > 1 ? `${ROMAN[stepNow(choice, taken) - 1]} of ${ROMAN[choice.steps - 1]}` : undefined };
        }),
        leave: offer.length >= 3 && best.every(({ lane }) => lane === "bad") ? "All three hurt. Leaving with the loot is an option." : undefined,
      };
    },
  },
  waystones: {
    does: "Revives, Tablet slots and what the Tablets add, for a number of Waystone modifiers.",
    input: {
      modifiers: "Required. 0 to 6 on the Waystone.",
      tablets: `In order. ${names(TABLETS)}.`,
      city_with_history_of_the_precursors: "A city map with that Atlas passive: one more slot. Default false.",
      stitch_the_flesh: "Doryani's option: one more revive. Default false.",
    },
    example: { modifiers: 5, tablets: ["Breach", "Breach"] },
    run(input) {
      const plan: Plan = {
        modifiers: whole(input.modifiers, "modifiers", 0, 6),
        tablets: pickAll(TABLETS, input.tablets, "tablets", idName).map(({ id }) => id),
        city: input.city_with_history_of_the_precursors === true, doryani: input.stitch_the_flesh === true,
      };
      const fit = used(plan);
      return {
        revives: rangeText(revives(plan)), tablet_slots: rangeText(slots(plan)),
        map_gets: added(plan).map(({ title, detail }) => `${title}. ${detail}`),
        do_not_fit: plan.tablets.length > fit.length ? plan.tablets.slice(fit.length) : undefined,
      };
    },
  },
  masters: {
    does: "Which Atlas Master and options to take for a goal.",
    input: { goal: `${goals.map(({ id, name }) => `${id} (${name})`).join(", ")}. Left out: as set in OpenExile.`, open_rows: "Rows open for that Master, 0 to 4. Left out: as set in OpenExile." },
    example: { goal: "citadels", open_rows: 3 },
    run(input, player) {
      const goal = input.goal === undefined ? goals.find(({ id }) => id === player.atlasGoal)! : pick(goals, input.goal, "goal", idName);
      const master = masterOf(goal.master);
      const rows = whole(input.open_rows, "open_rows", 0, 4, player.masterRows[goal.master]);
      return { goal: goal.name, master: master.name, open_rows: rows, take: picks(goal, rows), later: later(goal, rows), tip: goal.tip, next_row_opens_with: master.tasks[rows] };
    },
  },
  bosses: {
    does: "Which boss keys are complete and what each begun one still needs.",
    input: { have: "Pieces and how many, such as {\"Origin Spark\": 1}. Left out: as ticked in OpenExile." },
    example: { have: { "Origin Spark": 1, "Call of the Shadows": 3 } },
    run(input, player) {
      let have = player.bossKeys;
      if (input.have !== undefined) {
        if (!input.have || typeof input.have !== "object" || Array.isArray(input.have)) throw new Error("have must be pieces and how many.");
        const pieces = bosses.flatMap((boss) => boss.pieces);
        have = Object.fromEntries(Object.entries(input.have).map(([name, count]) => [pick(pieces, name, "piece", byName).name, whole(count, name, 0, 999)]));
      }
      const { ready, begun } = progress(have);
      const needs = (boss: Boss) => missing(boss, have).map(({ piece, count }) => ({ piece: piece.name, count, from: piece.from }));
      return {
        have, ready: ready.map((boss) => ({ boss: boss.name, place: boss.place })), begun: begun.map((boss) => ({ boss: boss.name, needs: needs(boss) })),
        note: "Keys can be sold. Ask item_prices what the pieces and drops are worth.",
      };
    },
  },
};

function side(value: unknown, what: string): Side | "" {
  const given = text(value).toLowerCase();
  if (given === "" || given === "prefix" || given === "suffix") return given;
  throw new Error(`${what} must be 'prefix' or 'suffix'.`);
}

/** What a tab shows beyond list.ts: tables, lists and the words on its drawings. */
const DETAILS: Partial<Record<MechanicId, () => object>> = {
  expedition: () => ({
    markers: EXPEDITION_MARKS, runes: RUNES.map(({ name, effect, lane, hurts }) => ({ name, effect, usual: { early: "blast early", fine: "fine", out: "keep out" }[lane], keep_out_for: hurts })),
    remnant_slots: ["5 or fewer: rarely worth it in a Grand Expedition", "7 or more: the best rewards", "Each rune adds a wave of monsters"],
    each_tablet_adds: EXPEDITION_TABLETS, grand_expedition: "Waystone tier 6 is the lowest allowed, tier 15 gives the most Remnants. Rarity on the map helps monsters, not chests or Remnants.",
    how_runes_pass_on: "A Remnant passes one rune to monsters dug up by later blasts.",
  }),
  breach: () => ({
    kinds: [
      { name: "Unstable Breach", how: "The ring grows. Kill to hold it open. Bar full: Rares come to the centre, sometimes with Vruun." },
      { name: "Breach Hive", how: "Run through the walls to Ailith. Waves run at Ailith from every side. Keep Ailith alive until it closes." },
    ],
    genesis_tree: "Both feed it with Hiveblood, Wombgifts and Splinters. It stands in the Monastery of the Keepers, south on the Atlas.",
    wombgifts: WOMBS.map(({ name, grows, goals: list }) => ({ name, grows, goals: list.map((goal) => ({ goal: goal.name, from_level: goal.level })) })), catalysts: CATALYSTS,
  }),
  delirium: () => ({ way: FOG_STOPS, shards: FOG_SHARDS.map((shard) => shard.text), liquid_emotions: EMOTIONS.map(emotionView), potent_emotions: POTENT.map(emotionView), upgrade: "Three of one make one of the next grade at the Reforging Bench, in the order listed. Potent ones do not." }),
  ritual: () => ({ altars: ALTARS.map(({ name, text: what }) => `${name}: ${what}`), returning_monsters: "Pay less Tribute each time they come back.", then: ["Favours: spend the Tribute", "The King takes the rest"] }),
  abyss: () => ({ order: abyssOrder, what_dies_beside_a_crack_decides: abyssReturns.map(({ dies, comes }) => ({ dies, comes })), lords, bones: tiles.map((tile) => ({ item: tile.name, bone: tile.bone, lord_omens_work: !!tile.lordOmens })) }),
  temple: () => ({
    see: "get_temple has the player's own board, cards and the best next moves.", goals: TEMPLE_GOALS,
    rooms: ROOMS.filter(({ id }) => id !== "other").map((room) => ({
      room: room.family, names_by_tier: room.tiers, does: room.effect, upgrades: upgradeText(room), may_join: joinsText(room),
      after_the_architect_only: room.restricted, at_most: room.limit, tier_1_and_3: room.tiers.length > 1 ? [roomModifier(room.id, 1), roomModifier(room.id, 3)].filter(Boolean) : undefined,
    })),
    estimates: TO_CHECK,
  }),
  conquerors: () => ({
    field: "Two rows on each side: shields and melee in front, archers, casters and healers behind. 'Adjacent' is the troops touching it, 'aligned' its whole row and column.",
    battles: battlesFor("campaign").map(({ name, act }) => ({ name, act })), castles: battlesFor("ezomyte").map(({ name }) => name), troops,
    weaknesses: "strong: deals double damage to that tag. weak: takes double from that element.",
  }),
  essences: () => ({ vaal_orb_on_the_monster: VAAL }),
  azmeri: () => ({ spirits: SPIRITS, best_chase: "Three packs touched and killed, then the Rare. Straight onto the Rare gives hardly any extra loot." }),
  strongboxes: () => ({ boxes: BOX_LANES, named_boxes: NAMED_BOXES }),
  shrines: () => ({ shrines: SHRINE_LANES, lasts_seconds: SHRINE_SECONDS }),
  exiles: () => ({ you_win: "A full set of gear drops, with every unique it fought with.", you_die: "Die once and it leaves through a portal with all of it. No second try." }),
  circles: () => ({ runes: "One circle on the map: one boss. Two circles: you see one circle and a rune, two bosses. Three: two runes, three bosses. Each rune starts the circle again." }),
  sekhemas: () => ({
    floors: SEKHEMAS_FLOORS, keys: SEKHEMAS_KEYS.map(({ levels, gives }) => ({ area_level: levels, gives })),
    honour_resistance: "Works after normal resistance: a fire hit of 1,000 is 250 after 75% fire resistance, and 63 after 75% Honour resistance.",
    afflictions: AFFLICTIONS.map(({ name, effect, major, danger, why }) => ({ name, effect, major, danger, why })), boons: BOONS.map(({ name, effect }) => ({ name, effect })), danger: "0 helps you, 5 ends the run. Our judgement, not the game's.",
  }),
  chaos: () => ({
    keys: CHAOS_KEYS.map(({ levels, gives }) => ({ area_level: levels, gives })), round_10_bosses: CHAOS_FATES, three_fates_open: "The Trialmaster, Atlas points 7 and 8",
    penalties: PENALTIES.map(({ name, effect, danger, steps, why }) => ({ name, effect, danger, steps, why })), danger: "0 helps you, 5 ends the run. Our judgement, not the game's.",
  }),
  waystones: () => ({
    by_modifiers: [0, 1, 2, 3, 4, 5, 6].map((modifiers) => ({ modifiers, revives: rangeText(revives({ modifiers, doryani: false })), tablet_slots: rangeText(slots({ modifiers, city: false })) })),
    tablets: TABLETS.map(({ name }) => name), starting_points: PRESETS.map(({ name }) => name),
  }),
  masters: () => ({ masters, goals: goals.map(({ id, name, master }) => ({ id, name, master })) }),
  bosses: () => ({ bosses: keyShelves.flatMap((shelf) => shelf.bosses).map(bossView) }),
};

export function listMechanics() {
  return {
    source: SOURCE,
    mechanics: mechanics.map((one) => ({
      id: one.id, name: one.name, group: shelves.find(({ id }) => id === one.shelf)!.name, about: one.line,
      ...(HELPERS[one.id] ? { helper: HELPERS[one.id]!.does } : one.id === "temple" ? { helper: "Use get_temple." } : {}),
    })),
    next: "get_mechanic has the facts and the helper's inputs; mechanic_helper runs the helper.",
  };
}

const find = (value: unknown): Mechanic => pick(mechanics, value, "mechanic", (one) => [one.id, one.name]);

export function getMechanic(args: Args) {
  const one = find(args.mechanic);
  const helper = HELPERS[one.id];
  const expedition = one.id === "expedition";
  return {
    id: one.id, name: one.name, about: one.line, source: SOURCE,
    picture: one.picture?.map(({ name, text: what }) => `${name}: ${what}`),
    do_this: expedition ? EXPEDITION_STEPS.map((step) => `${step.do}. ${step.why}`) : one.steps,
    numbers: one.numbers?.map(([number, what]) => `${number}: ${what}`),
    leads_to: expedition ? EXPEDITION_PATH.map((step) => `${step.name}: ${step.what}`) : one.leads,
    doubts: expedition ? EXPEDITION_DOUBTS : one.doubts,
    atlas_passives: isExtra(one.id) ? plain(ATLAS[one.id]) : undefined,
    details: plain(DETAILS[one.id]?.() ?? {}),
    helper: helper && { does: helper.does, input: helper.input, example: { mechanic: one.id, input: helper.example } },
  };
}

export function mechanicHelper(args: Args, player: Player) {
  const one = find(args.mechanic);
  const helper = HELPERS[one.id];
  if (!helper) {
    const other = one.id === "temple" ? "Use get_temple." : "get_mechanic has all there is.";
    throw new Error(`${one.name} has no helper. ${other}`);
  }
  const input = args.input ?? {};
  if (typeof input !== "object" || Array.isArray(input)) throw new Error("input must be an object.");
  only(input as Args, Object.keys(helper.input));
  return { mechanic: one.name, answer: helper.run(input as Args, player), doubts: one.doubts ?? (one.id === "expedition" ? EXPEDITION_DOUBTS : undefined), source: SOURCE };
}
