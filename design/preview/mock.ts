// Design preview only: fakes the Rust side so every window can be opened in a normal
// browser with `npm run dev` (see design/README.md). Never part of the shipped app.
import { emit } from "@tauri-apps/api/event";
import { mockIPC, mockWindows } from "@tauri-apps/api/mocks";
import { labPreview } from "./lab.ts";
import temple from "../../src/temple/sample-reading.json";

const params = new URLSearchParams(location.search);
/** `?state=empty` shows first-run states; anything else shows sample content. */
export const empty = params.get("state") === "empty";

const settings = {
  hotkeys: {
    toggleOverlay: "F6",
    copyItem: "F7",
    openPresets: "F8",
    toggleNotes: "F9",
    nextNote: empty ? "" : "Shift+F9",
    tradeSearch: "F10",
    priceCheckPinned: "",
    quit: "Ctrl+Shift+F6",
  },
  closeToTray: true,
  startMinimized: false,
  presets: empty
    ? []
    : [
        { name: "Juicy maps", item: "waystones", choices: {}, wantAll: false, search: '"rari|qua"' },
        { name: "No reflect", item: "waystones", choices: {}, wantAll: false, search: '"!refl|!cur"' },
        { name: "Breach tablets", item: "tablets", choices: {}, wantAll: true, search: '"brea" "eff"' },
        { name: "Movement speed", item: "campaign", choices: {}, wantAll: false, search: '"mov"' },
        { name: "Spirit 30+", item: "vendor", choices: {}, wantAll: false, search: '"spirit: ([3-9]\\d|\\d{3})"' },
      ],
  favorites: empty
    ? []
    : [
        { name: "Build guide", url: "https://maxroll.gg/poe2/build-guides/example" },
        { name: "", url: "https://poe.ninja/poe2/economy" },
        { name: "Trade: chaos resist rings", url: "https://www.pathofexile.com/trade2/search/poe2/Standard/abc123" },
      ],
  notes: empty
    ? []
    : [
        {
          name: "Act 2 route",
          text: "Vastiri Outskirts → Mawdun Quarry (waypoint)\nTraitor's Passage: kill Balbala, take the djinn barrel\nHalani Gates after both relics\n\nDon't skip the 2nd spirit gem.",
        },
        { name: "Essence craft", text: "1. Greater essence on white base\n2. Regal, then exalt\n3. Check prefixes before annul" },
        { name: "Boss notes", text: "" },
      ],
  shownNote: 0,
  scroll: { stashTabs: true, stashTabsKey: "Ctrl", scrollClick: false, scrollClickKey: "Shift" },
  trade: { league: "", useApi: true, openBrowser: false, whisperHelper: true, logPath: "", listing: "online", listIn: "auto", account: empty ? "" : "Exile#1234" },
  economy: {
    starred: empty
      ? []
      : [
          { kind: "currency", category: "currency", id: 1, name: "Divine Orb" },
          { kind: "unique", category: "accessory", id: 100, name: "Headhunter" },
        ],
    unit: "auto",
  },
};

const item = `Item Class: Rings
Rarity: Rare
Gale Coil
Sapphire Ring
--------
Requires: Level 44
--------
Item Level: 79
--------
+19% to Cold Resistance (implicit)
--------
+72 to maximum Life
+38% to Fire Resistance
+31% to Lightning Resistance
+14 to Dexterity
12% increased Rarity of Items found`;

const unique = `Item Class: Belts
Rarity: Unique
Headhunter
Leather Belt
--------
Requires: Level 40
--------
+25 to maximum Life
--------
+42 to Strength
+38 to Dexterity
+61 to maximum Life
When you kill a Rare monster, you gain its Modifiers for 20 seconds`;

const icon = `data:image/svg+xml;base64,${btoa('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect x="4" y="12" width="24" height="8" rx="3" fill="#d58a4b" stroke="#54473a" stroke-width="2"/></svg>')}`;

const ago = (hours: number) => new Date(Date.now() - hours * 3600e3).toISOString();

const reports: Record<string, { keys: string; message: string; item: string | null; prices?: unknown; helper?: unknown; rewards?: unknown; favours?: unknown; temple?: unknown }> = {
  temple: { keys: "", message: "Temple read. The planner is filled in.", item: null, temple },
  // One room and one card the app did not recognise.
  "temple-unsure": {
    keys: "", message: "Temple read. The planner is filled in.", item: null,
    temple: {
      ...temple,
      board: { ...temple.board, tiles: temple.board.tiles.map((tile, i) => (i ? tile : { index: tile.index, kind: "unknown" })) },
      cards: temple.cards.map((card, i) => (i === 2 ? null : card)),
    },
  },
  favours: {
    keys: "", message: "3 Favours named, 1 worth a frame.", item: null,
    favours: {
      league: "Conquerors of Wraeclast", unit: "ex", divine: 412, tribute: 4200, unnamed: 2, highlightAbove: 412,
      grid: [0, 0, 40], fetchedAt: null, note: null,
      hovered: { name: "Omen of Whittling", price: 1730, cost: 12000 },
      favours: [
        { name: "Omen of Whittling", price: 1730, column: 0, row: 1, columns: 1, rows: 1, valuable: true, watched: false, best: true, unsure: false, icon: null },
        { name: "Omen of Refreshment", price: 12, column: 3, row: 0, columns: 1, rows: 1, valuable: false, watched: false, best: false, unsure: false, icon: null },
      ],
    },
  },
  ready: { keys: "", message: "Ready.", item: null },
  runeshape: {
    keys: "",
    message: "3 rewards read. Most valuable: Fenumus' Rune of Agony.",
    item: null,
    rewards: {
      league: "Standard", unit: "ex", divine: null, fetchedAt: Math.floor(Date.now() / 1000) - 30, note: null,
      // Physical pixels at a device pixel ratio of 1: three menu lines 95 px apart.
      rows: [20, 115, 210],
      rewards: [
        { read: "1x Fenumus' Rune of Agony", quantity: 1, item: "Fenumus' Rune of Agony", itemId: 1, icon: null, each: 14.9, total: 14.9, best: true },
        { read: "1x Fenumus' Rune of Draining", quantity: 1, item: "Fenumus' Rune of Draining", itemId: 2, icon: null, each: 11.7, total: 11.7, best: false },
        { read: "2x Chaos Orb", quantity: 2, item: "Chaos Orb", itemId: 3, icon: null, each: 4.0, total: 8.01, best: false },
      ],
    },
  },
  item: { keys: "", message: "Item copied. Previous clipboard restored.", item },
  trade: { keys: "", message: "Trade search opened: 248 found in Standard.", item: null },
  error: { keys: "", message: "The game copied nothing. Hover an item and try again.", item: null },
  price: {
    keys: "",
    message: "Price check: 248 found in Conquerors of Wraeclast.",
    item,
    prices: {
      league: "Conquerors of Wraeclast",
      total: 248,
      listings: [
        { amount: 30, currency: "exalted", listed: new Date(Date.now() - 3 * 3600e3).toISOString(), online: true, stack: null },
        { amount: 12, currency: "exalted", listed: new Date(Date.now() - 20 * 60e3).toISOString(), online: false, stack: null, seller: "MerchantOfKalguur", instant: true },
        { amount: 15, currency: "exalted", listed: new Date(Date.now() - 26 * 3600e3).toISOString(), online: false, stack: null, seller: "SleepyExile" },
        { amount: 1, currency: "divine", listed: new Date(Date.now() - 4 * 86400e3).toISOString(), online: true, stack: null },
        { amount: 18, currency: "exalted", listed: new Date(Date.now() - 50 * 60e3).toISOString(), online: true, stack: null, seller: "a_very_long_account_name_here" },
      ],
      rates: { unit: "ex", base: "exalted", prices: { exalted: 1, divine: 201, chaos: 1 / 7 }, listIn: "auto" },
    },
  },
  unique: {
    keys: "",
    message: "Price check: 41 found in Conquerors of Wraeclast.",
    item: unique,
    prices: {
      league: "Conquerors of Wraeclast",
      total: 41,
      listings: [
        { amount: 38, currency: "divine", listed: ago(2), online: true, stack: null },
        { amount: 42, currency: "divine", listed: ago(9), online: true, stack: null },
        { amount: 45, currency: "divine", listed: ago(30), online: false, stack: null },
      ],
      rates: { unit: "ex", base: "exalted", prices: { exalted: 1, divine: 201, chaos: 1 / 7 }, listIn: "auto" },
      market: {
        item: "Headhunter", icon, unit: "ex", market: 9120, divine: 201, asked: 7638, changeDay: -3.4, changeWeek: 12.8, listed: 41,
        verdict: { tone: "under", text: "16% under today's market price." }, note: null, fetchedAt: null,
      },
    },
  },
  whisper: {
    keys: "",
    message: "Trade whisper: SomeBuyer wants to buy Headhunter Leather Belt.",
    item: null,
    helper: {
      whisper: { buyer: "SomeBuyer", item: "Headhunter Leather Belt", count: 1, amount: 50, currency: "divine", league: "Conquerors of Wraeclast", stash: '"Sell"; position: left 3, top 5' },
      help: {
        item: "Headhunter Leather Belt", icon, unit: "ex", market: 9120, divine: 201, asked: 10050, changeDay: -3.4, changeWeek: 12.8, listed: 41,
        verdict: { tone: "fair", text: "Close to today's market price." }, note: null, fetchedAt: null,
      },
    },
  },
  "whisper-rare": {
    keys: "",
    message: "Trade whisper: SomeBuyer wants to buy Gale Coil Sapphire Ring.",
    item: null,
    helper: {
      whisper: { buyer: "SomeBuyer", item: "Gale Coil Sapphire Ring", count: 1, amount: 5, currency: "exalted", league: "Conquerors of Wraeclast", stash: null },
      help: {
        item: "Gale Coil Sapphire Ring", icon: null, unit: "ex", market: null, divine: 201, asked: 5, changeDay: null, changeWeek: null, listed: null, verdict: null,
        note: "poe2scout has no market price for this item. Rares and magic items have none; press the price check key over it instead.", fetchedAt: null,
      },
    },
  },
};
const report = reports[params.get("report") ?? (empty ? "ready" : "item")] ?? reports.ready;
const keyHelp = params.get("keys") === "all" ? "F6 show/hide · F7 copy hovered item · F8 saved searches · F9 notes · F2 check item or menu · ` fewer keys · Ctrl+Shift+F6 quit" : "F2 check / close · ` all keys";

const notes = settings.notes;
const shown = (index: number) =>
  notes.length === 0
    ? { name: "No notes yet", text: "Write one on the Notes page of the OpenExile window.", position: "", empty: true }
    : notes[index].text.trim() === ""
      ? { name: notes[index].name, text: "This note is empty.", position: `${index + 1} / ${notes.length}`, empty: true }
      : { name: notes[index].name, text: notes[index].text, position: `${index + 1} / ${notes.length}`, empty: false };


// Economy: sample prices, shaped like the Rust side's answers. Not real market data.
const hourNow = Math.floor(Date.now() / 3_600_000) * 3600;
const exalt = "Metadata/Items/Currency/CurrencyAddModToRare";
const sampleCurrency = [
  ["Divine Orb", "Metadata/Items/Currency/CurrencyModValues", 412, [352, 360, 350, 350, 380, 380, 400, 440], 9.8, 17.0, 1840],
  ["Orb of Annulment", "Metadata/Items/Currency/CurrencyRemoveMod", 118, [130, 128, 125, 121, 120, 119, 118, 118], -0.6, -9.2, 512],
  ["Chaos Orb", "Metadata/Items/Currency/CurrencyRerollRare", 7.5, [7.1, 7.2, 7.4, 7.3, 7.5, 7.5, 7.6, 7.5], -1.3, 5.6, 4210],
  ["Regal Orb", "Metadata/Items/Currency/CurrencyUpgradeMagicToRare", 0.42, [0.45, 0.44, 0.44, 0.43, 0.43, 0.42, 0.42, 0.42], 0, -6.7, 890],
  ["Orb of Alchemy", "Metadata/Items/Currency/CurrencyUpgradeToRare", 0.31, [0.3, 0.3, 0.31, 0.31, 0.31, 0.3, 0.31, 0.31], 0, 3.3, 2300],
  ["Mirror of Kalandra", "Metadata/Items/Currency/CurrencyDuplicate", 215_000, [190_000, 195_000, 200_000, 205_000, 207_000, 210_000, 212_000, 215_000], 1.4, 13.2, 3],
] as const;
const sampleUniques = [
  ["Headhunter", "Leather Belt", 6900, [5200, 5600, 6000, 6400, 6500, 6700, 6800, 6900], 1.5, 32.7, 12],
  ["Ingenuity", "Utility Belt", 380, [420, 410, 405, 400, 395, 390, 384, 380], -1.0, -9.5, 41],
  ["Mageblood", "Heavy Belt", null, [], null, null, null],
] as const;
const economyItems = (kind: string) =>
  kind === "unique"
    ? sampleUniques.map(([name, base, price, trend, day, week, listed], i) => ({
        id: 100 + i, name, base, category: "accessory", baseId: null, icon: i < 2 ? `https://web.poecdn.com/u${i}.png` : null, price, listed, trend: [...trend], changeDay: day, changeWeek: week,
      }))
    : sampleCurrency.map(([name, baseId, price, trend, day, week, listed], i) => ({
        id: 1 + i, name, base: null, category: "currency", baseId, icon: `https://web.poecdn.com/c${i}.png`, price, listed, trend: [...trend], changeDay: day, changeWeek: week,
      }));
/** Lists of their own for the Breach and Delirium tabs; PoE2DB's prices of 2026-12-24, rounded. */
const mechanicPrices: Record<string, [string, number][]> = {
  breach: [
    ["Flesh Catalyst", 6], ["Neural Catalyst", 1.2], ["Carapace Catalyst", 2.2], ["Adaptive Catalyst", 3], ["Reaver Catalyst", 4.1],
    ["Sibilant Catalyst", 9], ["Skittering Catalyst", 7.5], ["Xoph's Catalyst", 1.4], ["Tul's Catalyst", 1.3], ["Esh's Catalyst", 1.6],
    ["Uul-Netol's Catalyst", 1.1], ["Chayula's Catalyst", 2.4],
  ],
  delirium: [
    ["Diluted Liquid Ire", 0.9], ["Diluted Liquid Guilt", 2.1], ["Diluted Liquid Greed", 4.6], ["Liquid Paranoia", 7], ["Liquid Envy", 15],
    ["Liquid Disgust", 22], ["Liquid Despair", 64], ["Concentrated Liquid Fear", 225], ["Concentrated Liquid Suffering", 631],
    ["Concentrated Liquid Isolation", 1704], ["Potent Liquid Melancholy", 16.4], ["Potent Liquid Ferocity", 9], ["Simulacrum", 290],
  ],
};
const mechanicItems = (category: string) =>
  mechanicPrices[category]?.map(([name, price], i) => ({
    id: 500 + i, name, base: null, category, baseId: null, icon: null, price, listed: 100, trend: [], changeDay: null, changeWeek: null,
  }));
// Boss keys, a few boss drops and what else a Wombgift grows, for the tabs that look prices up by name.
const bossItems = Object.entries({
  "Ancient Crisis Fragment": 450, "Faded Crisis Fragment": 380, "Weathered Crisis Fragment": 520, "Origin Spark": 700, "Origin Cradle": 640,
  "Sevira's First Signet": 1038, "Sevira's Second Signet": 1260, "Sevira's Third Signet": 1100, "Cowardly Fate": 120, "Deadly Fate": 90, "Victorious Fate": 140,
  "Breachlord Sac": 1747, "Raven's Reflection": 1574, "An Audience with the King": 455, "Call of the Shadows": 95, "Kulemak's Invitation": 1347,
  "Sacred Flame": 5200, "The Adorned": 3900, "Split Personality": 2100, "Controlled Metamorphosis": 1450, Periphery: 990, Pragmatism: 800,
  "Breach Splinter": 0.9, Breachstone: 310, "Essence of the Breach": 53, "Altered Collarbone": 216,
}).map(([name, price], i) => ({ id: 200 + i, name, base: null, category: "fragments", price, icon: null }));
const economyHistory = (id: number) => {
  const item = [...economyItems("currency"), ...economyItems("unique")].find((i) => i.id === id);
  const base = item?.price ?? 100;
  return Array.from({ length: 168 }, (_, i) => ({
    time: hourNow - (167 - i) * 3600,
    price: Math.round(base * (0.85 + 0.15 * (i / 167) + 0.03 * Math.sin(i / 6)) * 100) / 100,
    listed: 400 + Math.round(80 * Math.cos(i / 9)),
  }));
};
/** A rare body armour as the price check window gets it (src-tauri/src/price_window.rs). */
const priceCheckOpened = {
  title: "Doom Shell, Chain Mail",
  api: params.get("api") !== "off",
  message:
    params.get("api") === "off"
      ? "Choose the modifiers, then open the search on the trade site."
      : "Price check: 248 found in Conquerors of Wraeclast. 1 modifier has no trade stat and was left out.",
  search: {
    name: null,
    base: "Chain Mail",
    unique: false,
    skipped: 1,
    corrupted: false,
    stats: [
      { id: "pseudo.pseudo_total_elemental_resistance", text: "+63 total Elemental Resistance", kind: "pseudo", value: 63, min: 63, max: null, enabled: true },
      { id: "implicit.stat_1", text: "+15% to Cold Resistance", kind: "implicit", value: 15, min: null, max: null, enabled: false },
      { id: "rune.stat_2", text: "+10% to Fire Resistance", kind: "rune", value: 10, min: null, max: null, enabled: false },
      { id: "explicit.stat_3", text: "+84 to maximum Life", kind: "explicit", value: 84, min: 84, max: null, enabled: true },
      { id: "explicit.stat_4", text: "+38% to Lightning Resistance", kind: "explicit", value: 38, min: 38, max: null, enabled: false },
      { id: "explicit.stat_5", text: "62% increased Armour", kind: "explicit", value: 62, min: 62, max: null, enabled: true },
      { id: "explicit.stat_6", text: "+21 to Strength", kind: "fractured", value: 21, min: 21, max: null, enabled: true },
      { id: "", text: "Some line the trade site does not have 5", kind: "explicit", value: null, min: null, max: null, enabled: false },
    ],
    info: { itemClass: "Body Armours", category: "armour.chest", itemLevel: 82, quality: 20, runeSockets: 2, gemLevel: null, waystoneTier: null },
    filters: { anyBase: false, itemLevel: null, quality: null, runeSockets: null, gemLevel: null, waystoneTier: null, corrupted: false, listing: "online", listed: null, onePerSeller: false },
  },
  prices: params.get("api") === "off" ? null : reports.price.prices,
};

/** The player's own listings, as the My listings page gets them (src-tauri/src/my_listings.rs). */
const owned = (id: string, name: string, base: string, rarity: string, amount: number, currency: string, extra: object = {}) => ({
  id, name, base, rarity, icon: `https://web.poecdn.com/l${id}.png`, itemLevel: rarity === "Currency" ? null : 80, stack: null,
  corrupted: false, amount, currency, listed: ago(Number(id.replace(/\D/g, "")) * 5 + 1), text: "", ...extra,
});
const help = (item: string, market: number, asked: number, tone: "under" | "fair" | "over") => ({
  item, icon: null, unit: "ex", market, divine: 201, asked, changeDay: null, changeWeek: null, listed: 40,
  verdict: { tone, text: "" }, note: null, fetchedAt: null,
});
const myListings = [
  { item: owned("a1", "Headhunter", "Leather Belt", "Unique", 30, "divine"), search: { ...priceCheckOpened.search, name: "Headhunter", unique: true }, unreadable: null, market: help("Headhunter", 9120, 6030, "under") },
  { item: owned("a2", "Doom Shell", "Chain Mail", "Rare", 5, "divine"), search: priceCheckOpened.search, unreadable: null, market: null },
  { item: owned("a3", "", "Divine Orb", "Currency", 830, "exalted", { stack: 2 }), search: { ...priceCheckOpened.search, unique: null }, unreadable: null, market: help("Divine Orb", 201, 415, "fair") },
  { item: owned("a4", "Gale Coil", "Sapphire Ring", "Rare", 12, "exalted", { corrupted: true }), search: priceCheckOpened.search, unreadable: null, market: null },
  { item: owned("a5", "Ingenuity", "Utility Belt", "Unique", 3, "divine"), search: { ...priceCheckOpened.search, name: "Ingenuity", unique: true }, unreadable: null, market: help("Ingenuity", 380, 603, "over") },
  { item: owned("a6", "", "Uncut Spirit Gem", "Gem", 40, "exalted"), search: null, unreadable: "The trade site does not know Uncut Spirit Gem.", market: null },
];

const fetched = <T>(data: T) => ({ data, fetchedAt: Math.floor(Date.now() / 1000) - 240, note: null });

const lab = labPreview(empty);
mockWindows("main");
mockIPC(
  (cmd, args) => {
    const a = args as Record<string, unknown>;
    const answer = lab(cmd, a ?? {});
    if (answer !== undefined) return answer;
    switch (cmd) {
      case "plugin:app|version":
        return "0.1.0";
      case "get_status":
        return {
          settings,
          warning: params.get("warning") ? "Could not read settings.json. Defaults are in use." : null,
          taken: params.get("taken") ? ["F8"] : [],
        };
      case "save_settings":
        Object.assign(settings, a.settings as object);
        return null;
      // `?report=temple` fills the planner, as the check key does.
      case "temple_reading":
        return report.temple ?? null;
      case "economy_league":
        return fetched({
          name: "Conquerors of Wraeclast", base: "Exalted Orb", baseId: exalt, divine: 412,
          baseIcon: "https://web.poecdn.com/ex.png", divineIcon: "https://web.poecdn.com/div.png",
        });
      // What an AI asks through the MCP server; nothing is saved in the preview.
      case "economy_saved":
        throw "OpenExile has no saved prices yet.";
      case "economy_categories":
        return fetched([
          { kind: "currency", id: "currency", label: "Currency", icon: "https://web.poecdn.com/k1.png" },
          { kind: "currency", id: "fragments", label: "Fragments", icon: "https://web.poecdn.com/k2.png" },
          { kind: "currency", id: "runes", label: "Runes", icon: "https://web.poecdn.com/k3.png" },
          { kind: "currency", id: "essences", label: "Essences", icon: "https://web.poecdn.com/k4.png" },
          { kind: "currency", id: "breach", label: "Breach", icon: null },
          { kind: "currency", id: "delirium", label: "Delirium", icon: null },
          { kind: "unique", id: "accessory", label: "Accessories", icon: "https://web.poecdn.com/k5.png" },
          { kind: "unique", id: "armour", label: "Armour", icon: "https://web.poecdn.com/k6.png" },
          { kind: "unique", id: "weapon", label: "Weapons", icon: null },
        ]);
      case "economy_list":
        if (empty) throw "No prices yet: could not reach poe2scout (offline).";
        return fetched(mechanicItems(String(a.category)) ?? economyItems(String(a.kind)));
      case "ritual_watch":
        return {
          league: "Conquerors of Wraeclast", unit: "ex", divine: 412, highlightAbove: 412, fetchedAt: Math.floor(Date.now() / 1000) - 240, note: null,
          items: [
            { name: "Omen of Whittling", kind: "omen", price: 1730, icon: null, watched: false },
            { name: "An Audience with the King", kind: "audience", price: 455, icon: null, watched: false },
            { name: "Omen of Refreshment", kind: "omen", price: 12, icon: null, watched: false },
            { name: "Headhunter", kind: "unique", price: 6900, icon: null, watched: false },
          ],
        };
      case "economy_history":
        return fetched(economyHistory(Number(a.item)));
      case "economy_exchange":
        return fetched({
          hour: hourNow - 3600,
          traded: [
            { baseId: "Metadata/Items/Currency/CurrencyModValues", price: 409.6, volume: 1310 },
            { baseId: "Metadata/Items/Currency/CurrencyRerollRare", price: 7.4, volume: 22050 },
          ],
        });
      case "economy_pairs": {
        // The owner's example: 1 div is about 410 ex straight, or 55 chaos at 7.2 ex each.
        const div = "Metadata/Items/Currency/CurrencyModValues";
        const chaos = "Metadata/Items/Currency/CurrencyRerollRare";
        const annul = "Metadata/Items/Currency/CurrencyRemoveMod";
        const regal = "Metadata/Items/Currency/CurrencyUpgradeMagicToRare";
        const coin = (id: string, name: string, price: number) => ({ id, name, price, icon: `https://web.poecdn.com/${name}.png` });
        return fetched({
          hour: hourNow - 3600,
          coins: [coin(div, "Divine Orb", 410), coin(annul, "Orb of Annulment", 60), coin(chaos, "Chaos Orb", 7.3), coin(exalt, "Exalted Orb", 1), coin(regal, "Regal Orb", 0.4)],
          pairs: [
            { a: div, b: exalt, volumeA: 1310, volumeB: 537_100, low: 398, high: 421 },
            { a: div, b: chaos, volumeA: 800, volumeB: 44_000, low: 54, high: 56.5 },
            { a: chaos, b: exalt, volumeA: 22_050, volumeB: 158_760, low: 7.1, high: 7.5 },
            { a: div, b: annul, volumeA: 12, volumeB: 84, low: 6.8, high: 7.1 },
            { a: annul, b: exalt, volumeA: 90, volumeB: 5_400, low: 58, high: 61 },
            { a: regal, b: exalt, volumeA: 4000, volumeB: 1600, low: 0.38, high: 0.42 },
          ],
        });
      }
      case "economy_icons": {
        // A plain drawn coin for every item, so the layout shows with pictures.
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="11" fill="#cdbd92" stroke="#54473a" stroke-width="2"/></svg>`;
        const data = `data:image/svg+xml;base64,${btoa(svg)}`;
        return Object.fromEntries((a.urls as string[]).map((url) => [url, data]));
      }
      case "economy_search": {
        const words = String(a.query).toLowerCase().split(/\s+/).filter(Boolean);
        const all = [...economyItems("currency"), ...economyItems("unique"), ...bossItems, ...(mechanicItems("breach") ?? [])];
        return fetched(
          all
            .filter((i) => words.length && words.every((w) => `${i.name} ${i.base ?? ""}`.toLowerCase().includes(w)))
            .map((i) => ({ id: i.id, name: i.name, base: i.base, category: i.category, price: i.price, icon: i.icon })),
        );
      }
      case "economy_checks":
        return [
          { source: "poe2scout", status: 200, at: Math.floor(Date.now() / 1000) - 240, headers: [] },
          { source: "GGG currency exchange", status: 200, at: Math.floor(Date.now() / 1000) - 240, headers: [["x-rate-limit-rules", "Ip"], ["x-rate-limit-ip", "60:60:60"], ["x-rate-limit-ip-state", "1:60:0"]] },
        ];
      case "trade_leagues":
        return ["Standard", "Hardcore", "Rise of the Abyssal", "HC Rise of the Abyssal"];
      case "current_report":
        return { prices: null, helper: null, rewards: null, favours: null, ...report, keys: keyHelp };
      case "trade_helper_status":
        return { path: "D:\\Apps\\Steam\\steamapps\\common\\Path of Exile 2\\logs\\Client.txt", note: null };
      case "current_note":
        return shown(Number(params.get("note") ?? 0));
      case "saved_presets":
        return { presets: settings.presets, favorites: settings.favorites };
      case "my_listings_load":
        if (params.get("listings") === "none") {
          return { league: "Conquerors of Wraeclast", account: settings.trade.account, searchId: "q1", total: 0, more: [], items: [], rates: null };
        }
        return {
          league: "Conquerors of Wraeclast",
          account: settings.trade.account,
          searchId: "q1",
          total: 14,
          more: ["m1", "m2", "m3", "m4"],
          items: myListings,
          rates: { unit: "ex", base: "exalted", prices: { exalted: 1, divine: 201, chaos: 9 }, listIn: "auto" },
        };
      case "my_listings_more":
        return { items: myListings.slice(3, 7).map((m, i) => ({ ...m, item: { ...m.item, id: `more${i}` } })), rates: null };
      case "my_listings_open":
        return null;
      case "price_check_current":
        return priceCheckOpened;
      case "price_check_search":
        return { message: "Price check: 31 found in Conquerors of Wraeclast.", prices: reports.unique.prices };
      case "price_check_history":
        return [priceCheckOpened, { ...priceCheckOpened, title: "Gale Loop, Gold Ring" }, { ...priceCheckOpened, title: "Prospero's Coin" }];
      case "price_check_open_page":
      case "price_check_open_site":
      case "price_check_close":
      case "price_check_size":
        return null;
      case "use_preset":
      case "open_favorite":
      case "close_presets":
      case "panel_size":
      case "notes_size":
      case "preset_list_size":
        return null;
      default:
        console.warn("design preview: unmocked command", cmd, args);
        return null;
    }
  },
  { shouldMockEvents: true },
);

// Lets a screenshot script push events, as the Rust side would.
(window as unknown as { previewEmit: typeof emit }).previewEmit = emit;
