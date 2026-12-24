// Today's poe2scout prices by item name, for tools that show many of them. The same cached
// commands as Economy: asked for once when the tool opens.
import { onMounted, ref } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { formatPrice } from "../economy/format.ts";
import type { Category, Fetched, Item, League } from "../economy/types.ts";
import { listsFor } from "./list.ts";

/** `lists`: words that find poe2scout's price lists, one expression for each. */
export function useItemPrices(lists: RegExp[]) {
  const league = ref<League>();
  const prices = ref<ReadonlyMap<string, number>>(new Map());
  const state = ref<"loading" | "ready" | "failed">("loading");

  async function load() {
    state.value = "loading";
    try {
      const categories = (await invoke<Fetched<Category[]>>("economy_categories")).data;
      const wanted = new Map(lists.flatMap((words) => listsFor(words, categories)).map((one) => [one.id, one]));
      league.value = (await invoke<Fetched<League>>("economy_league")).data;
      const found = new Map<string, number>();
      for (const { kind, id } of wanted.values()) {
        const { data } = await invoke<Fetched<Item[]>>("economy_list", { kind, category: id });
        for (const item of data) if (item.price != null) found.set(item.name, item.price);
      }
      prices.value = found;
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
