// Design preview only: fakes the Rust side so every window can be opened in a normal
// browser with `npm run dev` (see design/README.md). Never part of the shipped app.
import { emit } from "@tauri-apps/api/event";
import { mockIPC, mockWindows } from "@tauri-apps/api/mocks";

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
  trade: { league: "Standard", useApi: true },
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

const reports: Record<string, { keys: string; message: string; item: string | null }> = {
  ready: { keys: "", message: "Ready.", item: null },
  item: { keys: "", message: "Item copied. Previous clipboard restored.", item },
  trade: { keys: "", message: "Trade search opened: 248 found in Standard.", item: null },
  error: { keys: "", message: "The game copied nothing. Hover an item and try again.", item: null },
};
const report = reports[params.get("report") ?? (empty ? "ready" : "item")] ?? reports.ready;
const keyHelp = "F6 show/hide · F7 copy hovered item · F8 saved searches · F9 notes · Ctrl+Shift+F6 quit";

const notes = settings.notes;
const shown = (index: number) =>
  notes.length === 0
    ? { name: "No notes yet", text: "Write one on the Notes page of the OpenExile window.", position: "", empty: true }
    : notes[index].text.trim() === ""
      ? { name: notes[index].name, text: "This note is empty.", position: `${index + 1} / ${notes.length}`, empty: true }
      : { name: notes[index].name, text: notes[index].text, position: `${index + 1} / ${notes.length}`, empty: false };

mockWindows("main");
mockIPC(
  (cmd, args) => {
    const a = args as Record<string, unknown>;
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
      case "trade_leagues":
        return ["Standard", "Hardcore", "Rise of the Abyssal", "HC Rise of the Abyssal"];
      case "current_report":
        return { ...report, keys: keyHelp };
      case "current_note":
        return shown(Number(params.get("note") ?? 0));
      case "saved_presets":
        return { presets: settings.presets, favorites: settings.favorites };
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
