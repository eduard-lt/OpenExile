// The Runeshape reward prices: what the Rust side sends after the Runeshape key reads the
// menu (src-tauri/src/overlay.rs `RewardPrices`, src-tauri/src/rewards.rs `Reward`). No
// Vue here, so it is tested with `npm test`.
import { price, shortNumber } from "./trade-helper.ts";

export interface Reward {
  /** The line as read, such as "3x Regal Orb". */
  read: string;
  tradeLabel?: string | null;
  quantity: number;
  /** The item it was matched to, as poe2scout names it; null if nothing matched. */
  item: string | null;
  /** The item's picture as a data URL. */
  icon: string | null;
  /** Price of one, in the base currency. */
  each: number | null;
  /** quantity × each. */
  total: number | null;
  best: boolean;
}

export interface RewardPrices {
  league: string;
  /** Short name of the base currency, such as "ex". */
  unit: string;
  /** One Divine Orb in the base currency. */
  divine: number | null;
  rewards: Reward[];
  /** Unix seconds. */
  fetchedAt: number | null;
  note: string | null;
  /** For each reward, physical pixels from the panel's top to its line's middle in the menu. */
  rows: number[];
}

/** The total, in divines once worth one: "1.9 ex", "1.2 div", or "no price". */
export function total(reward: Reward, prices: RewardPrices): string {
  if (reward.tradeLabel) return reward.tradeLabel;
  if (reward.total == null) return "no price";
  return price(reward.total, prices);
}

/** "3 × 0.64 ex" for more than one, empty for one or no price. */
export function each(reward: Reward, prices: RewardPrices): string {
  if (reward.each == null || reward.quantity <= 1) return "";
  return `${reward.quantity} × ${shortNumber(reward.each)} ${prices.unit}`;
}

/** The name to show: poe2scout's, else what was read without the count. */
export function name(reward: Reward): string {
  return reward.item ?? reward.read.replace(/^\d+x\s+/, "");
}

/** "3×" in front of the name. */
export function count(reward: Reward): string {
  return reward.quantity > 1 ? `${reward.quantity}×` : "1×";
}

/** Where the prices come from and how old they are: "poe2scout, 12 min ago". */
export function source(prices: RewardPrices, now = Date.now()): string {
  if (prices.fetchedAt == null) return "";
  const minutes = Math.max(0, Math.round((now / 1000 - prices.fetchedAt) / 60));
  const age = minutes < 1 ? "just now" : minutes < 60 ? `${minutes} min ago` : `${Math.round(minutes / 60)} h ago`;
  return `Prices: poe2scout, ${age}`;
}
