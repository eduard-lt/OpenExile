// Reads what an AI sends to a tool. A wrong value gets an answer that names the right ones,
// so the AI can correct itself instead of guessing.

export type Args = Record<string, unknown>;

export function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** Names carry accents and two kinds of apostrophe; an AI writes them either way. */
export function fold(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/’/g, "'").toLowerCase().replace(/[-_\s]+/g, " ").trim();
}

/** One entry by its id or name: exact first, then a part of the name when only one has it. */
export function pick<T>(list: readonly T[], value: unknown, what: string, names: (one: T) => string[]): T {
  const wanted = typeof value === "number" ? String(value) : fold(text(value));
  const all = list.map((one) => names(one)[0]).join(", ");
  if (!wanted) throw new Error(`Give ${what}. One of: ${all}.`);
  const exact = list.find((one) => names(one).some((name) => fold(name) === wanted));
  if (exact) return exact;
  const part = list.filter((one) => names(one).some((name) => fold(name).includes(wanted)));
  if (part.length === 1) return part[0];
  throw new Error(`Unknown ${what} "${value}". One of: ${(part.length ? part.map((one) => names(one)[0]).join(", ") : all)}.`);
}

/** A list of names; nothing given is an empty list. */
export function pickAll<T>(list: readonly T[], value: unknown, what: string, names: (one: T) => string[]): T[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) throw new Error(`${what} must be a list.`);
  return value.map((one) => pick(list, one, what, names));
}

export function whole(value: unknown, what: string, min: number, max: number, fallback?: number): number {
  if ((value === undefined || value === null) && fallback !== undefined) return fallback;
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
    throw new Error(`${what} must be a number from ${min} to ${max}.`);
  }
  return Math.round(value);
}

/** Refuses misspelt inputs: a silently ignored one would give a wrong answer. */
export function only(args: Args, known: readonly string[]) {
  const odd = Object.keys(args).filter((key) => !known.includes(key));
  if (odd.length) throw new Error(`Unknown input ${odd.join(", ")}. This takes: ${known.join(", ") || "nothing"}.`);
}
