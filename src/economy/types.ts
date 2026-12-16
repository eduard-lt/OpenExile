// What the Rust side sends for the economy page. Mirrors src-tauri/src/economy.rs.

export interface Fetched<T> {
  data: T;
  /** Unix seconds. */
  fetchedAt: number;
  /** Set when the data is older than wanted, and why. */
  note: string | null;
}

export interface League {
  name: string;
  /** The currency prices are given in, such as "Exalted Orb". */
  base: string;
  baseId: string | null;
  /** One Divine Orb in the base currency. */
  divine: number | null;
  baseIcon: string | null;
  divineIcon: string | null;
}

export interface Category {
  kind: "currency" | "unique";
  id: string;
  label: string;
  icon: string | null;
}

export interface Item {
  id: number;
  name: string;
  /** Uniques: the base type. */
  base: string | null;
  category: string;
  baseId: string | null;
  /** Picture address on GGG's image server; shown through `economy_icons`. */
  icon: string | null;
  price: number | null;
  listed: number | null;
  /** Daily prices, oldest first. */
  trend: number[];
  changeDay: number | null;
  changeWeek: number | null;
}

export interface Point {
  /** Unix seconds. */
  time: number;
  price: number;
  listed: number;
}

export interface Traded {
  baseId: string;
  price: number;
  volume: number;
}

export interface Exchange {
  /** Start of the hour, unix seconds. */
  hour: number;
  traded: Traded[];
}

export interface SourceCheck {
  source: string;
  status: number;
  at: number;
  headers: [string, string][];
}

/** One hit of the search across every category. Mirrors `Found` in economy.rs. */
export interface Found {
  id: number;
  name: string;
  base: string | null;
  category: string;
  price: number | null;
  icon: string | null;
}

/** An item starred on the page. Mirrors `Starred` in settings.rs. */
export interface Starred {
  kind: "currency" | "unique";
  category: string;
  id: number;
  name: string;
}
