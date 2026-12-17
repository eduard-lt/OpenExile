// Reads the game's own Build Planner files (*.build). Guide sites such as Mobalytics and
// Maxroll offer them as "Download Build File"; the player downloads the file and gives it to
// us. We never fetch the guide pages ourselves.
//
// Format: GGG developer docs, "Build Planner" (version 1, experimental), read 2026-12-17:
// https://www.pathofexile.com/developer/docs/game#buildplanner
// A .build file is one JSON object. Every list entry may be a bare id string or an object.

/** Levels a part of the build is meant for, both ends included. */
export interface Levels {
  from: number;
  to: number;
}

export interface Support {
  id: string;
  name: string;
  levels: Levels | null;
  note: string;
}

export interface Skill {
  id: string;
  name: string;
  levels: Levels | null;
  note: string;
  supports: Support[];
}

export interface Passive {
  id: string;
  levels: Levels | null;
  /** 0 = both weapon sets, 1 or 2 = only that set. */
  weaponSet: number;
  note: string;
}

export interface Slot {
  id: string;
  name: string;
  x: number;
  y: number;
  levels: Levels | null;
  unique: string;
  note: string;
}

export interface Build {
  name: string;
  author: string;
  description: string;
  ascendancy: string;
  passives: Passive[];
  skills: Skill[];
  slots: Slot[];
}

/** Highest level in the game. A single number in `level_interval` means "from here on". */
export const MAX_LEVEL = 100;

/** Larger files are refused: real ones are a few hundred kB at most. */
export const MAX_BYTES = 2_000_000;

type Raw = Record<string, unknown>;

function isObject(value: unknown): value is Raw {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function uint(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : fallback;
}

/**
 * `level_interval` is either one level or [from, to]. The docs do not say what one number
 * means; we read it as "from this level on" (to be checked against real guide files).
 */
export function levels(value: unknown): Levels | null {
  if (typeof value === "number") {
    const from = uint(value, -1);
    return from < 0 ? null : { from, to: MAX_LEVEL };
  }
  if (Array.isArray(value) && value.length >= 1) {
    const from = uint(value[0], -1);
    const to = value.length >= 2 ? uint(value[1], -1) : MAX_LEVEL;
    if (from < 0 || to < 0) return null;
    return from <= to ? { from, to } : { from: to, to: from };
  }
  return null;
}

/** True when a part with these levels is meant for a character of `level`. */
export function appliesAt(range: Levels | null, level: number): boolean {
  return !range || (level >= range.from && level <= range.to);
}

/** True when a part only starts above `level`. */
export function comesLater(range: Levels | null, level: number): boolean {
  return !!range && range.from > level;
}

/** Splits "BoneCageRanged" into "Bone Cage Ranged". */
function words(id: string): string {
  return id
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .replace(/([a-zA-Z])(\d)/g, "$1 $2")
    .replace(/_/g, " ")
    .trim();
}

/**
 * A readable gem name from its item id, such as "Metadata/Items/Gems/SkillGemEarthquake" ->
 * "Earthquake". The ids are internal, so a few gems read differently in the game.
 */
export function gemName(id: string): string {
  const last = id.split("/").pop() ?? id;
  const bare = last.replace(/^(SkillGem|SupportGem|Gem)/, "");
  return words(bare || last) || id;
}

const SLOT_NAMES: Record<string, string> = {
  Weapon1: "Weapon",
  Offhand1: "Off hand",
  Weapon2: "Weapon (set 2)",
  Offhand2: "Off hand (set 2)",
  Helm: "Helmet",
  BodyArmour: "Body armour",
  Gloves: "Gloves",
  Boots: "Boots",
  Amulet: "Amulet",
  Ring1: "Left ring",
  Ring2: "Right ring",
  Belt: "Belt",
  Flask: "Flask",
};

export function slotName(id: string): string {
  return SLOT_NAMES[id] ?? words(id);
}

// From the docs' example ("Warrior1" in a Titan build). The other numbers are not
// documented and are left as the class name with its number.
const ASCENDANCIES: Record<string, string> = {
  Warrior1: "Titan",
};

export function ascendancyName(id: string): string {
  return ASCENDANCIES[id] ?? words(id);
}

function parseSupport(raw: unknown): Support | null {
  if (typeof raw === "string") return raw ? { id: raw, name: gemName(raw), levels: null, note: "" } : null;
  if (!isObject(raw) || !text(raw.id)) return null;
  const id = text(raw.id);
  return { id, name: gemName(id), levels: levels(raw.level_interval), note: text(raw.additional_text) };
}

function parseSkill(raw: unknown): Skill | null {
  if (typeof raw === "string") return raw ? { id: raw, name: gemName(raw), levels: null, note: "", supports: [] } : null;
  if (!isObject(raw) || !text(raw.id)) return null;
  const id = text(raw.id);
  const supports = Array.isArray(raw.support_skills) ? raw.support_skills : [];
  return {
    id,
    name: gemName(id),
    levels: levels(raw.level_interval),
    note: text(raw.additional_text),
    supports: supports.map(parseSupport).filter((s): s is Support => !!s),
  };
}

function parsePassive(raw: unknown): Passive | null {
  if (typeof raw === "string") return raw ? { id: raw, levels: null, weaponSet: 0, note: "" } : null;
  if (!isObject(raw) || !text(raw.id)) return null;
  const set = uint(raw.weapon_set);
  return {
    id: text(raw.id),
    levels: levels(raw.level_interval),
    weaponSet: set <= 2 ? set : 0,
    note: text(raw.additional_text),
  };
}

function parseSlot(raw: unknown): Slot | null {
  if (!isObject(raw) || !text(raw.inventory_id)) return null;
  const id = text(raw.inventory_id);
  return {
    id,
    name: slotName(id),
    x: uint(raw.slot_x),
    y: uint(raw.slot_y),
    levels: levels(raw.level_interval),
    unique: text(raw.unique_name),
    note: text(raw.additional_text),
  };
}

function list<T>(raw: unknown, parse: (entry: unknown) => T | null): T[] {
  return Array.isArray(raw) ? raw.map(parse).filter((entry): entry is T => entry !== null) : [];
}

/** Reads a .build file. Throws an Error with a sentence for the player when it is not one. */
export function parseBuild(source: string): Build {
  if (source.length > MAX_BYTES) throw new Error("That file is too large to be a build file.");
  let raw: unknown;
  try {
    // Some editors save a byte-order mark in front.
    raw = JSON.parse(source.replace(/^\uFEFF/, ""));
  } catch {
    throw new Error("That is not a build file: it is not JSON. Use the file from \"Download Build File\".");
  }
  if (!isObject(raw)) throw new Error("That is not a build file: it should hold one object.");
  const name = text(raw.name).trim();
  if (!name) throw new Error("That is not a build file: it has no name.");
  const build: Build = {
    name,
    author: text(raw.author).trim(),
    description: text(raw.description),
    ascendancy: text(raw.ascendancy),
    passives: list(raw.passives, parsePassive),
    skills: list(raw.skills, parseSkill),
    slots: list(raw.inventory_slots, parseSlot),
  };
  if (!build.passives.length && !build.skills.length && !build.slots.length) {
    throw new Error("That build file has no passives, skills or gear in it.");
  }
  return build;
}

// ---- Text markup ------------------------------------------------------------------------
// additional_text and description may use the game's tags: <b>{bold}, <red>{text},
// <rgb(255, 0, 0)>{text}; tags nest. We turn them into plain styled pieces, never HTML.

export interface Piece {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  size?: "small" | "medium" | "large";
  color?: string;
}

const COLOURS: Record<string, string> = {
  red: "#d9534f",
  orange: "#e8913a",
  yellow: "#e6c84f",
  green: "#6cbf5a",
  blue: "#5b9bd5",
  indigo: "#7a6fd0",
  violet: "#b07cd6",
  black: "#222222",
  white: "#f2efe6",
  grey: "#a09a90",
  bronze: "#b08d57",
  silver: "#c7c7c7",
  gold: "#d4af37",
  unique: "#af6025",
};

type Style = Omit<Piece, "text">;

function applyTag(tag: string, style: Style): Style | null {
  const t = tag.trim().toLowerCase();
  switch (t) {
    case "r":
      return { ...style, bold: false, italic: false, underline: false };
    case "b":
      return { ...style, bold: true };
    case "i":
      return { ...style, italic: true };
    case "u":
      return { ...style, underline: true };
    case "s":
      return { ...style, size: "small" };
    case "m":
      return { ...style, size: "medium" };
    case "l":
      return { ...style, size: "large" };
  }
  if (COLOURS[t]) return { ...style, color: COLOURS[t] };
  const rgb = /^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/.exec(t);
  if (rgb) {
    const [r, g, b] = rgb.slice(1).map((n) => Math.min(255, Number(n)));
    return { ...style, color: `rgb(${r}, ${g}, ${b})` };
  }
  return null;
}

/** Splits marked-up text into styled pieces. Unknown tags are kept as plain text. */
export function markup(source: string): Piece[] {
  const pieces: Piece[] = [];
  const stack: Style[] = [{}];
  let buffer = "";
  const flush = () => {
    if (buffer) pieces.push({ ...stack[stack.length - 1], text: buffer });
    buffer = "";
  };
  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    if (ch === "<") {
      const close = source.indexOf(">", i);
      if (close > i && source[close + 1] === "{") {
        const style = applyTag(source.slice(i + 1, close), stack[stack.length - 1]);
        if (style) {
          flush();
          stack.push(style);
          i = close + 2;
          continue;
        }
      }
    } else if (ch === "}" && stack.length > 1) {
      flush();
      stack.pop();
      i += 1;
      continue;
    }
    buffer += ch;
    i += 1;
  }
  flush();
  // Join neighbours with the same style, so the result stays small.
  return pieces.reduce<Piece[]>((out, piece) => {
    const last = out[out.length - 1];
    if (last && JSON.stringify({ ...last, text: "" }) === JSON.stringify({ ...piece, text: "" })) {
      last.text += piece.text;
    } else out.push({ ...piece });
    return out;
  }, []);
}

/** The text without its tags, for titles and search. */
export function plain(source: string): string {
  return markup(source)
    .map((piece) => piece.text)
    .join("");
}
