import { ref } from "vue";

// What a player's build relies on, shared by every tool that asks: a tick in one is a tick
// in the others. Each tool shows only the traits that change something in it.

export const TRAITS = {
  melee: "Melee",
  ranged: "Ranged",
  minions: "Minions",
  area: "Area skills",
  "one-element": "One element",
  physical: "Physical hits",
  leech: "Leech",
  "freeze-shock": "Freeze or shock",
  "stun-slow": "Stun or slow",
  curses: "Curses",
  buffs: "Short buffs",
  flasks: "Flasks",
  armour: "Armour",
  evasion: "Evasion",
  "energy-shield": "Energy Shield",
  inoculation: "Chaos Inoculation",
  stunned: "Easily stunned",
  "low-res": "Low resistances",
  fragile: "Dies to big hits",
  slow: "Slow boss kills",
} as const;

export type BuildTrait = keyof typeof TRAITS;

/** What the player ticked, kept while the app is open. */
export const build = ref<BuildTrait[]>([]);
