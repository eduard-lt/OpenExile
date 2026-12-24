// The Crafting page's item, wanted modifiers and chosen weights, as kept on the PC.
import type { CraftData } from "../craft/engine.ts";
import { loadItem, RECORD_STORE, type Saved, SOURCE_STORE, STORE } from "../craft/saved.ts";
import { EQUAL, estimate, shippedSources, type CraftRecord, type WeightSource } from "../craft/weights.ts";
import weightsFile from "../data/craft-weights.json" with { type: "json" };
import { NO_SIMULATOR, type Simulator } from "./craft.ts";

function saved<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") as T;
  } catch {
    return null;
  }
}

function source(data: CraftData): WeightSource {
  let chosen: string | null = null;
  try {
    chosen = localStorage.getItem(SOURCE_STORE);
  } catch {
    // Blocked: the first source, as on the page.
  }
  if (chosen === "counted") {
    const { weights, used } = estimate(data, saved<CraftRecord[]>(RECORD_STORE) ?? []);
    if (used) return { id: "counted", name: "Counted on this PC", credit: `Estimated from ${used} real crafts the player recorded.`, weights, fallback: 1 };
  }
  const all = [...shippedSources(weightsFile as { sources?: Partial<WeightSource>[] }), EQUAL];
  return all.find(({ id }) => id === chosen) ?? all[0];
}

export function simulatorNow(data: CraftData): Simulator {
  const mine = saved<Partial<Saved>>(STORE);
  let item = null;
  try {
    item = mine?.item ? loadItem(data, mine.item) : null;
  } catch {
    // Saved by another version of the app.
  }
  return { ...NO_SIMULATOR, item, wants: Array.isArray(mine?.wants) ? mine.wants : [], source: source(data) };
}
