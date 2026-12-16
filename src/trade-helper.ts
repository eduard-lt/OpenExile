// The trading helper: what the Rust side sends when someone whispers to buy, and the
// market line that the F10 price check shares (src-tauri/src/economy_api.rs `Help`,
// src-tauri/src/whisper.rs `Whisper`). No Vue here, so it is tested with `npm test`.

export interface Verdict {
  /** "under" (asking less than the market), "fair" or "over". */
  tone: "under" | "fair" | "over";
  text: string;
}

export interface Help {
  item: string;
  /** The item's picture as a data URL. */
  icon: string | null;
  /** Short name of the base currency, such as "ex". */
  unit: string;
  /** Market price of one, in the base currency. */
  market: number | null;
  /** One Divine Orb in the base currency, to show large prices in divines. */
  divine: number | null;
  /** The asking price of one, in the base currency. */
  asked: number | null;
  changeDay: number | null;
  changeWeek: number | null;
  listed: number | null;
  verdict: Verdict | null;
  /** Why something is missing, in plain words. */
  note: string | null;
  /** Unix seconds. */
  fetchedAt: number | null;
}

export interface Whisper {
  buyer: string;
  item: string;
  count: number;
  amount: number | null;
  currency: string | null;
  league: string | null;
  stash: string | null;
}

export interface TradeHelp {
  whisper: Whisper;
  help: Help;
}

const SHORT: Record<string, string> = {
  exalted: "ex",
  "exalted orb": "ex",
  divine: "div",
  "divine orb": "div",
  chaos: "c",
  "chaos orb": "c",
};

/** "1,250", "12.5", "0.42". */
export function shortNumber(value: number): string {
  if (Math.abs(value) >= 100) return Math.round(value).toLocaleString("en-US");
  if (Math.abs(value) >= 10) return String(Math.round(value * 10) / 10);
  return String(Math.round(value * 100) / 100);
}

/** "12 ex" for a price in the base currency; empty when unknown. */
export function inUnit(value: number | null, unit: string): string {
  return value == null || !Number.isFinite(value) ? "" : `${shortNumber(value)} ${unit}`;
}

/** What the buyer offers, as written: "3 div", "2,000 ex for 10", or "no price given". */
export function offer(whisper: Whisper): string {
  if (whisper.amount == null || !whisper.currency) return "no price given";
  const currency = SHORT[whisper.currency.toLowerCase()] ?? whisper.currency;
  const price = `${shortNumber(whisper.amount)} ${currency}`;
  return whisper.count > 1 ? `${price} for ${shortNumber(whisper.count)}` : price;
}

/** A price in divines once it is worth one, else in the base currency: "45.4 div", "120 ex". */
export function price(value: number | null, help: Pick<Help, "unit" | "divine">): string {
  if (value == null || !Number.isFinite(value)) return "";
  if (help.divine && value >= help.divine) return `${shortNumber(value / help.divine)} div`;
  return inUnit(value, help.unit);
}

export interface Change {
  text: string;
  tone: "up" | "down" | "flat";
}

/** "+4.2% day", "−10% week", leaving out what is unknown; each with its own colour. */
export function changes(help: Pick<Help, "changeDay" | "changeWeek">): Change[] {
  const part = (value: number | null, span: string): Change | null => {
    if (value == null || !Number.isFinite(value)) return null;
    const rounded = Math.abs(value) >= 100 ? Math.round(value) : Math.round(value * 10) / 10;
    const sign = rounded > 0 ? "+" : rounded < 0 ? "−" : "";
    const tone = rounded > 0 ? "up" : rounded < 0 ? "down" : "flat";
    return { text: `${sign}${Math.abs(rounded)}% ${span}`, tone };
  };
  return [part(help.changeDay, "day"), part(help.changeWeek, "week")].filter((c): c is Change => c !== null);
}
