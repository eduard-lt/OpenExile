// The rules of the map planner: what a number of Waystone modifiers costs and opens, and what
// the Tablets on the map add. Sources and open questions: docs/WAYSTONES-TEST.md.
import type { GlyphName } from "../glyphs.ts";

/** A number the guides agree on, or the two they disagree between (`low` below `high`). */
export interface Range {
  low: number;
  high: number;
}

const sure = (n: number): Range => ({ low: n, high: n });

/** Index: how many modifiers the Waystone has. */
const REVIVES: Range[] = [sure(5), { low: 4, high: 5 }, sure(4), sure(3), sure(2), sure(1), sure(0)];
const SLOTS: Range[] = [{ low: 0, high: 1 }, sure(1), sure(1), sure(2), sure(2), sure(2), sure(3)];

export const MODIFIER_COUNTS = REVIVES.map((_, count) => count);
export const BASE_REVIVES = 5;
export const BASE_SLOTS = 3;

export type TabletId = "breach" | "delirium" | "ritual" | "abyss" | "expedition" | "temple" | "overseer" | "irradiated";

export interface TabletKind {
  id: TabletId;
  name: string;
  glyph: GlyphName;
  /** The mechanic it adds, which also gives it its colour. Left out for the two that add none. */
  league: boolean;
}

export const TABLETS: TabletKind[] = [
  { id: "breach", name: "Breach", glyph: "breach", league: true },
  { id: "delirium", name: "Delirium", glyph: "delirium", league: true },
  { id: "ritual", name: "Ritual", glyph: "ritual", league: true },
  { id: "abyss", name: "Abyss", glyph: "abyss", league: true },
  { id: "expedition", name: "Expedition", glyph: "expedition", league: true },
  { id: "temple", name: "Temple", glyph: "temple", league: true },
  { id: "overseer", name: "Overseer", glyph: "bosses", league: false },
  { id: "irradiated", name: "Irradiated", glyph: "irradiated", league: false },
];

export interface Plan {
  modifiers: number;
  /** In the order they were added. More than fit are kept, so more modifiers bring them back. */
  tablets: TabletId[];
  /** On a city map with the Atlas passive History of the Precursors. */
  city: boolean;
  /** Doryani's Atlas Master option Stitch the Flesh. */
  doryani: boolean;
}

export function revives(plan: Pick<Plan, "modifiers" | "doryani">): Range {
  const base = REVIVES[plan.modifiers];
  const extra = plan.doryani ? 1 : 0;
  return { low: base.low + extra, high: base.high + extra };
}

export function slots(plan: Pick<Plan, "modifiers" | "city">): Range {
  const base = SLOTS[plan.modifiers];
  const extra = plan.city ? 1 : 0;
  return { low: base.low + extra, high: base.high + extra };
}

/** "5", or "4 or 5" where guides disagree. */
export function rangeText({ low, high }: Range): string {
  return low === high ? String(low) : `${low} or ${high}`;
}

/** The fewest modifiers that open slot number `slot` (from 1). */
export function opensAt(slot: number, city: boolean): number {
  return MODIFIER_COUNTS.find((modifiers) => slots({ modifiers, city }).high >= slot)!;
}

/** The Tablets that fit on this map. */
export function used(plan: Plan): TabletId[] {
  return plan.tablets.slice(0, slots(plan).high);
}

export interface Added {
  id: TabletId;
  title: string;
  detail: string;
}

/** What `count` Tablets of one kind do together. */
function adds(id: TabletId, count: number): Omit<Added, "id"> {
  const more = count > 1;
  switch (id) {
    case "breach":
      return { title: more ? `${count} more Breaches` : "1 more Breach", detail: "One for each Tablet" };
    case "delirium":
      return {
        title: "Mirror of Delirium",
        detail: ["Mild fog. More Tablets thicken it", "Thicker fog, better loot", "Fog at full strength"][Math.min(count, 3) - 1],
      };
    case "ritual":
      return { title: "Ritual altars", detail: more ? "Plus an extra altar, if there is room" : "A second Tablet adds an altar" };
    case "abyss":
      return { title: more ? "More Abysses" : "Abysses", detail: more ? "How many more is not known" : "A second Tablet adds more" };
    case "expedition":
      return {
        title: count > 2 ? "2 Expeditions" : "1 Expedition",
        detail: [
          "A second Tablet adds a Remnant",
          "+1 Remnant, 35% denser",
          "+1 Remnant, 35% denser",
          "+2 Remnants, 70% denser",
        ][Math.min(count, 4) - 1],
      };
    case "temple":
      return { title: more ? "More Vaal Beacons" : "Vaal Beacons", detail: more ? "How many more is not known" : "They give Temple crystals" };
    case "overseer":
      return { title: "Powerful map boss", detail: more ? "One is enough: use another kind" : "Can drop the next Waystone tier" };
    case "irradiated":
      return { title: "+1 monster level", detail: more ? "One is enough: use another kind" : "Better drops, harder monsters" };
  }
}

/** One line for each kind of Tablet on the map, in the order they were added. */
export function added(plan: Plan): Added[] {
  const count = new Map<TabletId, number>();
  for (const id of used(plan)) count.set(id, (count.get(id) ?? 0) + 1);
  return [...count].map(([id, n]) => ({ id, ...adds(id, n) }));
}

export type PresetId = "climb" | "safer" | "full";

export const PRESETS: { id: PresetId; name: string }[] = [
  { id: "climb", name: "Climb tiers" },
  { id: "safer", name: "Farm, but safer" },
  { id: "full", name: "Farm at full risk" },
];

/** A starting point for a goal. Farming keeps the mechanic the player last chose. */
export function preset(id: PresetId, farm: TabletId): Pick<Plan, "modifiers" | "tablets"> {
  if (id === "climb") return { modifiers: 3, tablets: ["overseer"] };
  if (id === "safer") return { modifiers: 5, tablets: [farm, farm] };
  return { modifiers: 6, tablets: [farm, farm, "overseer"] };
}

/** The goal this plan still matches, so its button stays marked. */
export function matching(plan: Plan, farm: TabletId): PresetId | undefined {
  return PRESETS.find(({ id }) => {
    const wanted = preset(id, farm);
    return wanted.modifiers === plan.modifiers && wanted.tablets.join() === plan.tablets.join();
  })?.id;
}
