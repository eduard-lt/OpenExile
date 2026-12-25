// The simulator's item and plan as they are kept on the PC. In memory a modifier is its
// index in craft-data.json, but indices move when a game update adds or removes modifiers,
// so what is stored names each modifier by its id.

import type { Action, CraftData, CraftItem, ItemMod, Want } from "./engine.ts";
import type { PlanStep } from "./plan.ts";

type Stored<T extends { mod?: number }> = Omit<T, "mod"> & { id?: string };

/** Where the Crafting page keeps its item, the chosen weights and the recorded crafts. */
export const STORE = "openexile.craft.v1";
export const SOURCE_STORE = "openexile.craft.source.v1";
export const RECORD_STORE = "openexile.craft.records.v1";

export type StoredItem = Omit<CraftItem, "mods"> & { mods: Stored<ItemMod>[] };

/** What is kept under STORE. */
export interface Saved {
  className: string;
  base: string;
  ilvl: number;
  item: StoredItem | null;
  wants: Want[];
}

export type StoredStep = Omit<PlanStep, "action"> & { action: Stored<Action> };

const indexOf = (data: CraftData, id: string | undefined) => data.mods.findIndex((m) => m.id === id);

export function storeItem(data: CraftData, item: CraftItem): StoredItem {
  // A hidden desecrated modifier has index -1 and so no id.
  return { ...item, mods: item.mods.map(({ mod, ...rest }) => ({ ...rest, id: data.mods[mod]?.id })) };
}

/**
 * Null when a modifier is not in the current game data, or was stored by its index (before
 * the 1.0.1 data), which may now be a different modifier.
 */
export function loadItem(data: CraftData, stored: StoredItem): CraftItem | null {
  const mods: ItemMod[] = [];
  for (const { id, ...rest } of stored.mods) {
    const mod = indexOf(data, id);
    if (mod === -1 && !rest.hidden) return null;
    mods.push({ ...rest, mod });
  }
  return { ...stored, mods };
}

export function storePlan(data: CraftData, plan: PlanStep[]): StoredStep[] {
  return plan.map((step) => {
    const { mod, ...action } = step.action;
    return { ...step, action: mod === undefined ? action : { ...action, id: data.mods[mod].id } };
  });
}

/** Leaves out essence steps whose modifier is gone or was stored by its index. */
export function loadPlan(data: CraftData, stored: StoredStep[]): PlanStep[] {
  return stored.flatMap((step) => {
    const { id, ...action } = step.action;
    if (id === undefined) return "mod" in action ? [] : [{ ...step, action }];
    const mod = indexOf(data, id);
    return mod === -1 ? [] : [{ ...step, action: { ...action, mod } }];
  });
}
