// Buy, defer or reroll: what the player's Tribute can still do on a Favours page. Only
// arithmetic on numbers the player typed or the Favours key read; it never acts in the game.
//
// Sources, read 2026-12-24 (docs/RITUAL-TEST.md): a reroll costs 1,000 Tribute and one is
// normal per map; guides give deferring as 10% of the price and back 6% cheaper, or 15% and
// back 10% cheaper. So every deferring answer is a range until it is checked in the game.

/** Share of a Favour's price that deferring costs: guides disagree. */
export const FEE = { low: 0.1, high: 0.15 };
/** A deferred Favour comes back this much cheaper, by the same guides. */
export const BACK = { low: 0.06, high: 0.1 };
export const REROLL = 1000;
/** Worth keeping after the last reroll, so a dear Favour can still be deferred. */
export const RESERVE = 1000;
/** The dearest Favours guides mention cost about 29,000, so the picture ends a little later. */
export const SCALE = 30_000;
export const MAX_TABLETS = 3;
/** "Deferring costs 20 to 30% reduced Tribute" on a Ritual Tablet. */
const TABLET = { low: 0.2, high: 0.3 };
/** Patient Devotion on the Atlas. */
const DEVOTION = 0.5;

/** What makes deferring cheaper; it stays the same from map to map, so it is kept. */
export interface Cuts {
  devotion: boolean;
  /** Ritual Tablets with cheaper deferring on the map. */
  tablets: number;
}

export interface Purse extends Cuts {
  tribute: number;
  /** The Favour's Tribute price, when known. */
  cost: number | null;
  want: boolean;
  rerolls: number;
  rerollCost: number;
}

export interface Share {
  low: number;
  high: number;
}

/** Share of the price deferring costs. Reductions add up, so enough of them make it free. */
export function feeShare({ devotion, tablets }: Cuts): Share {
  const cut = (each: number) => Math.max(0, 1 - (devotion ? DEVOTION : 0) - tablets * each);
  // Rounded, so 1 - 0.5 - 0.5 and the like stay exact.
  const round = (n: number) => Math.round(n * 1e4) / 1e4;
  return { low: round(FEE.low * cut(TABLET.high)), high: round(FEE.high * cut(TABLET.low)) };
}

export interface Reach {
  /** Affordable outright. */
  buy: number;
  /** Deferrable whichever guide is right. */
  defer: number;
  /** Deferrable only if the cheaper guide is right. */
  maybe: number;
}

/** The dearest Favour this Tribute buys or defers. Infinity when deferring is free. */
export function reach(tribute: number, share: Share): Reach {
  const top = (part: number) => (part > 0 ? Math.floor(tribute / part) : Infinity);
  return { buy: tribute, defer: top(share.high), maybe: top(share.low) };
}

export type Act = "buy" | "defer" | "try" | "short" | "reroll" | "king";

export interface Advice {
  act: Act;
  title: string;
  why: string;
}

const n = (value: number) => Math.round(value).toLocaleString("en-US");

export function range(low: number, high: number): string {
  return Math.round(low) === Math.round(high) ? n(low) : `${n(low)} to ${n(high)}`;
}

/** What to do with the Favour in front of the player. Null while a number is missing. */
export function advise(purse: Purse): Advice | null {
  const { tribute, cost, want, rerolls, rerollCost } = purse;
  if (tribute <= 0) return null;
  const canReroll = rerolls > 0 && tribute >= rerollCost;
  if (!want) {
    if (!canReroll) return { act: "king", title: "Give it to the King", why: `${n(tribute)} Tribute is lost when you leave the map.` };
    const left = tribute - rerollCost;
    return left >= RESERVE
      ? { act: "reroll", title: "Reroll", why: `${n(left)} Tribute stays for the next page.` }
      : { act: "reroll", title: "Reroll", why: `Only ${n(left)} stays: enough to defer, not to buy much.` };
  }
  if (cost == null || cost <= 0) return null;
  const share = feeShare(purse);
  const fee = { low: cost * share.low, high: cost * share.high };
  const price = fee.high === 0 ? "Costs nothing now" : `Costs about ${range(fee.low, fee.high)} now`;
  const back = `${price}, and it comes back 6 to 10% cheaper.`;
  if (cost <= tribute) {
    const starves = canReroll && tribute - cost < rerollCost + RESERVE && tribute - fee.high >= rerollCost;
    if (starves) return { act: "defer", title: "Defer it, then reroll", why: `${back} Or buy it and stop here.` };
    return { act: "buy", title: "Buy it", why: `${n(tribute - cost)} Tribute left after it.` };
  }
  if (fee.high <= tribute) {
    const more = canReroll && tribute - fee.high >= rerollCost;
    return { act: "defer", title: more ? "Defer it, then reroll" : "Defer it", why: back };
  }
  if (fee.low <= tribute) {
    return { act: "try", title: "Try to defer it", why: `Costs ${range(fee.low, fee.high)}: guides disagree, so it may just fit.` };
  }
  return { act: "short", title: "Out of reach", why: `Deferring needs ${range(fee.low - tribute, fee.high - tribute)} more Tribute.` };
}

/** "up to 45,300", or "anything" when nothing on the page can cost more. */
export function upTo(value: number): string {
  return value >= SCALE ? "anything" : `up to ${n(value >= 1000 ? Math.floor(value / 100) * 100 : value)}`;
}

/** How far along the picture a price sits, 0 to 100. */
export function along(value: number): number {
  return Math.round(Math.min(1, Math.max(0, value / SCALE)) * 1000) / 10;
}

const STORE = "openexile.ritual.v1";

/** The windows share this storage, so the overlay knows what was ticked on the Ritual tab. */
export function readCuts(): Cuts {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) ?? "null") as Partial<Cuts> | null;
    const tablets = Number(saved?.tablets);
    return { devotion: saved?.devotion === true, tablets: Number.isInteger(tablets) ? Math.min(MAX_TABLETS, Math.max(0, tablets)) : 0 };
  } catch {
    return { devotion: false, tablets: 0 };
  }
}

export function saveCuts({ devotion, tablets }: Cuts) {
  try {
    localStorage.setItem(STORE, JSON.stringify({ devotion, tablets }));
  } catch {
    // Storage full or blocked: the ticks still work for this visit.
  }
}
