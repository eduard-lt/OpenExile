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
    quit: string;
  };
  closeToTray: boolean;
  startMinimized: boolean;
  presets: Preset[];
  favorites: Favorite[];
  notes: Note[];
  shownNote: number;
  scroll: Scroll;
  trade: { league: string; useApi: boolean; openBrowser: boolean; whisperHelper: boolean; logPath: string };
  economy: { starred: Starred[]; unit: string };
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
    name: "Saved searches and favorites",
    help: "Lists your presets and favorite links over the game. Click a search to copy it, then paste with Ctrl+V. Click a favorite to open it in your browser.",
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
    name: "Price check hovered item",
    help: "Sends one Ctrl+C to the game, searches the trade site for the item once and shows the cheapest listings in the overlay.",
    page: "trade",
  },
  { id: "quit", name: "Quit OpenExile", help: "Same as Quit in the tray menu." },
];
