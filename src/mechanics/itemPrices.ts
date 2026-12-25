// Today's poe2scout prices by item name, for tools that show many of them. The same cached
// commands as Economy: asked for once when the tool opens.
import { onMounted, ref } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { formatPrice } from "../economy/format.ts";
import type { Category, Fetched, Found, Item, League } from "../economy/types.ts";
import { listsFor } from "./list.ts";

/** The game's names carry accents and two kinds of apostrophe. */
const plain = (name: string) => name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/’/g, "'").toLowerCase();

/**
 * Prices of these items, whichever of poe2scout's lists each one is on. The first look-up
 * fetches its one list of all items unless a recent copy is on the PC; the rest read that copy.
 */
export async function pricesByName(names: string[]) {
  const prices = new Map<string, number>();
  let last: Fetched<Found[]> | undefined;
  for (const name of new Set(names)) {
    last = await invoke<Fetched<Found[]>>("economy_search", { query: name });
    const price = last.data.find((hit) => plain(hit.name) === plain(name))?.price;
    if (price != null) prices.set(name, price);
  }
  return { prices, fetchedAt: last?.fetchedAt, note: last?.note };
}

/** Every price on the lists these words find. */
async function fromLists(words: RegExp[]) {
  const categories = (await invoke<Fetched<Category[]>>("economy_categories")).data;
  const lists = new Map(words.flatMap((one) => listsFor(one, categories)).map((one) => [one.id, one]));
  const found = new Map<string, number>();
  for (const { kind, id } of lists.values()) {
    const { data } = await invoke<Fetched<Item[]>>("economy_list", { kind, category: id });
    for (const item of data) if (item.price != null) found.set(item.name, item.price);
  }
  return found;
}

/** `wanted`: words that find poe2scout's price lists, one expression for each, or item names. */
export function useItemPrices(wanted: RegExp[] | string[]) {
  const league = ref<League>();
  const prices = ref<ReadonlyMap<string, number>>(new Map());
  const state = ref<"loading" | "ready" | "failed">("loading");

  async function load() {
    state.value = "loading";
    try {
      league.value = (await invoke<Fetched<League>>("economy_league")).data;
      const names = wanted.filter((one) => typeof one === "string");
      const words = wanted.filter((one) => typeof one !== "string");
      prices.value = names.length ? (await pricesByName(names)).prices : await fromLists(words);
      state.value = "ready";
    } catch {
      state.value = "failed";
    }
  }
  onMounted(load);

  /** Such as "1.2 div"; empty without a price. */
  const show = (price: number | undefined) => (price == null || !league.value ? "" : formatPrice(price, league.value).main);
  return { prices, state, load, show };
}
