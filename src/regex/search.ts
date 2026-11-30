// Builds text for the game's search boxes (stash "Highlight Items", vendors).
// What the search box does was tested in game; see "Regex builder data" in docs/PLAN.md.

/** The game refuses longer search strings. */
export const MAX_LENGTH = 250;

/** Shorter pieces could match text we do not know about, such as random rare item names. */
const MIN_TOKEN = 3;

/**
 * Splits a line into the parts a search can safely match: lowercase letters and spaces,
 * never values (the item shows them with their roll range) or regex symbols.
 */
function segments(line: string): string[] {
  return line
    .toLowerCase()
    .split(/[^a-z ]+/)
    .map((part) => part.trim())
    .filter((part) => part.length >= MIN_TOKEN);
}

/**
 * The shortest piece of `lines` that appears in none of `avoid`.
 * Returns undefined when every piece also appears elsewhere.
 */
export function shortestUnique(lines: string[], avoid: string[]): string | undefined {
  const others = avoid.map((text) => text.toLowerCase());
  for (const piece of pieces(lines)) {
    if (!others.some((text) => text.includes(piece))) return piece;
  }
  return undefined;
}

/**
 * Whether a search piece finds a line. Pieces are plain text, or two parts joined by ".*"
 * (the second part later in the same line). The game does not match across lines.
 */
export function matches(piece: string, line: string): boolean {
  let from = 0;
  for (const part of piece.split(".*")) {
    const at = line.indexOf(part, from);
    if (at === -1) return false;
    from = at + part.length;
  }
  return true;
}

/**
 * When no plain piece is unique: first two pieces joined by ".*", such as "dds.*phys" for
 * "Adds # to # Physical Damage". If that fails too (the lines sit word for word inside
 * other lines), the piece that matches the fewest of `groups`. Never matches `avoid`.
 * Returns the groups the piece matches.
 */
export function leastShared(
  lines: string[],
  avoid: string[],
  groups: string[][],
): { piece: string; shared: number[] } | undefined {
  const fixed = avoid.map((text) => text.toLowerCase());
  const lowered = groups.map((group) => group.map((text) => text.toLowerCase()));
  const sharedBy = (piece: string) =>
    lowered.flatMap((group, index) =>
      group.some((text) => matches(piece, text)) ? [index] : [],
    );

  let best: { piece: string; shared: number[] } | undefined;
  const consider = (piece: string) => {
    if (fixed.some((text) => matches(piece, text))) return false;
    const shared = sharedBy(piece);
    if (!best || shared.length < best.shared.length) best = { piece, shared };
    return shared.length === 0;
  };

  for (const piece of pieces(lines)) if (consider(piece)) return best;
  for (const piece of pairs(lines)) if (consider(piece)) return best;
  return best;
}

/** Pieces of 3 to 6 letters inside one word of `part`, shortest first. */
function wordPieces(part: string): string[] {
  const found: string[] = [];
  for (let length = MIN_TOKEN; length <= 6; length++) {
    for (let start = 0; start + length <= part.length; start++) {
      const piece = part.slice(start, start + length);
      if (!piece.includes(" ")) found.push(piece);
    }
  }
  return found;
}

/** "a.*b" with a and b from different parts of one line, in order, shortest first. */
function pairs(lines: string[]): string[] {
  const found = new Set<string>();
  for (const line of lines) {
    const parts = segments(line);
    for (let i = 0; i < parts.length; i++) {
      for (let j = i + 1; j < parts.length; j++) {
        for (const a of wordPieces(parts[i])) {
          for (const b of wordPieces(parts[j])) found.add(`${a}.*${b}`);
        }
      }
    }
  }
  return [...found].sort((a, b) => a.length - b.length);
}

/**
 * Every candidate piece, shortest first. Pieces inside one word come first: ones across a
 * space, such as "a f" from "extra fire", match too much text we cannot check.
 */
function* pieces(lines: string[]): Generator<string> {
  const parts = lines.flatMap(segments);
  const longest = Math.max(0, ...parts.map((part) => part.length));
  for (const acrossWords of [false, true]) {
    for (let length = MIN_TOKEN; length <= longest; length++) {
      for (const part of parts) {
        for (let start = 0; start + length <= part.length; start++) {
          const piece = part.slice(start, start + length);
          if (piece.startsWith(" ") || piece.endsWith(" ")) continue;
          if (piece.includes(" ") === acrossWords) yield piece;
        }
      }
    }
  }
}

export interface Query {
  /** Items with any of these are not highlighted. */
  avoid: string[];
  /** Items need these to be highlighted. */
  want: string[];
  /** True: every wanted piece. False: at least one. */
  wantAll: boolean;
}

/**
 * Words in one quoted group must all match on one line; separate groups must all match.
 * Inside a group, `|` means either and a leading `!` excludes.
 */
export function buildSearch({ avoid, want, wantAll }: Query): string {
  const groups: string[] = [];
  if (avoid.length) groups.push(`"!${avoid.join("|")}"`);
  if (want.length) {
    if (wantAll) groups.push(...want.map((piece) => `"${piece}"`));
    else groups.push(`"${want.join("|")}"`);
  }
  return groups.join(" ");
}
