// Reads the text the game copies for an item (Ctrl+C) into parts the overlay can lay out:
// the name lines, then each block between the "--------" lines. Only for showing the item;
// nothing here changes what OpenExile sends anywhere.

export type Rarity = "normal" | "magic" | "rare" | "unique" | "gem" | "currency" | "other";

export interface ItemLine {
  text: string;
  /** "Item Level: 79" style lines, split at the first colon. */
  key?: string;
  value?: string;
  /** Marked in brackets at the end by the game, such as "implicit" or "rune". */
  tag?: string;
  /** Corrupted, Mirrored, Unidentified and similar one-word states. */
  state?: boolean;
}

export interface ParsedItem {
  itemClass?: string;
  rarity: Rarity;
  rarityText?: string;
  /** Name lines: one for normal and magic items, two (name, base) for rare and unique. */
  names: string[];
  sections: ItemLine[][];
}

const SEPARATOR = /^-{4,}$/;
const TAG = /^(.*\S)\s+\((implicit|rune|enchant|crafted|desecrated|fractured|augmented)\)$/i;
const STATES = new Set(["corrupted", "mirrored", "unidentified", "split", "unmodifiable"]);

function rarityOf(text: string | undefined): Rarity {
  switch ((text ?? "").toLowerCase()) {
    case "normal":
      return "normal";
    case "magic":
      return "magic";
    case "rare":
      return "rare";
    case "unique":
      return "unique";
    case "gem":
      return "gem";
    case "currency":
      return "currency";
    default:
      return "other";
  }
}

function line(text: string): ItemLine {
  if (STATES.has(text.toLowerCase())) return { text, state: true };
  const tagged = text.match(TAG);
  if (tagged) return { text: tagged[1], tag: tagged[2].toLowerCase() };
  const pair = text.match(/^([A-Za-z][A-Za-z ]{1,30}):\s+(.+)$/);
  if (pair) return { text, key: pair[1], value: pair[2] };
  return { text };
}

export function parseItem(raw: string): ParsedItem {
  const blocks: string[][] = [[]];
  for (const text of raw.replace(/\r/g, "").split("\n").map((l) => l.trim())) {
    if (SEPARATOR.test(text)) blocks.push([]);
    else if (text) blocks[blocks.length - 1].push(text);
  }
  const head = blocks.shift() ?? [];
  let itemClass: string | undefined;
  let rarityText: string | undefined;
  const names: string[] = [];
  for (const text of head) {
    const pair = text.match(/^(Item Class|Rarity):\s*(.+)$/);
    if (pair?.[1] === "Item Class") itemClass = pair[2];
    else if (pair?.[1] === "Rarity") rarityText = pair[2];
    else names.push(text);
  }
  return {
    itemClass,
    rarity: rarityOf(rarityText),
    rarityText,
    names,
    sections: blocks.filter((block) => block.length > 0).map((block) => block.map(line)),
  };
}
