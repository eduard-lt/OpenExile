// Start the simulator from a real item: the player copies it in the game with Ctrl+Alt+C
// (the advanced copy names each modifier and its tier) and pastes the text on the page.
// Nothing is read from the game by the app; this only reads text the player pasted.

import { parseItem } from "../ui/item-text.ts";
import type { CraftData, CraftItem, ItemMod } from "./engine.ts";
import { makeContext } from "./engine.ts";
import type { Kind, Rarity } from "./rules.ts";

export interface Pasted {
  item: CraftItem;
  /** Modifier headers we could not match to the base's pool. */
  unknown: string[];
}

// { Fractured Prefix Modifier "Stout" (Tier: 9) — Life }
const HEADER = /^\{\s*(?:([A-Za-z ]+?)\s+)?(Prefix|Suffix) Modifier\s+"([^"]+)"(?:\s*\(Tier:\s*(\d+)\))?/;

export function pasteItem(data: CraftData, raw: string): Pasted | string {
  const parsed = parseItem(raw);
  const cls = data.classes.find((c) => c.name.toLowerCase() === parsed.itemClass?.toLowerCase());
  if (!cls) {
    return parsed.itemClass
      ? `The simulator does not cover ${parsed.itemClass} yet.`
      : "That does not look like a copied item. In the game, point at the item and press Ctrl+Alt+C.";
  }
  if (parsed.rarity !== "normal" && parsed.rarity !== "magic" && parsed.rarity !== "rare") {
    return "Only normal, magic and rare items can be crafted.";
  }
  const base = [...cls.bases]
    .sort((a, b) => b.name.length - a.name.length)
    .find((b) => parsed.names.some((name) => name === b.name || name.includes(b.name)));
  if (!base) return `Could not find the base type in "${parsed.names.join(" / ")}".`;

  const lines = parsed.sections.flat();
  const ilvlLine = lines.find((l) => l.key === "Item Level");
  const ilvl = Number(ilvlLine?.value ?? NaN);

  const ctx = makeContext(data, cls.name, base.name);
  const all = [...ctx.pool, ...ctx.desecrated];
  const mods: ItemMod[] = [];
  const unknown: string[] = [];
  const flat = parsed.sections.flatMap((s) => s);
  for (let n = 0; n < flat.length; n++) {
    const match = flat[n].text.match(HEADER);
    if (!match) continue;
    const words = (match[1] ?? "").toLowerCase();
    const kind = match[2].toLowerCase() as Kind;
    const name = match[3];
    const tier = match[4] ? Number(match[4]) : undefined;
    // Stat lines under the header may carry "(fractured)" or "(desecrated)".
    const tags = new Set<string>();
    for (let k = n + 1; k < flat.length && !flat[k].text.startsWith("{"); k++) if (flat[k].tag) tags.add(flat[k].tag!);
    const fractured = words.includes("fractured") || tags.has("fractured");
    const desecrated = words.includes("desecrated") || tags.has("desecrated");
    const same = all.filter((m) => data.mods[m].name === name && data.mods[m].kind === kind);
    const mod = same.find((m) => tier !== undefined && ctx.tiers.get(m)?.tier === tier) ?? same[0];
    if (mod === undefined) {
      unknown.push(`${match[2]} "${name}"${tier ? ` (Tier ${tier})` : ""}`);
      continue;
    }
    mods.push({
      mod,
      ...(fractured ? { fractured: true } : {}),
      ...(desecrated || ctx.desecrated.includes(mod) ? { desecrated: true } : {}),
    });
  }
  if (!mods.length && parsed.rarity !== "normal" && !lines.some((l) => HEADER.test(l.text))) {
    return "No modifier names found. Copy with Ctrl+Alt+C (advanced copy), not Ctrl+C.";
  }
  return {
    item: {
      className: cls.name,
      base: base.name,
      ilvl: Number.isFinite(ilvl) && ilvl > 0 ? ilvl : base.level,
      rarity: parsed.rarity as Rarity,
      mods,
    },
    unknown,
  };
}
