// The check key on a waystone, tablet or relic: does it fit the player's saved searches?
// Judged from the text the game copied, modifier by modifier, against the choices saved
// with each search. No Vue here, so it is tested with `npm test`.

import relicData from "../data/relic-mods.json" with { type: "json" };
import tabletData from "../data/tablet-mods.json" with { type: "json" };
import waystoneData from "../data/waystone-mods.json" with { type: "json" };
import { parseItem, type ParsedItem } from "../ui/item-text.ts";
import type { Preset } from "./presets.ts";

interface Family {
  id: string;
  effects: string[];
  bonuses: string[];
}

interface Kind {
  /** The builder's id, as saved in a preset. */
  id: "waystones" | "tablets" | "relics";
  classes: string[];
  families: Family[];
}

const KINDS: Kind[] = [
  { id: "waystones", classes: ["waystones"], families: waystoneData.families },
  { id: "tablets", classes: ["tablet", "tablets", "precursor tablets"], families: tabletData.families },
  { id: "relics", classes: ["relics"], families: relicData.families },
];

/**
 * - `fits`: nothing avoided, and the wanted modifiers are there.
 * - `avoid`: has a modifier the player avoids.
 * - `missing`: nothing avoided, but wanted modifiers are not there.
 * - `unsure`: something could not be read, so the player should look.
 */
export type Outcome = "fits" | "avoid" | "missing" | "unsure";

export interface Verdict {
  name: string;
  outcome: Outcome;
  /** One line saying why, in plain words. */
  reason: string;
}

export interface ItemCheck {
  kind: Kind["id"];
  /** Best first: what fits, then unsure, missing, avoid. */
  verdicts: Verdict[];
}

const ORDER: Outcome[] = ["fits", "unsure", "missing", "avoid"];

/**
 * A modifier line without its numbers, so a rolled line and the game data's line are the
 * same text. Roll ranges such as "24(20-30)%" go, and "an additional" counts as "1
 * additional", since the game writes a roll of one that way.
 */
export function shape(line: string): string {
  return line
    .toLowerCase()
    .replace(/(\d)\([\d.\-–—]+\)/g, "$1")
    .replace(/[+-]?(?:\d+(?:[.,]\d+)*|#)/g, "#")
    .replace(/\ban additional\b/g, "# additional")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * The shape without plurals. The game writes "1 additional Shrine" and "2 additional
 * Shrines", while the data has only one of them for some modifiers.
 */
function singular(text: string): string {
  return shape(text)
    .replace(/(ss|x)es\b/g, "$1")
    .replace(/([^s\s])s\b/g, "$1");
}

/** Finds the modifier a line belongs to: by its exact text, else apart from plurals. */
function matcher(families: Family[]): (text: string) => string | undefined {
  const exact = new Map<string, string>();
  /** Undefined when two modifiers differ only in a plural: then only exact text counts. */
  const loose = new Map<string, string | undefined>();
  for (const { id, effects } of families) {
    for (const effect of effects) {
      exact.set(shape(effect), id);
      const key = singular(effect);
      loose.set(key, loose.has(key) && loose.get(key) !== id ? undefined : id);
    }
  }
  return (text) => exact.get(shape(text)) ?? loose.get(singular(text));
}

/** Lines that are no modifier the player rolls: properties, and what the base comes with. */
const BUILT_IN = new Set(["implicit", "enchant", "augmented"]);

/**
 * The lines that may be modifiers, with those that certainly are one marked. A modifier
 * without a number looks like a description, so it is told apart by its place: beside
 * other modifiers, or in a block of its own between the item level and the last block,
 * which is the description.
 */
function candidates(item: ParsedItem, known: (text: string) => boolean): { text: string; sure: boolean }[] {
  const sections = item.sections.map((section) =>
    section.filter(
      (line) => !line.state && !line.key && !BUILT_IN.has(line.tag ?? "") && !line.text.startsWith("{"),
    ),
  );
  const level = item.sections.findIndex((section) => section.some((line) => line.key === "Item Level"));
  const last = sections.reduce((at, section, index) => (section.length > 0 ? index : at), -1);
  return sections.flatMap((section, index) => {
    const alone = item.rarity !== "unique" && level !== -1 && index > level && index < last;
    const sure = alone || section.some((line) => line.tag || /\d/.test(line.text) || known(line.text));
    return section.map(({ text }) => ({ text, sure }));
  });
}

const list = (texts: string[]) => texts.join("; ");

function judge(
  preset: Preset,
  kind: Kind,
  found: Map<string, string>,
  unknown: string[],
  unidentified: boolean,
): Verdict {
  const { name } = preset;
  const ids = (choice: "want" | "avoid") =>
    Object.keys(preset.choices).filter((id) => preset.choices[id] === choice);
  const avoided = ids("avoid").filter((id) => found.has(id));
  if (avoided.length) {
    return { name, outcome: "avoid", reason: `Has ${list(avoided.map((id) => found.get(id)!))}` };
  }
  if (unidentified) return { name, outcome: "unsure", reason: "Unidentified, so its modifiers are hidden" };

  const known = new Set(kind.families.map((family) => family.id));
  if (Object.keys(preset.choices).some((id) => !known.has(id))) {
    return { name, outcome: "unsure", reason: "This search uses a modifier the game no longer has" };
  }
  if (unknown.length) return { name, outcome: "unsure", reason: `Could not match: ${list(unknown)}` };

  const wanted = ids("want");
  const present = wanted.filter((id) => found.has(id));
  if (wanted.length && (preset.wantAll ? present.length < wanted.length : present.length === 0)) {
    const reason = preset.wantAll && present.length
      ? `Has ${present.length} of ${wanted.length} wanted modifiers`
      : "None of the wanted modifiers";
    return { name, outcome: "missing", reason };
  }
  return {
    name,
    outcome: "fits",
    reason: present.length ? `Has ${list(present.map((id) => found.get(id)!))}` : "Nothing you avoid",
  };
}

/** Null when the item is not a waystone, tablet or relic. */
export function checkItem(raw: string, presets: Preset[]): ItemCheck | null {
  const item = parseItem(raw);
  const itemClass = item.itemClass?.toLowerCase() ?? "";
  const kind = KINDS.find((each) => each.classes.includes(itemClass));
  if (!kind) return null;

  const modifier = matcher(kind.families);
  const bonuses = new Set(kind.families.flatMap((family) => family.bonuses.map(shape)));
  /** Modifier id to the line as the item shows it. */
  const found = new Map<string, string>();
  const unknown: string[] = [];
  const unidentified = item.sections.flat().some((line) => line.state && line.text.toLowerCase() === "unidentified");
  const isBonus = (text: string) => bonuses.has(shape(text));
  for (const { text, sure } of candidates(item, (line) => modifier(line) !== undefined || isBonus(line))) {
    const id = modifier(text);
    if (id) found.set(id, text);
    // A modifier we do not know could be one the player avoids, so never call that a fit.
    else if (sure && !isBonus(text)) unknown.push(text);
  }
  const verdicts = presets
    .filter((preset) => preset.item === kind.id && Object.keys(preset.choices).length > 0)
    .map((preset) => judge(preset, kind, found, unknown, unidentified))
    .sort((a, b) => ORDER.indexOf(a.outcome) - ORDER.indexOf(b.outcome));
  return { kind: kind.id, verdicts };
}
