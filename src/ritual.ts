// The Ritual helpers (roadmap Part 4f): what the Favours key reads from the grid
// (src-tauri/src/favours.rs `FavourScan`) and what the Ritual page lists
// (`RitualWatch`). No Vue here, so it is tested with `npm test`.
import { price, shortNumber } from "./trade-helper.ts";

export interface Favour {
  name: string;
  /** In the base currency; null when poe2scout has no price. */
  price: number | null;
  column: number;
  row: number;
  columns: number;
  rows: number;
  /** Worth the highlight price or more, or on the player's watch list. */
  valuable: boolean;
  /** On the player's own watch list. */
  watched: boolean;
  /** The most valuable item on the grid. */
  best: boolean;
  /** Another item looked almost as alike. */
  unsure: boolean;
  icon: string | null;
}

export interface Hovered {
  name: string;
  price: number | null;
  /** Its Tribute price, from its description. */
  cost: number | null;
}

export interface FavourScan {
  league: string;
  unit: string;
  divine: number | null;
  tribute: number | null;
  favours: Favour[];
  unnamed: number;
  hovered: Hovered | null;
  /** In the base currency. */
  highlightAbove: number;
  /** Game pixels: x, y, cell size. */
  grid: [number, number, number];
  fetchedAt: number | null;
  note: string | null;
}

export interface WatchItem {
  name: string;
  kind: "omen" | "audience" | "unique" | "other";
  price: number;
  icon: string | null;
  /** On the player's own watch list. */
  watched: boolean;
}

export interface RitualWatch {
  league: string;
  unit: string;
  divine: number | null;
  items: WatchItem[];
  fetchedAt: number;
  note: string | null;
}

type Money = { unit: string; divine: number | null };

/** "12 ex", "3.4 div", or "no price". */
export function worth(value: number | null, money: Money): string {
  if (value == null) return "no price";
  return price(value, money);
}

/** "1,067" */
export function tribute(value: number): string {
  return value.toLocaleString("en-US");
}

/** Currency per 1,000 Tribute: "2.7 ex per 1,000 Tribute". Empty without a cost. */
export function perThousand(hovered: Hovered, money: Money): string {
  if (hovered.price == null || hovered.cost == null || hovered.cost <= 0) return "";
  const value = (hovered.price / hovered.cost) * 1000;
  return `${price(value, money) || `${shortNumber(value)} ${money.unit}`} per 1,000 Tribute`;
}

/** The highlight price in the base currency, from the setting in divines. */
export function highlightIn(divines: number, money: Money): number {
  return divines * (money.divine ?? 1);
}

/** "row 2, column 1" (counted from 1, as the player sees the grid). */
export function place(favour: Favour): string {
  return `row ${favour.row + 1}, column ${favour.column + 1}`;
}

/** The frames page's CSS grid placement for one favour. */
export function area(favour: Favour): string {
  const row = favour.row + 1;
  const column = favour.column + 1;
  return `${row} / ${column} / ${row + favour.rows} / ${column + favour.columns}`;
}

/** What the frames show: valuable ones and the best always, and cheaper named ones only
 * as a small tag. */
export function framed(scan: FavourScan): Favour[] {
  return scan.favours.filter((favour) => favour.price != null || favour.watched);
}

/** A short summary under the list: "2 more items not recognised (cheap uniques, or a picture
 * OpenExile lacks)." */
export function unnamedText(count: number): string {
  if (count <= 0) return "";
  const items = count === 1 ? "1 more item" : `${count} more items`;
  return `${items} not recognised: a cheap unique, or a picture OpenExile does not have.`;
}

/** The watch list with `name` added or taken off (names compared without case). */
export function toggleWatched(watched: string[], name: string): string[] {
  const key = name.trim().toLowerCase();
  if (!key) return watched;
  return watched.some((w) => w.trim().toLowerCase() === key)
    ? watched.filter((w) => w.trim().toLowerCase() !== key)
    : [...watched, name.trim()];
}

export function isWatched(watched: string[], name: string): boolean {
  const key = name.trim().toLowerCase();
  return watched.some((w) => w.trim().toLowerCase() === key);
}
