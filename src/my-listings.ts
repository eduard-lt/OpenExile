// The My listings page (roadmap Part 4c): the player's own listings, found on the trade
// site by account name, each with today's price and a flag when it looks listed too
// cheap or too high. What the Rust side sends (src-tauri/src/my_listings.rs) and the
// maths. No Vue here, so it is tested with `npm test`.

import { listAt, type ListAt, type Price, type Rates } from "./list-at.ts";
import type { Listing, PriceCheck, Search } from "./price-check.ts";
import type { Help } from "./trade-helper.ts";

/** Mirrors `Owned` in src-tauri/src/owned.rs. */
export interface Owned {
  id: string;
  name: string;
  base: string;
  rarity: string;
  icon: string | null;
  itemLevel: number | null;
  /** The price is for the whole stack. */
  stack: number | null;
  corrupted: boolean;
  amount: number | null;
  currency: string | null;
  listed: string | null;
  text: string;
}

/** Mirrors `Mine` in src-tauri/src/my_listings.rs. */
export interface Mine {
  item: Owned;
  search: Search | null;
  unreadable: string | null;
  /** poe2scout's price for uniques, currency and gems. */
  market: Help | null;
}

/** Mirrors `Listed` in src-tauri/src/my_listings.rs. */
export interface Listed {
  league: string;
  account: string;
  searchId: string;
  total: number;
  /** Ids not fetched yet. */
  more: string[];
  items: Mine[];
  rates: Rates | null;
}

/** "Listed too cheap", "about right" or "listed too high". */
export type Tone = "under" | "fair" | "over";

export interface Flag {
  tone: Tone;
  /** How far the asking price is from today's price, in percent (negative = under). */
  percent: number;
  text: string;
}

/** Within this many percent of today's price counts as about right. */
export const FAIR = 10;

/** Account names compared the way players type them: any case, "#1234" optional. */
export function sameAccount(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false;
  const norm = (name: string) => name.trim().toLowerCase();
  const bare = (name: string) => norm(name).replace(/#\d+$/, "");
  if (norm(a) === norm(b)) return true;
  // Only one of the two has the number: compare the names alone.
  return /#\d+$/.test(a.trim()) !== /#\d+$/.test(b.trim()) && bare(a) === bare(b);
}

/** The price check's listings without the player's own, so they do not set the price. */
export function othersOnly(check: PriceCheck, account: string): PriceCheck {
  const listings = check.listings.filter((listing: Listing) => !sameAccount(listing.seller, account));
  const removed = check.listings.length - listings.length;
  return { ...check, listings, total: Math.max(0, check.total - removed) };
}

/** A price in the base currency, or null when the currency's worth is unknown. */
export function worth(amount: number, currency: string, rates: Rates | null | undefined): number | null {
  if (!rates) return null;
  const one = rates.prices[currency];
  return one ? amount * one : null;
}

export function flagFor(asked: number, today: number, against: string): Flag | null {
  if (!(asked > 0) || !(today > 0)) return null;
  const percent = ((asked - today) / today) * 100;
  const size = Math.round(Math.abs(percent));
  if (percent <= -FAIR) return { tone: "under", percent, text: `Listed too cheap: ${size}% under ${against}.` };
  if (percent >= FAIR) return { tone: "over", percent, text: `Listed too high: ${size}% over ${against}.` };
  return { tone: "fair", percent, text: `About right: within ${FAIR}% of ${against}.` };
}

/** The flag for a unique, currency or gem, from poe2scout's price of one. */
export function marketFlag(mine: Mine): Flag | null {
  const help = mine.market;
  if (!help?.market || !help.asked) return null;
  return flagFor(help.asked, help.market, "today's market price");
}

export interface Checked {
  /** The suggested price from other sellers' listings. */
  listAt: ListAt | null;
  flag: Flag | null;
}

/**
 * The flag for an item after its price check: the asking price against the "List at"
 * price worked out from other sellers' listings (the player's own are left out).
 */
export function checkedFlag(item: Owned, check: PriceCheck, account: string, rates: Rates | null): Checked {
  const others = othersOnly(check, account);
  const rateTable = check.rates ?? rates;
  const found = listAt(others.listings, others.total, rateTable);
  if (!found || item.amount === null || !item.currency) return { listAt: found, flag: null };
  const price = (p: Price) => worth(p.amount, p.currency, rateTable);
  const asked = worth(item.amount, item.currency, rateTable);
  const today = price(found.list);
  if (asked === null || today === null) {
    // Without rates, only the same currency can be compared.
    if (item.currency !== found.list.currency) return { listAt: found, flag: null };
    return { listAt: found, flag: flagFor(item.amount, found.list.amount, "the List at price") };
  }
  return { listAt: found, flag: flagFor(asked, today, "the List at price") };
}

/** "Doom Shell, Chain Mail", "2 × Divine Orb". */
export function itemName(item: Owned): string {
  const what = item.name ? `${item.name}, ${item.base}` : item.base;
  return item.stack && item.stack > 1 ? `${item.stack} × ${what}` : what;
}

/** Tally for the head of the page. */
export function tally(flags: (Flag | null)[]): Record<Tone | "unknown", number> {
  const counts = { under: 0, fair: 0, over: 0, unknown: 0 };
  for (const flag of flags) counts[flag?.tone ?? "unknown"] += 1;
  return counts;
}
