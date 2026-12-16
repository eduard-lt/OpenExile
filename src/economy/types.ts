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

/** One pair of currencies traded in one finished hour, from GGG. Mirrors `Pair` in economy.rs. */
export interface Pair {
  a: string;
  b: string;
  /** How much of each side changed hands. */
  volumeA: number;
  volumeB: number;
  /** The cheapest and dearest trades of the hour, as `b` per one `a`. */
  low: number | null;
  high: number | null;
}

/** A currency the exchange route check can name. Mirrors `Coin` in economy.rs. */
export interface Coin {
  /** The game's base item id, as the exchange names it. */
  id: string;
  name: string;
  icon: string | null;
  /** One of it in the league's base currency. */
  price: number | null;
}

export interface Pairs {
  /** Start of the hour, unix seconds. */
  hour: number;
  coins: Coin[];
  pairs: Pair[];
}
