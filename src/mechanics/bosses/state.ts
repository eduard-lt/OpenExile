// Which key pieces the player ticked, kept on the PC, and today's prices from poe2scout,
// asked for through the same cached commands as the Economy page.
import { ref, watch } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { formatAge } from "../../economy/format.ts";
import type { Fetched, Found, League } from "../../economy/types.ts";
import { bosses, type Owned, type Prices } from "./bosses.ts";

const store = "openexile.bosskeys.v1";

function read(): Owned {
  try {
    const saved = JSON.parse(localStorage.getItem(store) ?? "{}") as Record<string, unknown> | null;
    const owned: Owned = {};
    for (const { name, count } of bosses.flatMap((boss) => boss.pieces)) {
      const n = saved?.[name];
      if (typeof n === "number" && Number.isInteger(n) && n > 0) owned[name] = Math.min(n, count);
    }
    return owned;
  } catch {
    return {};
  }
}

export const owned = ref<Owned>(read());
watch(owned, (value) => {
  try {
    localStorage.setItem(store, JSON.stringify(value));
  } catch {
    // Storage full or blocked: the ticks still hold while the app is open.
  }
});

export const prices = ref<Prices>({});
export const league = ref<League>();
export const loading = ref(false);
export const failed = ref("");
/** How old the prices are, and why when they are older than wanted. */
export const source = ref("");

/** The game's names carry accents and two kinds of apostrophe. */
const plain = (name: string) => name.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/’/g, "'").toLowerCase();

/**
 * Looks every key piece and drop up by name. The first look-up fetches poe2scout's one list
 * of all items unless a recent copy is on the PC; the rest read that copy.
 */
export async function loadPrices() {
  if (loading.value) return;
  loading.value = true;
  failed.value = "";
  try {
    league.value = (await invoke<Fetched<League>>("economy_league")).data;
    const names = [...bosses.flatMap((boss) => boss.pieces.map(({ name }) => name)), ...bosses.flatMap((boss) => boss.drops)];
    const found: Prices = {};
    for (const name of names) {
      const hits = await invoke<Fetched<Found[]>>("economy_search", { query: name });
      const price = hits.data.find((hit) => plain(hit.name) === plain(name))?.price;
      if (price != null) found[name] = price;
      source.value = [`poe2scout, ${formatAge(Date.now() / 1000 - hits.fetchedAt)}.`, hits.note].filter(Boolean).join(" ");
    }
    prices.value = found;
  } catch (reason) {
    failed.value = String(reason);
  } finally {
    loading.value = false;
  }
}
