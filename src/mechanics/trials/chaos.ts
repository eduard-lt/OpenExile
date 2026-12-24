// The penalties and wagers of the Trial of Chaos. Names, effects and steps from poe2db's copy
// of the game data, read on 2026-12-24; the danger is our own judgement from three guides.
// None of it is checked in the game yet (docs/TRIALS-TEST.md).
import { TRAITS, type BuildTrait } from "../build.ts";
import { verdict, type Choice, type Verdict } from "./choice.ts";

export interface Penalty extends Choice {
  /** How often it can be taken; each time makes it worse. */
  steps: number;
  /** Wagers only: how bad it is in the first rounds and in the last ones. */
  wager?: { early: number; late: number };
}

export const CHAOS_TRAITS: readonly BuildTrait[] = [
  "melee", "ranged", "minions", "area", "one-element", "physical", "stun-slow", "buffs", "flasks",
  "energy-shield", "inoculation", "stunned", "low-res", "fragile", "slow",
];

export const PENALTIES: readonly Penalty[] = [
  { id: "lethal-rares", name: "Lethal Rare Monsters", effect: "More rare monsters", art: "crown", danger: 0, steps: 3, why: "More rares, more loot. Boss rounds have none." },
  { id: "shielding", name: "Shielding Monsters", effect: "Monsters gain Energy Shield", art: "shield", danger: 1, steps: 5, why: "Only a little tougher." },
  { id: "prismatic", name: "Prismatic Monsters", effect: "Extra elemental damage", art: "gem", danger: 1, steps: 5, why: "Little harm at 75% resistances.", hurts: ["low-res"] },
  { id: "globules", name: "Blood Globules", effect: "Blood drops fall on you", art: "drop", danger: 1, steps: 2, why: "Roll as they fall." },
  { id: "traps", name: "Temple Traps", effect: "Spikes on the floor", art: "spikes", danger: 1, steps: 2, why: "Watch the floor." },
  { id: "beams", name: "Pyramid Beams", effect: "Four turning lasers", art: "beams", danger: 1.5, steps: 2, why: "Roll through them." },
  { id: "unstoppable", name: "Unstoppable Monsters", effect: "Hard to stun or slow", art: "speed", danger: 1, steps: 3, why: "Most builds never notice.", hurts: ["stun-slow"] },
  { id: "resistant", name: "Resistant Monsters", effect: "Monsters resist more", art: "shield", danger: 2, steps: 5, why: "Slower kills.", hurts: ["one-element"], spares: ["physical"] },
  { id: "reach", name: "Lessened Reach", effect: "Smaller areas, slow projectiles", art: "reach", danger: 2, steps: 5, why: "Slower clearing.", hurts: ["area", "ranged"] },
  { id: "drought", name: "Drought", effect: "Fewer flask charges", art: "flask", danger: 2, steps: 5, why: "Refill in town between rounds.", hurts: ["flasks"] },
  { id: "burning", name: "Burning Turrets", effect: "Turrets shoot fire", art: "turret", danger: 2, steps: 3, why: "Fine at 75% fire resistance.", hurts: ["low-res"] },
  { id: "shocking", name: "Shocking Turrets", effect: "Turrets shoot lightning", art: "turret", danger: 2, steps: 3, why: "Fine at 75% lightning resistance.", hurts: ["low-res"] },
  { id: "stormcaller", name: "Stormcaller Runes", effect: "Lightning on ground runes", art: "bolt", danger: 2, steps: 3, why: "Step off the rune.", hurts: ["low-res"] },
  { id: "tethers", name: "Heart Tethers", effect: "Hearts slow, then stun you", art: "heart", danger: 2, steps: 3, why: "A nuisance in small rooms.", hurts: ["stunned"] },
  { id: "entangling", name: "Entangling Monsters", effect: "Hits root you in vines", art: "vines", danger: 2, steps: 1, why: "Fine if you stay out of reach.", hurts: ["melee"] },
  { id: "chaotic", name: "Chaotic Monsters", effect: "Extra chaos damage", art: "skull", danger: 2.5, steps: 5, why: "Needs chaos resistance.", hurts: ["low-res"], spares: ["inoculation"] },
  { id: "toxic", name: "Toxic Monsters", effect: "Hits bleed or poison", art: "drop", danger: 2.5, steps: 5, why: "Bring an Antidote or Staunching Charm.", spares: ["inoculation"] },
  { id: "random", name: "Random Projectiles", effect: "Your projectiles fly anywhere", art: "arrows", danger: 2.5, steps: 1, why: "Only projectiles care.", hurts: ["ranged"], spares: ["melee", "minions"] },
  { id: "paradox", name: "Time Paradox", effect: "Buffs shorter, debuffs longer", art: "hourglass", danger: 2, steps: 3, why: "Makes other debuffs worse.", hurts: ["buffs"] },
  { id: "speed", name: "Monster Speed", effect: "Faster monsters", art: "speed", danger: 3, steps: 3, why: "Bosses get faster too." },
  { id: "deadly", name: "Deadly Monsters", effect: "More critical hits", art: "sword", danger: 3, steps: 5, why: "Big hits get bigger.", hurts: ["fragile"] },
  { id: "shade", name: "Stalking Shade", effect: "A shade hunts you", art: "ghost", danger: 2.5, steps: 3, why: "7 Ruin ends the run, and Ruin stays." },
  { id: "omnitect", name: "Vaal Omnitect", effect: "A machine attacks you", art: "turret", danger: 3, steps: 3, why: "Stands in the middle of boss rooms." },
  { id: "doom", name: "Impending Doom", effect: "Rings grow and explode", art: "rings", danger: 3.5, steps: 2, why: "Heavy physical damage.", hurts: ["fragile"] },
  { id: "enraged", name: "Enraged Bosses", effect: "Tougher, stronger bosses", art: "boss", danger: 3.5, steps: 3, why: "Only if you kill bosses fast.", hurts: ["slow"] },
  { id: "escalating", name: "Escalating Damage Taken", effect: "Longer fights hurt more", art: "rise", danger: 3.5, steps: 3, why: "Long rooms reach 50% more damage.", hurts: ["slow"] },
  { id: "volatile", name: "Volatile Fiends", effect: "Deadly orbs from the dead", art: "burst", danger: 4, steps: 5, why: "Killing a pack can kill you.", hurts: ["melee"] },
  { id: "defences", name: "Damaged Defences", effect: "Less Armour, Evasion, Shield", art: "broken", danger: 4, steps: 5, why: "Your defences fade with every step.", hurts: ["energy-shield"] },
  { id: "resistances", name: "Reduced Resistances", effect: "Lower elemental resistances", art: "broken", danger: 4, steps: 5, why: "Only with resistances far over 75%.", hurts: ["low-res"] },
  { id: "recovery", name: "Reduced Recovery", effect: "Everything heals you less", art: "heart", danger: 4, steps: 5, why: "Weakens life, mana and shield alike.", hurts: ["flasks"] },
  { id: "statues", name: "Petrification Statues", effect: "Statues turn you to stone", art: "eye", danger: 4.5, steps: 3, why: "Stone among monsters means death." },
  { id: "impotence", name: "Occasional Impotence", effect: "No damage 2 of every 8 seconds", art: "hourglass", danger: 4.5, steps: 1, why: "Minions stop as well." },
  { id: "mist", name: "Blood Mist", effect: "Mist makes monsters immune", art: "fog", danger: 4.5, steps: 1, why: "Every round takes longer." },
  { id: "w-future", name: "Wager of the Future", effect: "Later stacks doubled, penalties +1", art: "wager", danger: 2, steps: 1, wager: { early: 3, late: 1 }, why: "Best near the end." },
  { id: "w-chaos", name: "Wager of Chaos", effect: "More rewards, penalties +1", art: "wager", danger: 2, steps: 1, wager: { early: 1, late: 3.5 }, why: "Best in the first rounds." },
  { id: "w-rarity", name: "Wager of Rarity", effect: "Loot so far gone, 100% rarity", art: "wager", danger: 3, steps: 1, wager: { early: 1.5, late: 5 }, why: "Only with nothing to lose." },
  { id: "w-present", name: "Wager of the Present", effect: "Currency doubled, penalties +1", art: "wager", danger: 3, steps: 1, wager: { early: 4, late: 2.5 }, why: "Only with much to double." },
  { id: "w-reroll", name: "Wager of Rerolling", effect: "Loot rerolled, 2 penalties +1", art: "wager", danger: 3, steps: 1, wager: { early: 3, late: 3.5 }, why: "Only if your loot is poor." },
  { id: "w-upgrades", name: "Wager of Upgrades", effect: "Stacks grow, so do penalties", art: "wager", danger: 3, steps: 1, wager: { early: 4, late: 2.5 }, why: "Each later choice costs double." },
  { id: "w-danger", name: "Wager of Danger", effect: "Boss rounds: worst step, more loot", art: "wager", danger: 3.5, steps: 1, wager: { early: 4, late: 3 }, why: "Small gain, hard bosses." },
  { id: "w-mystery", name: "Wager of Mystery", effect: "Lucky loot, hidden penalties", art: "wager", danger: 4, steps: 1, wager: { early: 4, late: 4 }, why: "You can no longer choose." },
  { id: "w-ruin", name: "Wager of Ruin", effect: "Bosses drop uniques, 5 Ruin now", art: "wager", danger: 5, steps: 1, wager: { early: 5, late: 5 }, why: "Two more hits end the run." },
];

/** Two penalties that make each other worse. */
const PAIRS: readonly [string, string, string][] = [
  ["paradox", "toxic", "Bleed and poison last longer"],
  ["paradox", "tethers", "The stun and slow last longer"],
  ["paradox", "statues", "You stay stone for longer"],
  ["resistances", "burning", "The turrets hit much harder"],
  ["resistances", "shocking", "The turrets hit much harder"],
  ["resistances", "stormcaller", "The storms hit much harder"],
  ["resistances", "prismatic", "Elemental damage hits much harder"],
  ["speed", "enraged", "Fast and strong bosses"],
  ["speed", "escalating", "Faster hits that grow"],
  ["enraged", "escalating", "Long boss fights that grow"],
  ["lethal-rares", "escalating", "More rares, longer rooms"],
  ["shade", "statues", "Hard to turn away from both"],
];

export const penalty = (id: string) => PENALTIES.find((each) => each.id === id);
export const ROMAN = ["I", "II", "III", "IV", "V"];

/** The step a penalty would reach if it were taken now, from 1. */
export function stepNow(choice: Penalty, taken: readonly string[]): number {
  return Math.min(choice.steps, taken.filter((id) => id === choice.id).length + 1);
}

/** Rounds 4, 7 and 10 of every ten are bosses. */
export const isBossRound = (round: number) => [4, 7, 0].includes(round % 10);

export function weigh(choice: Penalty, build: readonly BuildTrait[], taken: readonly string[]): Verdict<Penalty> {
  const why = choice.why ?? choice.effect;
  if (choice.wager) {
    const round = taken.length + 1;
    const { early, late } = choice.wager;
    return verdict(choice, round <= 3 ? early : round >= 8 ? late : (early + late) / 2, why);
  }
  const step = stepNow(choice, taken);
  const spared = choice.spares?.find((trait) => build.includes(trait));
  if (spared) return verdict(choice, 0, `${TRAITS[spared]}: you hardly notice it.`);
  if (choice.id === "lethal-rares" && !taken.includes("escalating")) return verdict(choice, step === 3 ? 1 : 0, why);

  let danger = choice.danger + (step - 1) * 0.5;
  let reason = step > 1 ? `Step ${ROMAN[step - 1]}: worse than last time.` : why;
  const hurt = choice.hurts?.find((trait) => build.includes(trait));
  if (hurt) {
    danger = Math.max(4, danger + 1);
    reason = `${TRAITS[hurt]}: it hits what you rely on.`;
  }
  const pair = PAIRS.find(([a, b]) => (a === choice.id && taken.includes(b)) || (b === choice.id && taken.includes(a)));
  if (pair) {
    danger += 1.5;
    reason = `With ${penalty(pair[0] === choice.id ? pair[1] : pair[0])!.name}: ${pair[2][0]!.toLowerCase()}${pair[2].slice(1)}.`;
  }
  return verdict(choice, danger, reason);
}
