// Gear searches for the campaign and vendor builders.
import gearData from "../data/gear-lines.json" with { type: "json" };
import { leastShared } from "./search.ts";

export interface GearStat {
  id: string;
  label: string;
  group: string;
  /** Lines in gear-lines.json that count as this stat. */
  lines: string[];
  /** Offered on the campaign page (leveling). */
  campaign?: boolean;
  /** Can be filtered by a minimum value (whole numbers only). */
  minimum?: boolean;
}

const res = (element: string): string[] => [
  `+#% to ${element} Resistance`,
  ...(element === "Chaos"
    ? ["+#% to Fire and Chaos Resistances", "+#% to Cold and Chaos Resistances", "+#% to Lightning and Chaos Resistances"]
    : [`+#% to ${element} and Chaos Resistances`, "+#% to all Elemental Resistances"]),
];

const level = (skills: string) => [`+# to Level of all ${skills} Skills`];

export const GEAR_STATS: GearStat[] = [
  { id: "life", label: "Maximum Life", group: "Life and defence", lines: ["+# to maximum Life"], campaign: true, minimum: true },
  { id: "mana", label: "Maximum Mana", group: "Life and defence", lines: ["+# to maximum Mana"], minimum: true },
  { id: "es", label: "Maximum Energy Shield", group: "Life and defence", lines: ["+# to maximum Energy Shield"], minimum: true },
  { id: "spirit", label: "Spirit", group: "Life and defence", lines: ["+# to Spirit"], minimum: true },
  { id: "movement", label: "Movement Speed", group: "Life and defence", lines: ["#% increased Movement Speed"], campaign: true, minimum: true },

  { id: "fireRes", label: "Fire Resistance", group: "Resistances", lines: res("Fire"), campaign: true, minimum: true },
  { id: "coldRes", label: "Cold Resistance", group: "Resistances", lines: res("Cold"), campaign: true, minimum: true },
  { id: "lightningRes", label: "Lightning Resistance", group: "Resistances", lines: res("Lightning"), campaign: true, minimum: true },
  { id: "chaosRes", label: "Chaos Resistance", group: "Resistances", lines: res("Chaos"), minimum: true },
  { id: "allRes", label: "All Elemental Resistances", group: "Resistances", lines: ["+#% to all Elemental Resistances"], minimum: true },

  { id: "spellLevels", label: "+Levels of all Spell Skills", group: "Skill levels", lines: level("Spell"), campaign: true },
  { id: "meleeLevels", label: "+Levels of all Melee Skills", group: "Skill levels", lines: level("Melee"), campaign: true },
  { id: "projectileLevels", label: "+Levels of all Projectile Skills", group: "Skill levels", lines: level("Projectile"), campaign: true },
  { id: "minionLevels", label: "+Levels of all Minion Skills", group: "Skill levels", lines: level("Minion"), campaign: true },
  { id: "fireSpellLevels", label: "+Levels of Fire Spell Skills", group: "Skill levels", lines: level("Fire Spell") },
  { id: "coldSpellLevels", label: "+Levels of Cold Spell Skills", group: "Skill levels", lines: level("Cold Spell") },
  { id: "lightningSpellLevels", label: "+Levels of Lightning Spell Skills", group: "Skill levels", lines: level("Lightning Spell") },
  { id: "chaosSpellLevels", label: "+Levels of Chaos Spell Skills", group: "Skill levels", lines: level("Chaos Spell") },
  { id: "physicalSpellLevels", label: "+Levels of Physical Spell Skills", group: "Skill levels", lines: level("Physical Spell") },

  { id: "physicalPercent", label: "% increased Physical Damage", group: "Damage", lines: ["#% increased Physical Damage"], campaign: true, minimum: true },
  { id: "addedPhysical", label: "Adds Physical Damage", group: "Damage", lines: ["Adds # to # Physical Damage", "Adds # to # Physical Damage to Attacks"], campaign: true },
  {
    id: "addedElemental",
    label: "Adds Fire, Cold or Lightning Damage",
    group: "Damage",
    lines: [
      "Adds # to # Fire Damage",
      "Adds # to # Fire damage to Attacks",
      "Adds # to # Cold Damage",
      "Adds # to # Cold damage to Attacks",
      "Adds # to # Lightning Damage",
      "Adds # to # Lightning damage to Attacks",
    ],
    campaign: true,
  },
  { id: "attackSpeed", label: "Attack Speed", group: "Damage", lines: ["#% increased Attack Speed"], minimum: true },
  { id: "castSpeed", label: "Cast Speed", group: "Damage", lines: ["#% increased Cast Speed"], campaign: true, minimum: true },
  { id: "critChance", label: "Critical Hit Chance", group: "Damage", lines: ["#% increased Critical Hit Chance", "+#% to Critical Hit Chance"] },

  { id: "rarity", label: "Rarity of Items found", group: "Other", lines: ["#% increased Rarity of Items found"], minimum: true },
];

export const gearSource = { notice: gearData.notice, source: gearData.source };

/**
 * A pattern for whole numbers of at least `n`, for the game's search. A match can be the
 * end of a longer number, which is then larger still, so that is fine.
 */
export function atLeast(n: number): string {
  const digits = String(Math.max(0, Math.floor(n)));
  const range = (low: number) => (low === 9 ? "9" : `[${low}-9]`);
  const options: string[] = [];
  for (let i = digits.length - 1; i >= 0; i--) {
    const low = Number(digits[i]) + (i === digits.length - 1 ? 0 : 1);
    if (low > 9) continue;
    options.push(digits.slice(0, i) + range(low) + "\\d".repeat(digits.length - 1 - i));
  }
  options.push("\\d".repeat(digits.length + 1));
  return options.length === 1 ? options[0] : `(${options.join("|")})`;
}

export interface GearPiece {
  /** Search piece for each of the stat's lines (duplicates removed). */
  pieces: string[];
  /** Other gear lines the pieces also find. */
  alsoMatches: string[];
}

/** Text after the first value, where a minimum filter looks for the stat name. */
const afterValue = (line: string) => line.slice(line.indexOf("#") + 1);

function piecesFor(stat: GearStat): GearPiece {
  const own = new Set(stat.lines);
  const others = gearData.lines.filter((line) => !own.has(line));
  const pieces = new Set<string>();
  const also = new Set<string>();
  for (const line of stat.lines) {
    // With a minimum, the piece must come after the number in the line.
    const source = stat.minimum ? afterValue(line) : line;
    const found = leastShared([source], [], others.map((other) => [other]));
    if (!found) throw new Error(`No search piece for gear stat ${stat.id}`);
    pieces.add(found.piece);
    for (const index of found.shared) also.add(others[index]);
  }
  return { pieces: [...pieces], alsoMatches: [...also] };
}

export const gearPieces: Record<string, GearPiece> = Object.fromEntries(
  GEAR_STATS.map((stat) => [stat.id, piecesFor(stat)]),
);

/**
 * The search part for one stat. With a minimum, the number must sit right before the roll
 * range "(" or the "%" or space after the value, so it is the rolled value and not the range.
 */
export function gearPattern(stat: GearStat, minimum?: number): string {
  const { pieces } = gearPieces[stat.id];
  const names = pieces.length === 1 ? pieces[0] : `(${pieces.join("|")})`;
  if (!stat.minimum || !minimum || minimum <= 0) return pieces.join("|");
  return `${atLeast(minimum)}[(% ].*${names}`;
}
