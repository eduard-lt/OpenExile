// The army picker: from what the player faces to four troops and where they stand. It counts
// the game's own bonuses and nothing else; it does not play out the battle.
import type { GlyphName } from "../glyphs.ts";
import { battles, castles, troops, type Battle, type Element, type Faction, type Tag, type Troop } from "./troops.ts";

/** What the player can tap: the game's tags, and three kinds of troop that need an answer. */
export type EnemyType = Tag | "ranged" | "shield" | "hard";
export type Army = "campaign" | Faction;

export const enemyTypes: { id: EnemyType; name: string; hint: string; glyph: GlyphName }[] = [
  { id: "human", name: "Humans", hint: "Soldiers, most armies", glyph: "human" },
  { id: "beast", name: "Beasts", hint: "Serpents, apes, chimeras", glyph: "monster" },
  { id: "undead", name: "Undead", hint: "Ghouls, all Sanguar", glyph: "skull" },
  { id: "huge", name: "Gargantuan", hint: "Maulers, Behemoths", glyph: "giant" },
  { id: "light", name: "Lightweight", hint: "Kin, Cultist Archers", glyph: "feather" },
  { id: "ranged", name: "Archers, casters", hint: "Anything that shoots", glyph: "bow" },
  { id: "shield", name: "Shields", hint: "Shrug off arrows", glyph: "shield" },
  { id: "hard", name: "Stone, spirits", hint: "Gargoyles, Channelers", glyph: "stone" },
];

export const armies: { id: Army; name: string }[] = [
  { id: "campaign", name: "Campaign" },
  { id: "ezomyte", name: "Ezomyte" },
  { id: "maraketh", name: "Maraketh" },
  { id: "karui", name: "Karui" },
];

const byName = new Map(troops.map((troop) => [troop.name, troop]));
export const troopNamed = (name: string): Troop | undefined => byName.get(name);

export function isType(troop: Troop, type: EnemyType): boolean {
  if (type === "ranged") return !!troop.ranged;
  if (type === "shield" || type === "hard") return !!troop.traits?.includes(type);
  return troop.tags.includes(type);
}

/** How much of the enemy's Power is of a kind, from 0 to 1. */
function share(battle: Battle, is: (troop: Troop) => boolean): number {
  let all = 0;
  let some = 0;
  for (const [name, count] of battle.enemies) {
    const troop = byName.get(name)!;
    // Castles list the kinds of troop, not how many, so there every kind counts the same.
    const weight = battle.act ? troop.power * count : 1;
    all += weight;
    if (is(troop)) some += weight;
  }
  return some / all;
}

/** The types worth an answer in a battle: at least 15% of the enemy's Power. */
export function typesIn(battle: Battle): EnemyType[] {
  return enemyTypes.map(({ id }) => id).filter((id) => share(battle, (troop) => isType(troop, id)) >= 0.15);
}

const tagNames: Record<Tag, string> = {
  human: "Humans", beast: "Beasts", undead: "Undead", huge: "Gargantuan", light: "Lightweight",
};
const elementNames: Record<Element, string> = { fire: "Fire", cold: "Cold", lightning: "Lightning" };
/** What hurts nearly every troop with the tag twice as much. */
const weakness: Partial<Record<Tag, Element>> = { human: "fire", beast: "lightning" };

/** What a troop brings against one type, or nothing. A lower gain is a softer answer. */
export function answer(troop: Troop, type: EnemyType): { gain: number; why: string } | undefined {
  const has = (trait: NonNullable<Troop["traits"]>[number]) => troop.traits?.includes(trait);
  if (type === "ranged") {
    if (has("shield")) return { gain: 1, why: "Takes 75% less from archers" };
    if (has("hunter")) return { gain: 0.8, why: "Shoots their back row" };
    if (has("dazeBack")) return { gain: 0.8, why: "Dazes their back row" };
    return undefined;
  }
  if (type === "shield") return has("breaker") ? { gain: 1, why: "Stops them blocking" } : undefined;
  if (type === "hard") {
    return troop.element ? { gain: 1, why: `${elementNames[troop.element]} gets through` } : undefined;
  }
  if (troop.strong === type) return { gain: 1, why: `Double damage to ${tagNames[type]}` };
  if (troop.element && troop.element === weakness[type]) {
    return { gain: 0.9, why: `${elementNames[troop.element]}: double to most ${tagNames[type]}` };
  }
  return undefined;
}

/** Deals double damage to it, through a tag or an element. */
const doubles = (attacker: Troop, target: Troop): boolean =>
  (!!attacker.strong && target.tags.includes(attacker.strong)) ||
  (!!attacker.element && !!target.weak?.includes(attacker.element));

const inBack = (troop: Troop) => !!troop.ranged || !!troop.traits?.includes("hunter");

/** The picture that says what a troop is for. */
export function troopGlyph(troop: Troop): GlyphName {
  if (troop.traits?.includes("healer")) return "heart";
  if (troop.traits?.includes("shield")) return "shield";
  if (/Archer|Sharpshooter|Longbowman|Sniper/.test(troop.name)) return "bow";
  if (troop.ranged) return "staff";
  if (troop.tags.includes("beast")) return "monster";
  return troop.tags.includes("undead") ? "skull" : "sword";
}

export interface Pick {
  troop: Troop;
  row: "front" | "back";
  why: string[];
  /** Where an endgame player gets it. */
  from?: "stronghold" | "outpost";
}

/** Everyone starts with these two. */
const starters = ["Ezomyte Soldier", "Ezomyte Sharpshooter"];

/** In the campaign a troop joins after you beat it: its first battle comes before this one. */
function joinedBefore(troop: Troop, battle: Battle): boolean {
  if (starters.includes(troop.name)) return true;
  if (!troop.act || troop.act > battle.act!) return false;
  if (troop.act < battle.act!) return true;
  const first = battles.findIndex((b) => b.act === troop.act && b.enemies.some(([name]) => name === troop.name));
  return first < battles.indexOf(battle);
}

/** Troops this player could have, without the smallest ones that only fill a gap. */
function available(army: Army, battle?: Battle): Troop[] {
  return troops.filter((troop) => {
    if (troop.power < 4 || troop.army === "sanguar") return false;
    if (army !== "campaign") return troop.army === army || troop.outpost;
    return battle ? joinedBefore(troop, battle) : !!troop.act;
  });
}

/** What it does for the troops around it, when nothing on the enemy's side calls for more. */
function support(troop: Troop): string | undefined {
  if (troop.traits?.includes("healer")) return "Heals the troops next to it";
  if (troop.traits?.includes("empower")) return `Adds ${troop.element ?? "fire"} to melee next to it`;
  return undefined;
}

export interface Plan {
  picks: Pick[];
  /** Tapped types that none of the picks answers. */
  open: EnemyType[];
}

/** What to do about the types no pick answers, in one or two short lines. */
export function tipsFor(open: EnemyType[]): string[] {
  const tags = open.filter((type): type is Tag => type in tagNames).map((tag) => tagNames[tag]);
  const tips: string[] = [];
  if (tags.length) tips.push(`No double damage to ${tags.join(" or ")} here. Your strongest melee will do.`);
  if (open.includes("ranged")) tips.push("Kill their archers and casters yourself.");
  if (open.includes("shield")) tips.push("Use melee on shields: arrows barely hurt them.");
  if (open.includes("hard")) tips.push("Hit stone and spirits yourself with fire, cold or lightning.");
  return tips;
}

/** Two troops for the front and two for the back, each covering what the others leave open. */
export function plan(types: EnemyType[], army: Army, battle?: Battle, without: string[] = []): Plan {
  const need = new Map(types.map((type) => [type, battle ? share(battle, (t) => isType(t, type)) : 1]));
  const pool = available(army, battle).filter((troop) => !without.includes(troop.name));
  const picks: Pick[] = [];

  const worth = (troop: Troop): number => {
    let sum = 0;
    for (const [type, weight] of need) {
      sum += weight * (answer(troop, type)?.gain ?? 0);
      if (type === "shield" && troop.ranged) sum -= weight * 0.6;
    }
    if (support(troop)) sum += picks.some((pick) => support(pick.troop) === support(troop)) ? 0 : 0.25;
    if (battle) sum -= share(battle, (enemy) => doubles(enemy, troop)) * 0.3;
    if (army !== "campaign" && troop.army !== army) sum -= 0.05;
    // Between equals, the troop that hits and lasts most for its Power.
    return sum + Math.sqrt(troop.life * troop.damage) / troop.power / 250;
  };

  for (const row of ["front", "back", "front", "back"] as const) {
    const free = pool.filter((troop) => inBack(troop) === (row === "back") && !picks.some((p) => p.troop === troop));
    if (!free.length) continue;
    const troop = free.reduce((best, next) => (worth(next) > worth(best) ? next : best));
    const why: string[] = [];
    for (const type of types) {
      const good = answer(troop, type);
      if (!good) continue;
      why.push(good.why);
      need.set(type, need.get(type)! * 0.4);
    }
    const help = support(troop);
    if (help) why.push(help);
    if (!why.length) why.push(row === "front" ? "Holds the line" : "Damage from behind");
    picks.push({
      troop, row, why: why.slice(0, 2),
      from: army === "campaign" ? undefined : troop.army === army ? "stronghold" : "outpost",
    });
  }
  return { picks, open: types.filter((type) => !picks.some(({ troop }) => answer(troop, type))) };
}

/** The field from left to right: the best of each row holds the middle. */
export function field(picks: Pick[]): { front: Pick[]; back: Pick[] } {
  const line = (row: Pick["row"]) => {
    const two = picks.filter((pick) => pick.row === row);
    // A helper reaches the most neighbours from the middle.
    if (two[1] && support(two[1].troop) && !support(two[0]!.troop)) two.reverse();
    const [first, second = first] = two;
    return first ? [second, first, first, second] : [];
  };
  return { front: line("front"), back: line("back") };
}

/** Enemy troops the player should run to first, with the reason, best first. */
const targets: [name: string, why: string][] = [
  ["Twilight Order Priest", "heals its neighbours"],
  ["Skeleton Spriggan", "heals its neighbours"],
  ["Faridun Tormentor", "dazes your back row"],
  ["Spined Necromancer", "raises the dead"],
  ["Azak Shaman", "adds fire to its neighbours"],
  ["Lost Men Zealot", "adds lightning to its neighbours"],
  ["Wardrum Kin", "makes its line hit harder"],
  ["Ancestral Hornbearer", "makes its line hit harder"],
  ["Iron Thaumaturgist", "fire hurts most troops"],
  ["Gemling Sniper", "shoots your back row"],
];

export function firstTarget(battle: Battle): { name: string; why: string } | undefined {
  const found = targets.find(([name]) => battle.enemies.some(([enemy]) => enemy === name));
  if (found) return { name: found[0], why: found[1] };
  const shooter = battle.enemies.find(([name]) => byName.get(name)!.ranged);
  return shooter && { name: shooter[0], why: "soft, behind their front line" };
}

/** The tag that suffers most in a battle: a fifth of the enemy's Power deals it double. */
export function stayHome(battle: Battle): { tag: string; enemies: string[] } | undefined {
  let worst: { tag: string; enemies: string[]; share: number } | undefined;
  for (const tag of Object.keys(tagNames) as Tag[]) {
    const size = share(battle, (enemy) => enemy.strong === tag);
    if (size < 0.1 || size <= (worst?.share ?? 0)) continue;
    const enemies = battle.enemies.map(([name]) => name).filter((name) => byName.get(name)!.strong === tag);
    worst = { tag: tagNames[tag], enemies, share: size };
  }
  return worst && { tag: worst.tag, enemies: worst.enemies };
}

/** The battles to choose from: the campaign's, or the castles once a faction is chosen. */
export const battlesFor = (army: Army): Battle[] => (army === "campaign" ? battles : castles);
