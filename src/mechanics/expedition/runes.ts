// Which rune to pass on to later monsters, by what the player's build relies on. Effects in
// our own words, from guides for patch 1.0 read on 2026-12-24 (see docs/EXPEDITION-TEST.md);
// none is checked in the game yet.

export type BuildTrait =
  | "melee" | "ranged" | "one-element" | "physical" | "leech" | "freeze-shock" | "curses" | "stunned" | "low-res";
export type Lane = "early" | "fine" | "out";

export const TRAITS: readonly { id: BuildTrait; label: string }[] = [
  { id: "melee", label: "Melee" },
  { id: "ranged", label: "Ranged" },
  { id: "one-element", label: "One element" },
  { id: "physical", label: "Physical hits" },
  { id: "leech", label: "Leech" },
  { id: "freeze-shock", label: "Freeze or shock" },
  { id: "curses", label: "Curses" },
  { id: "stunned", label: "Easily stunned" },
  { id: "low-res", label: "Low resistances" },
];

export interface Rune {
  name: string;
  effect: string;
  /** Where it goes when nothing in the build speaks against it. */
  lane: Lane;
  /** Build traits it hurts: any of them moves it to "out". */
  hurts?: readonly BuildTrait[];
}

export const RUNES: readonly Rune[] = [
  { name: "Opulent", effect: "rarer monsters", lane: "early" },
  { name: "Power", effect: "boosts the other runes", lane: "early" },
  { name: "Time", effect: "slain ones may return rarer", lane: "early" },
  { name: "Death", effect: "slain ones may merge", lane: "early" },
  { name: "Oath", effect: "brings allies, warded", lane: "early" },
  { name: "Soul", effect: "links the monsters", lane: "early" },
  { name: "Bond", effect: "dying rares may pass on a modifier", lane: "fine" },
  { name: "Rebirth", effect: "may come back to life", lane: "fine" },
  { name: "Life", effect: "monsters share life", lane: "fine" },
  { name: "Ward", effect: "extra Runic Ward", lane: "fine" },
  { name: "Wisdom", effect: "more experience", lane: "fine" },
  { name: "Earth", effect: "spires from the ground", lane: "fine" },
  { name: "Moon", effect: "moon beams", lane: "fine" },
  { name: "Sky", effect: "tornadoes", lane: "fine" },
  { name: "Tidal", effect: "tidal waves", lane: "fine" },
  { name: "Rage", effect: "enrages now and then", lane: "fine" },
  { name: "Protective", effect: "shields against far attackers", lane: "fine", hurts: ["ranged"] },
  { name: "Volcanic", effect: "ignites, burning ground", lane: "fine", hurts: ["melee"] },
  { name: "Celestial", effect: "explodes on death", lane: "fine", hurts: ["melee"] },
  { name: "Toxic", effect: "poison, bursts on death", lane: "fine", hurts: ["melee", "low-res"] },
  { name: "Adaptive", effect: "adapts to the damage it takes", lane: "fine", hurts: ["one-element"] },
  { name: "Prismatic", effect: "resists the elements", lane: "fine", hurts: ["one-element"] },
  { name: "Stone", effect: "armoured, hard to stun", lane: "fine", hurts: ["physical"] },
  { name: "Bloodletting", effect: "cannot be leeched from", lane: "fine", hurts: ["leech"] },
  { name: "Tempest", effect: "immune to shock and chill", lane: "fine", hurts: ["freeze-shock"] },
  { name: "Momentum", effect: "fast, cannot be slowed much", lane: "fine", hurts: ["freeze-shock"] },
  { name: "Vision", effect: "reflects curses, maybe shock", lane: "fine", hurts: ["curses", "freeze-shock"] },
  { name: "Arcane", effect: "stunning burst when its shield breaks", lane: "fine", hurts: ["stunned"] },
  { name: "Cyclonic", effect: "lowers your defences on hit", lane: "fine", hurts: ["low-res"] },
  { name: "Fire", effect: "extra fire damage", lane: "fine", hurts: ["low-res"] },
  { name: "Cold", effect: "extra cold damage", lane: "fine", hurts: ["low-res"] },
  { name: "Lightning", effect: "extra lightning damage", lane: "fine", hurts: ["low-res"] },
  { name: "Electrocuting", effect: "locks you in place", lane: "out" },
];

export function laneOf(rune: Rune, build: readonly BuildTrait[]): Lane {
  return rune.hurts?.some((trait) => build.includes(trait)) ? "out" : rune.lane;
}

export function sortRunes(build: readonly BuildTrait[]): Record<Lane, Rune[]> {
  const lanes: Record<Lane, Rune[]> = { early: [], fine: [], out: [] };
  for (const rune of RUNES) lanes[laneOf(rune, build)].push(rune);
  return lanes;
}
