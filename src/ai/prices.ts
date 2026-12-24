// Prices for the AI connection, only from what OpenExile already saved on this PC: an AI can
// never cause a request to a price source (docs/RULES.md).
import type { Fetched, Found, League } from "../economy/types.ts";
import { fold, text, type Args } from "./input.ts";

/** Mirrors `SavedPrices` in src-tauri/src/economy_api.rs. */
export interface SavedPrices {
  league: League;
  found: Found[][];
}

export const HOW_TO_GET_PRICES = "Ask the player to open Mechanics, Bosses and Keys in OpenExile: it downloads today's prices. Then ask again.";

export function namesOf(args: Args): string[] {
  const names = Array.isArray(args.names) ? args.names.map(text).filter(Boolean) : [];
  if (!names.length || names.length > 40) throw new Error("names must be a list of 1 to 40 item names.");
  return names;
}

const round = (n: number) => Number(n.toPrecision(3));

export function pricesView(names: string[], { data, fetchedAt }: Fetched<SavedPrices>, now: number) {
  const { league } = data;
  const hours = Math.max(0, (now / 1000 - fetchedAt) / 3600);
  return {
    source: "poe2scout, as saved by OpenExile", league: league.name, prices_in: league.base,
    one_divine_orb: league.base === "Divine Orb" ? undefined : league.divine,
    saved_hours_ago: Math.round(hours * 10) / 10, old: hours > 6 ? `These prices may be out of date. ${HOW_TO_GET_PRICES}` : undefined,
    items: names.map((asked, i) => {
      const hits = data.found[i] ?? [];
      const exact = hits.filter((hit) => fold(hit.name) === fold(asked));
      const shown = (exact.length ? exact : hits).map((hit) => ({ name: hit.name, base: hit.base ?? undefined, price: hit.price === null ? "no price yet" : round(hit.price) }));
      return { asked, found: shown.length ? shown : "Not on poe2scout. Rare and magic items never are." };
    }),
  };
}
