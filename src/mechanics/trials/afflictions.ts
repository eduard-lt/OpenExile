// The afflictions of the Trial of the Sekhemas and the boons that undo them. Names and effects
// from poe2db's copy of the game data, read on 2026-12-24; the danger is our own judgement
// from three guides. None of it is checked in the game yet (docs/TRIALS-TEST.md).
import { TRAITS, type BuildTrait } from "../build.ts";
import { verdict, type Choice, type Verdict } from "./choice.ts";

export interface Affliction extends Choice {
  major?: boolean;
  /** How bad it is with only a few rooms left. Left out when that changes nothing. */
  late?: number;
}

export const SEKHEMAS_TRAITS: readonly BuildTrait[] = ["melee", "armour", "evasion", "energy-shield", "fragile", "slow"];

export const AFFLICTIONS: readonly Affliction[] = [
  { id: "ghastly-scythe", name: "Ghastly Scythe", major: true, effect: "Any Honour lost ends the run", art: "skull", danger: 5, why: "Lasts 1 to 3 rooms. One hit is enough." },
  { id: "orb-of-negation", name: "Orb of Negation", major: true, effect: "Your Relics do nothing", art: "broken", danger: 5, why: "Your Honour resistance is gone." },
  { id: "unassuming-brick", name: "Unassuming Brick", major: true, effect: "No more boons", art: "lock", danger: 5, late: 1, why: "Free once you have your boons." },
  { id: "corrosive-concoction", name: "Corrosive Concoction", major: true, effect: "No Armour, Evasion or Shield", art: "broken", danger: 4, why: "Energy Shield counts toward Honour.", hurts: ["energy-shield"] },
  { id: "chiselled-stone", name: "Chiselled Stone", major: true, effect: "Hits turn you to stone", art: "eye", danger: 4.5, why: "One hit leads to the next." },
  { id: "deadly-snare", name: "Deadly Snare", major: true, effect: "Traps deal triple damage", art: "spikes", danger: 4, why: "Stay out of Gauntlet rooms." },
  { id: "branded-balbalakh", name: "Branded Balbalakh", major: true, effect: "Honour cannot be restored", art: "heart", danger: 4.5, late: 3, why: "Every hit counts to the end." },
  { id: "unquenched-thirst", name: "Unquenched Thirst", major: true, effect: "No more Sacred Water", art: "water", danger: 4.5, late: 1, why: "No water, no boons to buy." },
  { id: "glass-shard", name: "Glass Shard", major: true, effect: "Next boon turns bad", art: "gem", danger: 4, late: 2, why: "Costs a boon and adds an affliction." },
  { id: "veiled-sight", name: "Veiled Sight", major: true, effect: "Rooms are hidden", art: "fog", danger: 4.5, late: 2, why: "You choose blind." },
  { id: "death-toll", name: "Death Toll", major: true, effect: "One big hit, some rooms later", art: "drop", danger: 3, why: "Honour resistance lowers it.", hurts: ["fragile"] },
  { id: "myriad-aspersions", name: "Myriad Aspersions", effect: "Each affliction brings another", art: "cards", danger: 5, late: 2, why: "It snowballs." },
  { id: "deceptive-mirror", name: "Deceptive Mirror", effect: "You may land in another room", art: "arrows", danger: 4.5, late: 2, why: "Your path is no longer yours." },
  { id: "purple-smoke", name: "Purple Smoke", effect: "Afflictions are hidden", art: "fog", danger: 4.5, late: 1, why: "You can no longer dodge the bad ones." },
  { id: "black-smoke", name: "Black Smoke", effect: "See one room less ahead", art: "fog", danger: 4, late: 1, why: "Leaves you nothing to plan with." },
  { id: "golden-smoke", name: "Golden Smoke", effect: "Rewards are hidden", art: "fog", danger: 3, late: 1, why: "Hard to find the merchant." },
  { id: "red-smoke", name: "Red Smoke", effect: "Room types are hidden", art: "fog", danger: 2, late: 1, why: "Only a problem if you fear Gauntlets." },
  { id: "forgotten-traditions", name: "Forgotten Traditions", effect: "Relics at half effect", art: "broken", danger: 4, why: "Half your Honour resistance is gone." },
  { id: "fiendish-wings", name: "Fiendish Wings", effect: "Monsters 25% faster", art: "speed", danger: 4, why: "Bosses too, and you cannot slow them." },
  { id: "honed-claws", name: "Honed Claws", effect: "Monsters hit 30% harder", art: "sword", danger: 4, why: "Bosses too." },
  { id: "worn-sandals", name: "Worn Sandals", effect: "Slower after a hit", art: "speed", danger: 4, why: "Zarokh's time stop needs speed." },
  { id: "weakened-flesh", name: "Weakened Flesh", effect: "25% less Honour", art: "heart", danger: 4, why: "Fewer mistakes allowed." },
  { id: "blunt-sword", name: "Blunt Sword", effect: "You deal 40% less damage", art: "sword", danger: 3, why: "Long boss fights on floors 2 and 4.", hurts: ["slow"] },
  { id: "spiked-shell", name: "Spiked Shell", effect: "Monsters have 50% more life", art: "shield", danger: 3, why: "Long boss fights on floors 2 and 4.", hurts: ["slow"] },
  { id: "hungry-fangs", name: "Hungry Fangs", effect: "Hits take 5% of your life", art: "skull", danger: 3, why: "Many small hits add up.", hurts: ["melee"] },
  { id: "dark-pit", name: "Dark Pit", effect: "Traps deal double damage", art: "spikes", danger: 3, why: "Stay out of Gauntlet rooms." },
  { id: "rapid-quicksand", name: "Rapid Quicksand", effect: "Faster traps", art: "spikes", danger: 3, why: "Stay out of Gauntlet rooms." },
  { id: "costly-aid", name: "Costly Aid", effect: "Shrines add an affliction", art: "shrine", danger: 3, late: 1, why: "Healing now has a price." },
  { id: "traditions-demand", name: "Tradition's Demand", effect: "Merchant sells one thing", art: "coin", danger: 3, late: 0, why: "You want several boons a visit." },
  { id: "season-of-famine", name: "Season of Famine", effect: "Merchant sells half as much", art: "coin", danger: 2.5, late: 0, why: "Fewer boons to pick from." },
  { id: "gate-toll", name: "Gate Toll", effect: "Lose 30 water per room", art: "water", danger: 3, late: 1, why: "Spend it before it drains." },
  { id: "leaking-waterskin", name: "Leaking Waterskin", effect: "Hits cost 20 water", art: "water", danger: 3, late: 1, why: "Spend it before you are hit." },
  { id: "suspected-sympathiser", name: "Suspected Sympathiser", effect: "Honour restored is halved", art: "heart", danger: 2.5, late: 1, why: "Bad only when you are low." },
  { id: "haemorrhage", name: "Haemorrhage", effect: "No Honour back until a boss dies", art: "heart", danger: 2.5, why: "Free if your Honour is full." },
  { id: "dishonoured-tattoo", name: "Dishonoured Tattoo", effect: "Double damage at low life", art: "skull", danger: 2.5, why: "Keep your life up.", hurts: ["fragile"] },
  { id: "chains-of-binding", name: "Chains of Binding", effect: "Hits slow you with chains", art: "vines", danger: 2.5, why: "Dangerous only in a swarm.", hurts: ["melee"] },
  { id: "untouchable", name: "Untouchable", effect: "Cursed: you deal less damage", art: "sword", danger: 2, why: "A small loss." },
  { id: "rusted-mallet", name: "Rusted Mallet", effect: "Hits knock you back", art: "burst", danger: 2, why: "Mind the traps behind you." },
  { id: "tattered-blindfold", name: "Tattered Blindfold", effect: "Dark, and no minimap", art: "eye", danger: 2, why: "Annoying, not deadly." },
  { id: "trade-tariff", name: "Trade Tariff", effect: "Merchant 50% dearer", art: "coin", danger: 2, late: 0, why: "Costs you a boon or two." },
  { id: "low-rivers", name: "Low Rivers", effect: "Half the water found", art: "water", danger: 2, late: 0, why: "Costs you a boon or two." },
  { id: "winter-drought", name: "Winter Drought", effect: "Water gone at floor end", art: "water", danger: 1.5, why: "Spend it before the boss." },
  { id: "exhausted-wells", name: "Exhausted Wells", effect: "No water in chests", art: "water", danger: 1.5, late: 0, why: "Fountains still work." },
  { id: "spiked-exit", name: "Spiked Exit", effect: "A small hit after each room", art: "spikes", danger: 1, why: "Honour resistance makes it tiny." },
  { id: "sharpened-arrowhead", name: "Sharpened Arrowhead", effect: "No Armour", art: "broken", danger: 1, why: "Free without Armour.", hurts: ["armour"] },
  { id: "iron-manacles", name: "Iron Manacles", effect: "No Evasion", art: "broken", danger: 1, why: "Free without Evasion.", hurts: ["evasion"] },
  { id: "shattered-shield", name: "Shattered Shield", effect: "Half your Energy Shield", art: "broken", danger: 1, why: "Free without Energy Shield.", hurts: ["energy-shield"] },
];

export interface Boon {
  id: string;
  name: string;
  effect: string;
  art: Choice["art"];
  /** The afflictions it makes up for, or all minor ones, or the next one. */
  undoes: readonly string[] | "minor" | "next";
}

export const BOONS: readonly Boon[] = [
  { id: "crystal-shard", name: "Crystal Shard", effect: "Next affliction turns good", art: "gem", undoes: "next" },
  { id: "dekharas-necklace", name: "Dekhara's Necklace", effect: "No more minor afflictions", art: "rings", undoes: "minor" },
  { id: "all-seeing-eye", name: "All-Seeing Eye", effect: "Whole map shown", art: "eye", undoes: ["purple-smoke", "black-smoke", "golden-smoke", "red-smoke", "veiled-sight"] },
  { id: "imperial-seal", name: "Imperial Seal", effect: "Traps are off", art: "spikes", undoes: ["dark-pit", "deadly-snare", "rapid-quicksand"] },
  { id: "scrying-crystal", name: "Scrying Crystal", effect: "See one room more", art: "eye", undoes: ["black-smoke"] },
  { id: "ornate-dagger", name: "Ornate Dagger", effect: "50% more damage", art: "sword", undoes: ["blunt-sword"] },
  { id: "sanguine-vial", name: "Sanguine Vial", effect: "Monsters have 30% less life", art: "drop", undoes: ["spiked-shell"] },
  { id: "fright-mask", name: "Fright Mask", effect: "Monsters hit 20% softer", art: "skull", undoes: ["honed-claws"] },
  { id: "hare-foot", name: "Hare Foot", effect: "40% faster", art: "speed", undoes: ["worn-sandals"] },
  { id: "orbala-statuette", name: "Orbala Statuette", effect: "25% more Honour", art: "heart", undoes: ["weakened-flesh"] },
  { id: "honoured-challenger", name: "Honoured Challenger", effect: "50% more Honour restored", art: "shrine", undoes: ["suspected-sympathiser"] },
  { id: "silver-tongue", name: "Silver Tongue", effect: "Merchant at half price", art: "coin", undoes: ["trade-tariff"] },
  { id: "raincaller", name: "Raincaller", effect: "Double water", art: "water", undoes: ["low-rivers"] },
];

export function undoes(boon: Boon, affliction: Affliction): boolean {
  if (boon.undoes === "next") return true;
  if (boon.undoes === "minor") return !affliction.major;
  return boon.undoes.includes(affliction.id);
}

/** The boon made for this affliction, for the hint on its card. */
export const cureFor = (affliction: Affliction) =>
  BOONS.find((boon) => Array.isArray(boon.undoes) && boon.undoes.includes(affliction.id));

export function weighAffliction(
  affliction: Affliction, build: readonly BuildTrait[], boons: readonly string[], late: boolean,
): Verdict<Affliction> {
  const held = BOONS.find((boon) => boons.includes(boon.id) && undoes(boon, affliction));
  if (held) return verdict(affliction, held.undoes === "next" ? 0 : 0.5, `${held.name} takes care of it.`);
  if (late && affliction.late !== undefined && affliction.late < affliction.danger)
    return verdict(affliction, affliction.late, affliction.late < 2 ? "Hardly matters this late." : "Less bad this late.");
  const hurt = affliction.hurts?.find((trait) => build.includes(trait));
  if (hurt) return verdict(affliction, Math.max(4, affliction.danger + 1), `${TRAITS[hurt]}: it hits what you rely on.`);
  return verdict(affliction, affliction.danger, affliction.why ?? affliction.effect);
}
