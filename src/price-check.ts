// The price check in the overlay: what the Rust side sends (src-tauri/src/overlay.rs) and
// how it is read out. No Vue here, so it is tested with `npm test`.

import type { Help } from "./trade-helper.ts";

export interface Listing {
  amount: number;
  /** The trade site's currency id, such as "exalted". */
  currency: string;
  /** When it was listed (ISO time), if the site said. */
  listed: string | null;
  online: boolean;
  stack: number | null;
}

export interface PriceCheck {
  league: string;
  total: number;
  listings: Listing[];
  /** poe2scout's market price for uniques and currency, when it has one. */
  market?: Help | null;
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
