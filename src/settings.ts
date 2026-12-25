// The settings the main window edits. Mirrors `Settings` and `Status` on the Rust side
// (src-tauri/src/settings.rs and lib.rs).
import type { Preset } from "./regex/presets.ts";
import type { Favorite } from "./quick/favorites.ts";
import type { Note } from "./quick/notes.ts";
import type { Scroll } from "./scroll.ts";
import type { Starred } from "./economy/types.ts";

export interface Settings {
  hotkeys: {
    toggleOverlay: string;
    copyItem: string;
    openPresets: string;
    toggleNotes: string;
    nextNote: string;
    tradeSearch: string;
    priceCheckPinned: string;
    runeshapePrices: string;
    favoursHighlight: string;
    quit: string;
    showKeys: string;
  };
  closeToTray: boolean;
  startMinimized: boolean;
  presets: Preset[];
  favorites: Favorite[];
  notes: Note[];
  shownNote: number;
  scroll: Scroll;
  trade: {
    league: string;
    useApi: boolean;
    openBrowser: boolean;
    whisperHelper: boolean;
    logPath: string;
    /** "securable", "available", "online" or "any"; see `Trade` in settings.rs. */
    listing: string;
    /** The currency the "List at" line suggests: "auto", "exalted" or "divine". */
    listIn: string;
    /** Account name for the My listings page ("Name#1234"); empty until typed. */
    account: string;
  };
  economy: { starred: Starred[]; unit: string };
  /** Favours worth this many Divine Orbs or more are framed (src-tauri/src/settings.rs `Ritual`). */
  ritual: { highlightAbove: number; watched: string[] };
  /** Skill tree planner (src-tauri/src/settings.rs `Planner`). */
  planner: { autoUpdate: boolean };
  /** Local AI connection, an MCP server on 127.0.0.1 (src-tauri/src/settings.rs `Ai`). */
  ai: { mcp: boolean; port: number; token: string };
}

export interface Status {
  settings: Settings;
  warning: string | null;
  taken: string[];
}

export type ActionId = keyof Settings["hotkeys"];

/** What each hotkey does, in the order the Hotkeys page lists them. */
export const actions: { id: ActionId; name: string; help: string; page?: string }[] = [
  { id: "toggleOverlay", name: "Show or hide overlay", help: "Turns the panel on and off." },
  {
    id: "copyItem",
    name: "Copy hovered item",
    help: "Sends one Ctrl+C to the game, reads the item once, puts your clipboard back.",
  },
  {
    id: "openPresets",
    name: "Quick menu",
    help: "Lists your saved searches, notes, favorite links and hotkeys over the game. Click a search to copy it, then paste with Ctrl+V. The check key opens it too when it finds nothing to check.",
    page: "favorites",
  },
  {
    id: "toggleNotes",
    name: "Show or hide notes",
    help: "Shows the chosen note over the game. It cannot be clicked and does not take the focus.",
    page: "notes",
  },
  {
    id: "nextNote",
    name: "Next note",
    help: "While the notes are shown, switches to your next note.",
    page: "notes",
  },
  {
    id: "tradeSearch",
    name: "Help key (item or menu)",
    help: "Over an item: sends one Ctrl+C to the game, searches the trade site for the item once and shows the cheapest listings next to your inventory or stash. Currency shows its exchange price first. A waystone, tablet or relic also shows if it fits your saved searches. The result closes when you move the mouse away. Press again on the same item to open the price check you can click. With no item under the mouse: takes one picture of the game and prices the open Runeshape Combinations menu or Ritual Favours grid, or opens the quick menu if neither is open. Press it again to close what it opened.",
    page: "trade",
  },
  {
    id: "priceCheckPinned",
    name: "Price check you can click",
    help: "Optional: the check key does this on a second press. Opens a price check window next to your inventory or stash: turn modifiers on and off, change their min and max and the item filters, and search again. Esc, this key again or a click in the game closes it.",
    page: "trade",
  },
  {
    id: "runeshapePrices",
    name: "Runeshape reward prices",
    help: "Optional: the check key does this when no item is under the mouse. Press to scan visible Runeshape rewards or refresh after scrolling. With trade enabled, each press checks one missing gem price near the pointer. Quotes last five minutes. Close with the check key. Nothing is sent to the game, and the screen is read only when you press the key. The picture is never saved.",
  },
  {
    id: "favoursHighlight",
    name: "Ritual Favours highlight",
    help: "Optional: the check key does this when no item is under the mouse. With the Ritual Favours window open: takes one picture of the game, names the Omens and valuable uniques on the grid by their picture, frames the ones worth your highlight price (Ritual page) and lists them with today's price. Hover a favour first to also get its value per 1,000 Tribute. Nothing is sent to the game; the picture is never saved.",
    page: "ritual",
  },
  {
    id: "showKeys",
    name: "Show all hotkeys",
    help: "The overlay lists only the check key; this shows every hotkey in it, and closes the list again.",
  },
  { id: "quit", name: "Quit OpenExile", help: "Same as Quit in the tray menu." },
];

/** The keys a new install starts with. Mirrors `Hotkeys::default` in settings.rs. */
export const defaultHotkeys: Settings["hotkeys"] = {
  toggleOverlay: "F6",
  copyItem: "F7",
  openPresets: "F8",
  toggleNotes: "F9",
  nextNote: "",
  tradeSearch: "F2",
  priceCheckPinned: "",
  runeshapePrices: "",
  favoursHighlight: "",
  quit: "Ctrl+Shift+F6",
  showKeys: "Backquote",
};
