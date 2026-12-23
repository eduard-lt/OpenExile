// The check key on a waystone, tablet or relic: does it fit the player's saved searches?
// Judged from the text the game copied, modifier by modifier, against the choices saved
// with each search. No Vue here, so it is tested with `npm test`.

import relicData from "../data/relic-mods.json" with { type: "json" };
import tabletData from "../data/tablet-mods.json" with { type: "json" };
import waystoneData from "../data/waystone-mods.json" with { type: "json" };
import { parseItem } from "../ui/item-text.ts";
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

  const byShape = new Map(kind.families.flatMap((family) => family.effects.map((text) => [shape(text), family.id])));
  const bonuses = new Set(kind.families.flatMap((family) => family.bonuses.map(shape)));
  /** Modifier id to the line as the item shows it. */
  const found = new Map<string, string>();
  const unknown: string[] = [];
  let unidentified = false;
  for (const line of item.sections.flat()) {
    if (line.state) {
      unidentified ||= line.text.toLowerCase() === "unidentified";
      continue;
    }
    const id = byShape.get(shape(line.text));
    if (id) found.set(id, line.text);
    // Lines with a number that are no property and no built-in line are modifiers we do
    // not know. One of them could be one the player avoids, so never call that a fit.
    else if (!line.key && !line.tag && /\d/.test(line.text) && !bonuses.has(shape(line.text))) {
      unknown.push(line.text);
    }
  }
  const verdicts = presets
    .filter((preset) => preset.item === kind.id && Object.keys(preset.choices).length > 0)
    .map((preset) => judge(preset, kind, found, unknown, unidentified))
    .sort((a, b) => ORDER.indexOf(a.outcome) - ORDER.indexOf(b.outcome));
  return { kind: kind.id, verdicts };
}
