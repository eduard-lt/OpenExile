// The "List at" line of the price check: a price to type into the game's Set Item Price
// box, worked out from the cheapest listings the price check already fetched. Nothing
// extra is sent anywhere, and nothing is typed into the game: the player reads it and
// types it in (docs/ROADMAP-ECONOMY-AI.md, Part 4d). No Vue here, so it is tested with
// `npm test`.

import type { Listing } from "./price-check.ts";

/** What the listing currencies are worth. Mirrors `Rates` in src-tauri/src/economy_api.rs. */
export interface Rates {
  /** Short name of the base currency, such as "ex". */
  unit: string;
  /** The base currency's trade id, such as "exalted". */
  base: string;
  /** One of each currency (by trade id, such as "divine") in the base currency. */
  prices: Record<string, number>;
  /** The currency the player lists in: "auto", "exalted" or "divine". */
  listIn: string;
}

/** A whole number of one currency, as the Set Item Price box takes it. */
export interface Price {
  amount: number;
  /** Trade id, such as "divine". */
  currency: string;
}

export interface ListAt {
  /** Just under the cheapest real offer, rounded the way players price. */
  list: Price;
  /** The same price in the other currency, such as "≈ 1,150 ex". Empty when unknown. */
  other: string;
  /** Lower, to sell quickly. Null when there is no sensible lower price. */
  fast: Price | null;
  /** "good" or "low". */
  confidence: "good" | "low";
  /** Plain-words notes: why the confidence is low, what was skipped. */
  notes: string[];
}

/** Listings far under the rest are skipped: under this share of the middle price. */
const FIXER_SHARE = 0.5;
/** "Sell fast" asks about this much less than the cheapest real offer. */
const FAST_SHARE = 0.9;
/** In "auto", Divine Orbs are used when whole divines lose at most this share. */
const DIVINE_LOSS = 0.1;

const NAMES: Record<string, string> = {
  exalted: "ex",
  divine: "div",
  chaos: "c",
};

export function priceText(price: Price): string {
  return `${price.amount.toLocaleString("en-US")} ${NAMES[price.currency] ?? price.currency}`;
}

/** The step players round to: 1 under 20, 5 under 100, 10 under 1,000, then 50 and 100. */
export function step(amount: number): number {
  if (amount < 20) return 1;
  if (amount < 100) return 5;
  if (amount < 1000) return 10;
  if (amount < 5000) return 50;
  return 100;
}

/** Rounded down to the step for its size, never under 1. */
export function roundDown(amount: number): number {
  const size = step(amount);
  return Math.max(1, Math.floor(amount / size + 1e-9) * size);
}

function median(sorted: number[]): number {
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** The most used currency among the listings. */
function mainCurrency(listings: Listing[]): string | undefined {
  const counts = new Map<string, number>();
  for (const listing of listings) counts.set(listing.currency, (counts.get(listing.currency) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
}

/**
 * A value in the counting currency as a whole price. Divine Orbs when the player asked
 * for them (and it is worth one), or in "auto" when whole divines lose little; otherwise
 * the counting currency rounded to the player's steps.
 */
function asPrice(value: number, unit: string, divine: number | null, listIn: string): Price {
  if (divine && unit !== "divine" && listIn !== "exalted") {
    const divines = value / divine;
    const whole = Math.floor(divines + 1e-9);
    const useDivine =
      whole >= 1 && (listIn === "divine" || (divines - whole) / divines <= DIVINE_LOSS);
    if (useDivine) return { amount: whole, currency: "divine" };
  }
  return { amount: roundDown(value), currency: unit };
}

function otherText(price: Price, unit: string, divine: number | null): string {
  if (!divine || unit === "divine") return "";
  if (price.currency === "divine") return `≈ ${priceText({ amount: roundDown(price.amount * divine), currency: unit })}`;
  const divines = price.amount / divine;
  if (divines < 0.1) return "";
  return `≈ ${Math.round(divines * 10) / 10} div`;
}

/** A currency's price from the exchange (in the base currency), per item. */
function fromExchange(price: number, rates?: Rates | null): ListAt {
  const unit = rates?.prices[rates.base] ? rates.base : "exalted";
  const ratio = (currency: string) =>
    rates?.prices[currency] && rates.prices[unit] ? rates.prices[currency] / rates.prices[unit] : null;
  const divine = ratio("divine");
  const chaos = unit === "chaos" ? null : ratio("chaos");
  const listIn = rates?.listIn ?? "auto";
  const list = exchangePrice(price, unit, divine, chaos, listIn);
  const fastPrice = exchangePrice(price * FAST_SHARE, unit, divine, chaos, listIn);
  const same = fastPrice.amount === list.amount && fastPrice.currency === list.currency;
  return {
    list,
    other: otherText(list, unit, divine),
    fast: same ? null : fastPrice,
    confidence: "good",
    notes: ["Currency: priced from the exchange, not from the listings. The price is for one."],
  };
}

/**
 * Exchange prices can be under one exalted (15.6 chaos): then whole Chaos Orbs, or a
 * decimal when even chaos is too big, instead of rounding up to a whole exalted.
 */
function exchangePrice(
  value: number,
  unit: string,
  divine: number | null,
  chaos: number | null,
  listIn: string,
): Price {
  if (value >= 1) return asPrice(value, unit, divine, listIn);
  if (chaos && value / chaos >= 1) return { amount: roundDown(value / chaos), currency: "chaos" };
  return { amount: Math.round(value * 100) / 100, currency: unit };
}

/** One step under `list`: a divine less, or the base currency; null if there is none. */
function lower(list: Price, unit: string, cheapest: number): Price | null {
  if (list.currency === "divine" && list.amount >= 2) return { amount: list.amount - 1, currency: "divine" };
  if (list.currency === "divine") return { amount: roundDown(cheapest * FAST_SHARE), currency: unit };
  const less = roundDown(list.amount - step(list.amount));
  return less < list.amount ? { amount: less, currency: unit } : null;
}

/**
 * Suggests a listing price from a price check's listings, or null when there is nothing
 * to go on. With `rates`, listings in every currency count; without, only the ones in
 * the currency most of them use.
 */
export function listAt(
  listings: Listing[],
  total: number,
  rates?: Rates | null,
  exchange?: { price: number | null } | null,
): ListAt | null {
  // Currency: the in-game Currency Exchange is the real market; the trade site's cheapest
  // single listings are often stale or bait (owner's report, 2026-12-17: an Incurable Hide
  // showed 1 ex while the exchange paid 15.6 chaos).
  if (exchange) {
    if (exchange.price && exchange.price > 0) return fromExchange(exchange.price, rates);
    const found = listAt(listings, total, rates);
    if (!found) return null;
    return {
      ...found,
      confidence: "low",
      notes: ["Exchange price unknown: for currency, check the in-game Currency Exchange first.", ...found.notes],
    };
  }
  const notes: string[] = [];
  const main = mainCurrency(listings);
  if (!main) return null;

  // The counting currency: the league's base with rates, else the main listing currency.
  const unit = rates?.prices[rates.base] ? rates.base : main;
  const rate = (currency: string): number | null => {
    if (currency === unit) return 1;
    return rates?.prices[currency] && rates.prices[unit] ? rates.prices[currency] / rates.prices[unit] : null;
  };
  const divine = rate("divine");
  const listIn = rates?.listIn ?? "auto";

  let usable = listings.filter((listing) => listing.amount > 0 && rate(listing.currency) !== null);
  if (usable.length < listings.length) {
    notes.push(`${listings.length - usable.length} listed in a currency with no known price, left out.`);
  }
  // Offline sellers cannot be bought from now; use the rest when there are enough.
  const reachable = usable.filter((listing) => listing.online || listing.instant);
  if (reachable.length >= 3 && reachable.length < usable.length) usable = reachable;
  if (!usable.length) return null;

  const values = usable.map((listing) => listing.amount * rate(listing.currency)!).sort((a, b) => a - b);
  const middle = median(values);
  const real = values.filter((value) => value >= middle * FIXER_SHARE);
  const skipped = values.length - real.length;
  if (skipped) {
    notes.push(
      `Skipped ${skipped} listed far under the rest (price fixers or mistakes).`,
    );
  }

  const cheapest = real[0];
  const list = asPrice(cheapest, unit, divine, listIn);
  const worth = (price: Price) => price.amount * (price.currency === unit ? 1 : (divine ?? 1));
  let fast: Price | null = asPrice(cheapest * FAST_SHARE, unit, divine, listIn);
  if (worth(fast) >= worth(list)) fast = lower(list, unit, cheapest);

  let low = false;
  if (real.length < 4 || total < 5) {
    low = true;
    notes.unshift(`Only ${Math.min(real.length, total)} listings to compare: check the trade site before listing.`);
  } else if (real[1] !== undefined && cheapest < real[1] * 0.7) {
    low = true;
    notes.unshift("The cheapest is well under the next one: it may be a one-off.");
  }

  return { list, other: otherText(list, unit, divine), fast, confidence: low ? "low" : "good", notes };
}
