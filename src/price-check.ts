// The price check in the overlay: what the Rust side sends (src-tauri/src/overlay.rs) and
// how it is read out. No Vue here, so it is tested with `npm test`.

import type { Rates } from "./list-at.ts";
import type { Help } from "./trade-helper.ts";

export interface Listing {
  amount: number;
  /** The trade site's currency id, such as "exalted". */
  currency: string;
  /** When it was listed (ISO time), if the site said. */
  listed: string | null;
  online: boolean;
  stack: number | null;
  /** The seller's account name, if the site said. */
  seller?: string | null;
  /** Sold by the seller's merchant, without a whisper. */
  instant?: boolean;
}

export interface PriceCheck {
  league: string;
  total: number;
  listings: Listing[];
  /** poe2scout's market price for uniques and currency, when it has one. */
  market?: Help | null;
  /** What the listing currencies are worth, for the "List at" line. */
  rates?: Rates | null;
  /** Sold on the in-game Currency Exchange: "List at" goes by the exchange price. */
  currency?: boolean;
}

const SHORT: Record<string, string> = {
  exalted: "ex",
  divine: "div",
  chaos: "c",
  annul: "annul",
  regal: "regal",
  alch: "alch",
  vaal: "vaal",
  mirror: "mirror",
};

/** "12 ex", "1.5 div"; unknown currencies keep the trade site's id. */
export function formatAmount(listing: Pick<Listing, "amount" | "currency">): string {
  const amount = Number.isInteger(listing.amount)
    ? listing.amount.toLocaleString("en-US")
    : String(Math.round(listing.amount * 100) / 100);
  return `${amount} ${SHORT[listing.currency] ?? listing.currency}`;
}

/** "5 min", "3 h", "2 d" since it was listed; empty if unknown. */
export function formatListed(listed: string | null, now = Date.now()): string {
  if (!listed) return "";
  const time = Date.parse(listed);
  if (Number.isNaN(time)) return "";
  const minutes = Math.max(0, Math.round((now - time) / 60_000));
  if (minutes < 60) return `${Math.max(1, minutes)} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} h`;
  return `${Math.round(hours / 24)} d`;
}

/**
 * The listings in the currency most of them use, cheapest first, so the first line is the
 * price to beat. Listings in other currencies follow in the site's order.
 */
export function cheapestFirst(listings: Listing[]): Listing[] {
  const counts = new Map<string, number>();
  for (const listing of listings) counts.set(listing.currency, (counts.get(listing.currency) ?? 0) + 1);
  const main = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const same = listings.filter((l) => l.currency === main).sort((a, b) => a.amount - b.amount);
  const other = listings.filter((l) => l.currency !== main);
  return [...same, ...other];
}

/** "Cheapest 12 ex · 10 of 248 listed" for the head of the list. */
export function summary(check: PriceCheck): string {
  const sorted = cheapestFirst(check.listings);
  if (!sorted.length) return `${check.total.toLocaleString("en-US")} listed, no prices shown`;
  const shown = sorted.length === check.total ? `${check.total} listed` : `${sorted.length} of ${check.total.toLocaleString("en-US")} listed`;
  return `Cheapest ${formatAmount(sorted[0])} · ${shown}`;
}

// ---- The price check you can click (src/PriceCheckWindow.vue, src-tauri/src/price_window.rs)

/** One modifier of the item. Mirrors `StatFilter` in src-tauri/src/trade.rs. */
export interface StatFilter {
  /** The trade site's stat id; empty when the site has no stat for the line. */
  id: string;
  text: string;
  /** "explicit", "implicit", "rune", "enchant", "fractured" or "desecrated". */
  kind: string;
  /** The rolled value as the trade site counts it. */
  value: number | null;
  min: number | null;
  max: number | null;
  enabled: boolean;
}

/** Mirrors `ItemInfo` in src-tauri/src/trade.rs. */
export interface ItemInfo {
  itemClass: string | null;
  category: string | null;
  itemLevel: number | null;
  quality: number | null;
  runeSockets: number | null;
  gemLevel: number | null;
  waystoneTier: number | null;
}

/** Mirrors `Filters` in src-tauri/src/trade.rs. A null leaves that filter out. */
export interface ItemFilters {
  anyBase: boolean;
  itemLevel: number | null;
  quality: number | null;
  runeSockets: number | null;
  gemLevel: number | null;
  waystoneTier: number | null;
  corrupted: boolean | null;
  /** "securable", "available", "online" or "any". */
  listing: string;
  /** "1day" … "2months", or null for any time. */
  listed: string | null;
  onePerSeller: boolean;
}

/** The listing choices, as the trade site names them. Mirrors `LISTING` in trade.rs. */
export const LISTING_CHOICES = [
  { value: "securable", label: "Instant", long: "Instant buyout" },
  { value: "available", label: "Instant or online", long: "Instant buyout or seller online" },
  { value: "online", label: "Online", long: "Seller online" },
  { value: "any", label: "Any", long: "Any, offline sellers too" },
];

/** How recent listings must be. Mirrors `LISTED` in trade.rs. */
export const LISTED_CHOICES: { value: string | null; label: string }[] = [
  { value: null, label: "Any time" },
  { value: "1day", label: "1 day" },
  { value: "3days", label: "3 days" },
  { value: "1week", label: "1 week" },
  { value: "2weeks", label: "2 weeks" },
  { value: "1month", label: "1 month" },
];

/** How a listing is sold, for the listing's last column. */
export function sellerState(listing: Listing): "instant" | "online" | "offline" {
  if (listing.instant) return "instant";
  return listing.online ? "online" : "offline";
}

/** Mirrors `Search` in src-tauri/src/trade.rs. */
export interface Search {
  name: string | null;
  base: string;
  unique: boolean | null;
  stats: StatFilter[];
  skipped: number;
  corrupted: boolean;
  info: ItemInfo;
  filters: ItemFilters;
}

/** Mirrors `Opened` in src-tauri/src/price_window.rs. */
export interface Opened {
  title: string;
  search: Search;
  message: string;
  prices: PriceCheck | null;
  api: boolean;
}

/** Mirrors `Checked` in src-tauri/src/trade_search.rs. */
export interface Checked {
  message: string;
  prices: PriceCheck | null;
}

/** The numeric item filters, in the order the window lists them. */
export type NumberFilter = "itemLevel" | "quality" | "runeSockets" | "gemLevel" | "waystoneTier";

export const NUMBER_FILTERS: { key: NumberFilter; label: string }[] = [
  { key: "itemLevel", label: "Item level" },
  { key: "quality", label: "Quality" },
  { key: "runeSockets", label: "Rune sockets" },
  { key: "gemLevel", label: "Gem level" },
  { key: "waystoneTier", label: "Waystone tier" },
];

/** The numeric filters this item has a value for, so only those are shown. */
export function itemNumberFilters(info: ItemInfo): { key: NumberFilter; label: string; value: number }[] {
  return NUMBER_FILTERS.flatMap((filter) => {
    const value = info[filter.key];
    return value === null ? [] : [{ ...filter, value }];
  });
}

/** The small tag before a modifier; plain explicit modifiers have none. */
export function kindTag(kind: string): string {
  return kind === "explicit" ? "" : kind;
}

/** Whether the player can search for this modifier. */
export function searchable(stat: StatFilter): boolean {
  return stat.id !== "";
}

/** Reads a min or max field: empty or not a number means no limit. */
export function readNumber(text: string): number | null {
  const trimmed = text.trim().replace(",", ".");
  if (trimmed === "") return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

/** A number for a min or max field: no trailing zeros, at most two decimals. */
export function showNumber(value: number | null): string {
  return value === null ? "" : String(Math.round(value * 100) / 100);
}

/** How many modifiers the search uses, for the Search button. */
export function searchedCount(search: Search): number {
  return search.stats.filter((stat) => stat.enabled && searchable(stat)).length;
}

/**
 * Turns a modifier on with its rolled value as the min, the way the price check starts.
 * A modifier searched by a max ("reduced") keeps that max.
 */
export function turnOn(stat: StatFilter): StatFilter {
  if (stat.min !== null || stat.max !== null || stat.value === null) return { ...stat, enabled: true };
  return stat.value < 0 ? { ...stat, enabled: true, max: stat.value } : { ...stat, enabled: true, min: stat.value };
}

/** "Search 3 modifiers", "Search by base type only". */
export function searchLabel(search: Search): string {
  const count = searchedCount(search);
  if (count === 0) return search.name ? "Search by name" : "Search by base type";
  return count === 1 ? "Search 1 modifier" : `Search ${count} modifiers`;
}
