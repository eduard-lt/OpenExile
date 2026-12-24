// Which bone and which Omens an item needs. Rules from PoE2DB's item texts and player guides
// (docs/ABYSS-TEST.md lists them); the modifiers are the game's own, in src/data/abyss-mods.json.
// No Vue here, so it is tested with `npm test`.
import data from "../../data/abyss-mods.json" with { type: "json" };
import { parseItem } from "../../ui/item-text.ts";
import type { BoneArtName } from "./glyphs.ts";

export type Side = "prefix" | "suffix";
export type Lord = "amanamu" | "kurgal" | "ulaman";
export type Goal = "any" | "lord" | "breach";

export interface Mod {
  side: Side;
  text: string;
  from: Lord | "breach" | "waystone";
}
export const mods = data.mods as Mod[];

const kinds: { cls: string; defence?: string; mods: number[] }[] = data.kinds;
const special: Record<string, number[]> = data.special;

export interface Tile {
  id: string;
  name: string;
  glyph: BoneArtName;
  bone: "Jawbone" | "Rib" | "Collarbone" | "Cranium" | "Vertebrae";
  /** Item classes as the game writes them. */
  classes: string[];
  /** The lord Omens name only weapons and jewellery. */
  lordOmens?: boolean;
}

const weapons = [
  "One Hand Swords", "Two Hand Swords", "One Hand Axes", "Two Hand Axes", "One Hand Maces", "Two Hand Maces",
  "Daggers", "Claws", "Spears", "Flails", "Quarterstaves", "Bows", "Crossbows", "Talismans", "Traps", "Wands",
  "Staves", "Sceptres",
];

export const tiles: Tile[] = [
  { id: "weapon", name: "Weapon", glyph: "sword", bone: "Jawbone", classes: weapons, lordOmens: true },
  { id: "quiver", name: "Quiver", glyph: "quiver", bone: "Jawbone", classes: ["Quivers"] },
  { id: "body", name: "Body", glyph: "body", bone: "Rib", classes: ["Body Armours"] },
  { id: "helmet", name: "Helmet", glyph: "helmet", bone: "Rib", classes: ["Helmets"] },
  { id: "gloves", name: "Gloves", glyph: "gloves", bone: "Rib", classes: ["Gloves"] },
  { id: "boots", name: "Boots", glyph: "boots", bone: "Rib", classes: ["Boots"] },
  { id: "shield", name: "Shield", glyph: "shield", bone: "Rib", classes: ["Bucklers", "Targes", "Crest Shields", "Tower Shields"] },
  { id: "focus", name: "Focus", glyph: "focus", bone: "Rib", classes: ["Foci"] },
  { id: "amulet", name: "Amulet", glyph: "amulet", bone: "Collarbone", classes: ["Amulets"], lordOmens: true },
  { id: "ring", name: "Ring", glyph: "ring", bone: "Collarbone", classes: ["Rings"], lordOmens: true },
  { id: "belt", name: "Belt", glyph: "belt", bone: "Collarbone", classes: ["Belts"], lordOmens: true },
  { id: "jewel", name: "Jewel", glyph: "gem", bone: "Cranium", classes: ["Jewels"] },
  { id: "waystone", name: "Waystone", glyph: "waystone", bone: "Vertebrae", classes: ["Waystones"] },
];

export const lords: { id: Lord; name: string; omen: string }[] = [
  { id: "amanamu", name: "Amanamu", omen: "Omen of the Liege" },
  { id: "kurgal", name: "Kurgal", omen: "Omen of the Blackblooded" },
  { id: "ulaman", name: "Ulaman", omen: "Omen of the Sovereign" },
];

/** What the player told us about the item, and what they want on it. */
export interface Bench {
  tile: string;
  /** Item class, and for worn armour its defence. Empty when there is only one kind. */
  cls: string;
  defence: string;
  /** Item level 65 or higher. */
  high: boolean;
  prefix: number;
  suffix: number;
  /** The side of a desecrated modifier it already has. */
  old: Side | "";
  goal: Goal;
  /** With goal "any": the side it should land on. */
  side: Side | "";
  /** With another goal: index in `mods`. */
  mod: number | null;
}

export const tileOf = (id: string) => tiles.find((tile) => tile.id === id) ?? tiles[0];
export const slotsOf = (tile: Tile) => (tile.id === "jewel" ? 2 : 3);
/** Jewels and Waystones have one bone each, whatever their level. */
export const oneBone = (tile: Tile) => tile.bone === "Cranium" || tile.bone === "Vertebrae";
export const defencesOf = (tile: Tile) =>
  kinds.filter(({ cls, defence }) => defence && tile.classes.includes(cls)).map(({ defence }) => defence!)
    .sort((a, b) => a.length - b.length || a.localeCompare(b));

export function benchFor(id: string, from?: Partial<Bench>): Bench {
  const tile = tileOf(id);
  const slots = slotsOf(tile);
  return {
    high: true,
    old: "",
    ...from,
    prefix: Math.min(from?.prefix ?? 2, slots),
    suffix: Math.min(from?.suffix ?? 2, slots),
    tile: tile.id,
    cls: tile.classes.includes(from?.cls ?? "") ? from!.cls! : tile.id === "weapon" ? "Bows" : tile.classes[0],
    defence: defencesOf(tile).find((d) => d === from?.defence) ?? defencesOf(tile)[0] ?? "",
    goal: "any",
    // A Waystone's desecrated prefixes add Abysses; its suffixes are dangers.
    side: tile.id === "waystone" ? "prefix" : "",
    mod: null,
  };
}

/** The modifiers only a bone can add to this item, for one goal. */
export function choices(bench: Bench, goal: Goal = bench.goal): number[] {
  const tile = tileOf(bench.tile);
  if (tile.id === "waystone") return special.Waystones;
  if (goal === "breach") return tile.bone === "Collarbone" ? special[bench.cls] : [];
  if (goal !== "lord" || !bench.high) return [];
  return kinds.find(({ cls, defence }) => cls === bench.cls && (defence ?? "") === bench.defence)?.mods ?? [];
}

export const goalNames: Record<Goal, string> = { any: "Any modifier", lord: "From a lord", breach: "Otherworldly" };
export const goalsOf = (bench: Bench): Goal[] =>
  bench.tile === "waystone" ? ["any"] : ["any", ...(["lord", "breach"] as const).filter((goal) => choices(bench, goal).length)];

/** One line on what the choice of goal means for this item. */
export function hint(bench: Bench): string {
  if (bench.tile === "waystone") return "Prefixes bring more Abyss, suffixes bring danger.";
  if (bench.tile === "jewel") return "";
  if (!bench.high) return "The lords' modifiers need item level 65.";
  if (!choices(bench, "lord").length) return "The lords have no modifiers for this item.";
  return "The lords are Amanamu, Kurgal and Ulaman. Only bones bring their modifiers.";
}

export type OmenId = "light" | "sinistral" | "dextral" | "lord" | "echoes";
export interface OmenUse {
  id: OmenId;
  name: string;
  why: string;
}

export interface Answer {
  /** Only when the item already has a desecrated modifier. */
  light?: OmenUse;
  /** Active in the inventory before the bone is used. */
  omens: OmenUse[];
  bone: { name: string; why: string };
  /** A better bone, for an item worth it. */
  ancient?: string;
  /** Before the reveal. `sure`: it helps what the player wants; otherwise only if they like. */
  echoes?: OmenUse & { sure: boolean };
  /** Where the new modifier can land. */
  lands: Side[];
  /** Sides that are full, where one random modifier goes. */
  loses: Side[];
  /** What the three choices will hold. */
  draw: string;
  /** The chosen modifier is certain to be offered. */
  certain: boolean;
}

const other = (side: Side): Side => (side === "prefix" ? "suffix" : "prefix");
const sideOmen: Record<Side, OmenUse> = {
  prefix: { id: "sinistral", name: "Omen of Sinistral Necromancy", why: "Makes it a prefix" },
  suffix: { id: "dextral", name: "Omen of Dextral Necromancy", why: "Makes it a suffix" },
};

export function answer(bench: Bench): Answer {
  const tile = tileOf(bench.tile);
  const slots = slotsOf(tile);
  const picked = bench.mod === null ? undefined : mods[bench.mod];
  const want = picked?.side ?? bench.side;

  // Omen of Light frees the old modifier's slot first.
  const full = (side: Side) => bench[side] - (bench.old === side ? 1 : 0) >= slots;
  const open = (["prefix", "suffix"] as const).filter((side) => !full(side));
  // Without an Omen it takes a free slot; on a full item it replaces a random modifier.
  const natural: Side[] = open.length ? open : ["prefix", "suffix"];
  const needsSide = want && natural.includes(other(want));
  const lands = want ? [want] : natural;

  const omens: OmenUse[] = needsSide ? [sideOmen[want]] : [];
  const lord = lords.find(({ id }) => id === picked?.from);
  const forced = !!lord && !!tile.lordOmens;
  if (lord && forced) omens.push({ id: "lord", name: lord.omen, why: `Brings ${lord.name}'s modifiers` });

  const rivals = picked ? choices(bench).filter((n) => mods[n].side === picked.side && (!forced || mods[n].from === picked.from)).length : 0;
  const certain = forced && rivals === 1;
  let draw = "Three to choose from: ordinary modifiers, sometimes one of a lord's.";
  if (oneBone(tile) || !bench.high) draw = "Three to choose from, you keep one.";
  if (picked && lord) {
    const what = `${lord.name} ${picked.side}`;
    const a = lord.id === "kurgal" ? "a" : "an";
    if (certain) draw = `It is the only ${what} for this item, so it should be one of the three.`;
    else if (forced) draw = `One of the three is ${a} ${what}. ${rivals} exist, one is yours.`;
    else draw = `No Omen can call it: ${rivals} lord ${picked.side}es share the draw with ordinary ones.`;
  } else if (picked) draw = `Only a chance: ${rivals} otherworldly ${picked.side}es share the draw with ordinary ones.`;

  const breach = bench.goal === "breach";
  const grade = breach ? "Altered" : oneBone(tile) || bench.high ? "Preserved" : "Gnawed";
  const why = breach ? "Can bring otherworldly modifiers"
    : oneBone(tile) ? `The only bone for ${tile.id === "jewel" ? "Jewels" : "Waystones"}`
      : !bench.high ? "The cheap one, up to item level 64"
        : forced ? "Enough: the Omen does the work" : "Works on any item level";
  return {
    ...(bench.old ? { light: { id: "light", name: "Omen of Light", why: "With an Orb of Annulment it takes off the old one" } } : {}),
    omens,
    bone: { name: `${grade} ${tile.bone}`, why },
    ...(bench.high && !oneBone(tile) && !breach && !forced ? { ancient: `Ancient ${tile.bone}` } : {}),
    ...(certain ? {} : { echoes: { id: "echoes", name: "Omen of Abyssal Echoes", why: "Shows a second set of three", sure: !!picked } }),
    lands,
    loses: lands.filter(full),
    draw,
    certain,
  };
}

export interface ReadItem {
  bench: Bench;
  /** Why no bone works on it yet. */
  stop?: string;
  /** What the copied text did not say. */
  note?: string;
}

/** Fills the bench from an item the player copied in the game and pasted. */
export function readItem(raw: string): ReadItem | string {
  const parsed = parseItem(raw);
  const cls = parsed.itemClass ?? "";
  const tile = tiles.find(({ classes }) => classes.includes(cls));
  if (!cls) return "That is not a copied item. In the game, point at it and press Ctrl+Alt+C.";
  if (!tile) return `No bone works on ${cls}.`;

  const lines = parsed.sections.flat();
  const value = (key: string) => lines.find((line) => line.key === key)?.value;
  const level = parseInt(value("Item Level") ?? "", 10);
  const defence = [["Armour", "Armour"], ["Evasion Rating", "Evasion"], ["Energy Shield", "Energy Shield"]]
    .filter(([key]) => value(key)).map(([, name]) => name).join(" and ");

  const count = { prefix: 0, suffix: 0 };
  let old: Side | "" = "";
  let side: Side | "" = "";
  let headers = false;
  for (const { text, tag } of lines) {
    const header = /^\{(.*?)\b(Prefix|Suffix) Modifier\b/.exec(text);
    if (header) {
      headers = true;
      side = header[2].toLowerCase() as Side;
      count[side]++;
      if (/desecrated/i.test(header[1])) old = side;
    } else if (text.startsWith("{")) side = "";
    else if (tag === "desecrated" && side) old = side;
  }

  const bench = benchFor(tile.id, {
    cls,
    defence,
    high: !(level < 65),
    ...(headers ? { ...count, old } : {}),
  });
  const stop = lines.some(({ text }) => /^corrupted$/i.test(text)) ? "Corrupted items can't take a bone."
    : lines.some(({ text }) => /^sanctified$/i.test(text)) ? "Sanctified items can't take a bone."
      : parsed.rarity === "normal" ? "Bones need a rare item. An Orb of Alchemy makes it rare."
        : parsed.rarity === "magic" ? "Bones need a rare item. A Regal Orb makes it rare."
          : parsed.rarity !== "rare" ? "Bones need a rare item." : undefined;
  return {
    bench,
    ...(stop ? { stop } : {}),
    ...(headers || stop ? {} : { note: "Set the slots yourself, or copy with Ctrl+Alt+C to fill them in." }),
  };
}
