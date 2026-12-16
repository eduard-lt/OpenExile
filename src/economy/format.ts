// Numbers, sorting and chart geometry for the economy page. No Vue here, so it is tested
// with `npm test`.
import type { Item, League, Point } from "./types.ts";

/** Short names players use for the common currencies. */
export function shortCurrency(name: string): string {
  const short: Record<string, string> = {
    "Exalted Orb": "ex",
    "Divine Orb": "div",
    "Chaos Orb": "c",
  };
  return short[name] ?? name;
}

/** A price-sized number: enough digits to compare, no more. */
export function formatNumber(value: number): string {
  const size = Math.abs(value);
  if (size === 0) return "0";
  if (size >= 1_000_000) return `${trim((value / 1_000_000).toFixed(1))}M`;
  if (size >= 10_000) return `${trim((value / 1_000).toFixed(1))}k`;
  if (size >= 100) return Math.round(value).toLocaleString("en-US");
  if (size >= 10) return trim(value.toFixed(1));
  if (size >= 1) return trim(value.toFixed(2));
  return trim(value.toPrecision(2));
}

function trim(text: string): string {
  return text.includes(".") ? text.replace(/\.?0+$/, "") : text;
}

export interface PriceText {
  /** Such as "1.25 div" or "38 ex". */
  main: string;
  /** The same price in the base currency when the main text is in divines. */
  sub: string | null;
}

/** How prices are shown: in divines once worth one (auto), always in the base currency, or always in divines. */
export type PriceUnit = "auto" | "base" | "divine";

function inDivines(price: number, league: Pick<League, "base" | "divine">, unit: PriceUnit): boolean {
  if (!league.divine || league.base === "Divine Orb" || unit === "base") return false;
  return unit === "divine" || price >= league.divine;
}

/** A price in the league's base currency; worth a divine or more, also in divines. */
export function formatPrice(
  price: number | null,
  league: Pick<League, "base" | "divine">,
  unit: PriceUnit = "auto",
): PriceText {
  const base = shortCurrency(league.base);
  if (price == null) return { main: "No price", sub: null };
  if (league.divine && inDivines(price, league, unit)) {
    return { main: `${formatNumber(price / league.divine)} div`, sub: `${formatNumber(price)} ${base}` };
  }
  return { main: `${formatNumber(price)} ${base}`, sub: null };
}

export interface PricePart {
  amount: string;
  unit: "base" | "divine";
}

/**
 * The same choice as `formatPrice`, split into number and currency so the page can draw
 * the currency's picture. `sub` is the base currency amount under a divine price.
 */
export function priceParts(
  price: number | null,
  league: Pick<League, "base" | "divine">,
  unit: PriceUnit = "auto",
): { main: PricePart; sub: PricePart | null } | null {
  if (price == null) return null;
  if (league.divine && inDivines(price, league, unit)) {
    return {
      main: { amount: formatNumber(price / league.divine), unit: "divine" },
      sub: { amount: formatNumber(price), unit: "base" },
    };
  }
  return { main: { amount: formatNumber(price), unit: "base" }, sub: null };
}

/** Rising, falling or flat, for colouring a change. */
export function direction(percent: number | null): "up" | "down" | "flat" {
  if (percent == null || !Number.isFinite(percent) || Math.abs(percent) < 0.05) return "flat";
  return percent > 0 ? "up" : "down";
}

/** "+4.2%", "−3.1%", "0%"; empty when unknown. */
export function formatChange(percent: number | null): string {
  if (percent == null || !Number.isFinite(percent)) return "";
  const rounded = Math.abs(percent) >= 100 ? Math.round(percent) : Math.round(percent * 10) / 10;
  if (rounded === 0) return "0%";
  return `${rounded > 0 ? "+" : "−"}${Math.abs(rounded).toLocaleString("en-US")}%`;
}

/** "just now", "12 minutes ago", "3 hours ago". */
export function formatAge(seconds: number): string {
  if (seconds < 90) return "just now";
  if (seconds < 90 * 60) return `${Math.round(seconds / 60)} minutes ago`;
  if (seconds < 36 * 3600) return `${Math.round(seconds / 3600)} hours ago`;
  return `${Math.round(seconds / 86400)} days ago`;
}

export type SortKey = "price" | "changeDay" | "changeWeek" | "name";

/** Narrows by name or base type (case and accents ignored), then sorts. Missing values go last. */
export function arrange(items: Item[], query: string, sort: SortKey): Item[] {
  const fold = (text: string) =>
    text
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase();
  const words = fold(query).split(/\s+/).filter(Boolean);
  const found = items.filter((item) => {
    const text = fold(`${item.name} ${item.base ?? ""}`);
    return words.every((word) => text.includes(word));
  });
  if (sort === "name") return [...found].sort((a, b) => a.name.localeCompare(b.name));
  return [...found].sort((a, b) => {
    const x = a[sort];
    const y = b[sort];
    if (x == null && y == null) return a.name.localeCompare(b.name);
    if (x == null) return 1;
    if (y == null) return -1;
    return y - x;
  });
}

/** An SVG path through values, scaled to fill width × height (top is high). */
export function sparkPath(values: number[], width: number, height: number): string {
  if (values.length < 2) return "";
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const step = width / (values.length - 1);
  return values
    .map((value, index) => {
      const x = index * step;
      const y = max === min ? height / 2 : height - ((value - min) / span) * height;
      return `${index === 0 ? "M" : "L"}${round(x)} ${round(y)}`;
    })
    .join(" ");
}

/** The sparkline closed down to the bottom edge, for its fill. */
export function sparkArea(values: number[], width: number, height: number): string {
  const line = sparkPath(values, width, height);
  return line ? `${line} L${width} ${height} L0 ${height} Z` : "";
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}

/** About `count` round values covering min..max, for an axis. */
export function niceTicks(min: number, max: number, count = 4): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [];
  if (max === min) {
    const pad = Math.abs(min) * 0.1 || 1;
    min -= pad;
    max += pad;
  }
  const rough = (max - min) / count;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough) ?? 10 * power;
  const first = Math.floor(min / step + 1e-9);
  const last = Math.ceil(max / step - 1e-9);
  const ticks: number[] = [];
  for (let index = first; index <= last; index += 1) {
    ticks.push(Number((index * step).toPrecision(12)));
  }
  return ticks;
}

export interface Chart {
  line: string;
  area: string;
  /** Y axis: value and its height in the chart. */
  yTicks: { value: number; y: number }[];
  /** X axis: one mark per day (or fewer), at midnight UTC. */
  xTicks: { time: number; x: number }[];
  x: (time: number) => number;
  y: (price: number) => number;
}

/** Geometry for a price chart of width × height (plot area, without labels). */
export function chart(points: Point[], width: number, height: number): Chart | null {
  if (points.length < 2) return null;
  const prices = points.map((point) => point.price);
  const ticks = niceTicks(Math.min(...prices), Math.max(...prices));
  const low = ticks[0];
  const high = ticks[ticks.length - 1];
  const start = points[0].time;
  const end = points[points.length - 1].time;
  const x = (time: number) => round(((time - start) / (end - start || 1)) * width);
  const y = (price: number) => round(height - ((price - low) / (high - low || 1)) * height);
  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.time)} ${y(p.price)}`).join(" ");
  const area = `${line} L${x(end)} ${height} L${x(start)} ${height} Z`;
  const day = 86_400;
  const days = Math.max(1, Math.ceil((end - start) / day));
  const every = Math.max(1, Math.ceil(days / 7)) * day;
  const xTicks: Chart["xTicks"] = [];
  for (let time = Math.ceil(start / day) * day; time <= end; time += every) {
    xTicks.push({ time, x: x(time) });
  }
  return { line, area, yTicks: ticks.map((value) => ({ value, y: y(value) })), xTicks, x, y };
}

/** The point nearest a time, for the chart's readout. */
export function nearest(points: Point[], time: number): Point | null {
  let best: Point | null = null;
  for (const point of points) {
    if (!best || Math.abs(point.time - time) < Math.abs(best.time - time)) best = point;
  }
  return best;
}

/** "16 Dec" in the player's own time zone; with the hour for a readout. */
export function formatDate(time: number, withHour = false): string {
  const date = new Date(time * 1000);
  const day = date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  if (!withHour) return day;
  return `${day}, ${date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
}

/** The key a starred item is kept under. */
export function starKey(item: { kind: string; category: string; id: number }): string {
  return `${item.kind}:${item.category}:${item.id}`;
}

/**
 * The biggest rises and falls over the last day, among items with a price and a change.
 * Items listed fewer than `minListed` times are left out when the count is known, since a
 * handful of listings can move by thousands of percent.
 */
export function movers(items: Item[], count: number, minListed = 5): { risers: Item[]; fallers: Item[] } {
  const known = items.filter(
    (item) =>
      item.price != null &&
      item.changeDay != null &&
      Number.isFinite(item.changeDay) &&
      (item.listed == null || item.listed >= minListed),
  );
  const risers = known
    .filter((item) => item.changeDay! > 0)
    .sort((a, b) => b.changeDay! - a.changeDay!)
    .slice(0, count);
  const fallers = known
    .filter((item) => item.changeDay! < 0)
    .sort((a, b) => a.changeDay! - b.changeDay!)
    .slice(0, count);
  return { risers, fallers };
}

/** The points of the last `seconds` before the newest one; all of them when `seconds` is 0. */
export function recent(points: Point[], seconds: number): Point[] {
  if (!seconds || !points.length) return points;
  const from = points[points.length - 1].time - seconds;
  return points.filter((point) => point.time >= from);
}

/** Lowest and highest price, and the change from first to last. */
export function spread(points: Point[]): { low: number; high: number; change: number | null } | null {
  if (!points.length) return null;
  const prices = points.map((point) => point.price);
  const first = prices[0];
  const last = prices[prices.length - 1];
  return {
    low: Math.min(...prices),
    high: Math.max(...prices),
    change: first > 0 ? ((last - first) / first) * 100 : null,
  };
}
