<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import { getVersion } from "@tauri-apps/api/app";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { capture, label } from "./hotkeys";
import { searchItems } from "./regex/items.ts";
import type { Preset } from "./regex/presets.ts";
import type { Favorite } from "./quick/favorites.ts";
import type { Note } from "./quick/notes.ts";
import { type HeldKey, heldKeys, type Scroll, withFeature } from "./scroll.ts";
import FavoritesPage from "./FavoritesPage.vue";
import GearBuilder from "./GearBuilder.vue";
import NotesPage from "./NotesPage.vue";
import SearchBuilder from "./SearchBuilder.vue";

// These mirror `Settings` and `Status` on the Rust side.
interface Settings {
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
  trade: { league: string; useApi: boolean };
}
interface Status {
  settings: Settings;
  warning: string | null;
  taken: string[];
}
type ActionId = keyof Settings["hotkeys"];

const actions: { id: ActionId; name: string; help: string }[] = [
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
  },
  {
    id: "toggleNotes",
    name: "Show or hide notes",
    help: "Shows the chosen note over the game. It cannot be clicked and does not take the focus.",
  },
  {
    id: "nextNote",
    name: "Next note",
    help: "While the notes are shown, switches to your next note.",
  },
  {
    id: "tradeSearch",
    name: "Trade search for hovered item",
    help: "Sends one Ctrl+C to the game, makes a search from the item and opens it on the trade site in your browser.",
  },
  { id: "quit", name: "Quit OpenExile", help: "Same as Quit in the tray menu." },
];

const pages = [
  ...searchItems.map((item) => ({ id: item.id, name: item.title })),
  { id: "campaign", name: "Campaign" },
  { id: "vendor", name: "Vendor" },
  { id: "favorites", name: "Favorites" },
  { id: "notes", name: "Notes" },
  { id: "settings", name: "Settings" },
];
const page = ref(pages[0].id);
const searchItem = computed(() => searchItems.find((item) => item.id === page.value));

const status = ref<Status>();
const version = ref("");
const recording = ref<ActionId>();
const error = ref("");
const settings = computed(() => status.value?.settings);

async function load() {
  status.value = await invoke<Status>("get_status");
}

async function save(next: Settings) {
  error.value = "";
  try {
    await invoke("save_settings", { settings: next });
  } catch (reason) {
    error.value = String(reason);
  }
  // Always show what is really stored, also when saving was refused.
  await load();
}

function setHotkey(id: ActionId, keys: string) {
  const current = settings.value!;
  void save({ ...current, hotkeys: { ...current.hotkeys, [id]: keys } });
}

function setPresets(presets: Preset[]) {
  void save({ ...settings.value!, presets });
}

function setFavorites(favorites: Favorite[]) {
  void save({ ...settings.value!, favorites });
}

function setNotes(notes: Note[], shownNote: number) {
  void save({ ...settings.value!, notes, shownNote });
}

function setOption(name: "closeToTray" | "startMinimized", event: Event) {
  const checked = (event.target as HTMLInputElement).checked;
  void save({ ...settings.value!, [name]: checked });
}

function setScrollFeature(feature: "stashTabs" | "scrollClick", event: Event) {
  const on = (event.target as HTMLInputElement).checked;
  void save({ ...settings.value!, scroll: withFeature(settings.value!.scroll, feature, on) });
}

function setScrollKey(name: "stashTabsKey" | "scrollClickKey", event: Event) {
  const key = (event.target as HTMLSelectElement).value as HeldKey;
  void save({ ...settings.value!, scroll: { ...settings.value!.scroll, [name]: key } });
}

const leagues = ref<string[]>([]);
const leaguesStatus = ref("");

async function loadLeagues() {
  leaguesStatus.value = "Asking the trade site…";
  try {
    leagues.value = await invoke<string[]>("trade_leagues");
    leaguesStatus.value = "Pick one from the list.";
  } catch (reason) {
    leaguesStatus.value = String(reason);
  }
}

function setLeague(event: Event) {
  // Empty means the current league.
  const league = (event.target as HTMLInputElement).value.trim();
  if (league === settings.value!.trade.league) return;
  void save({ ...settings.value!, trade: { ...settings.value!.trade, league } });
}

function setUseApi(event: Event) {
  const useApi = (event.target as HTMLInputElement).checked;
  void save({ ...settings.value!, trade: { ...settings.value!.trade, useApi } });
}

function onKey(event: KeyboardEvent) {
  const id = recording.value;
  if (!id) return;
  event.preventDefault();
  const result = capture(event);
  if (result.kind === "wait") return;
  recording.value = undefined;
  if (result.kind === "set") setHotkey(id, result.keys);
}

onMounted(async () => {
  window.addEventListener("keydown", onKey, true);
  await listen("status://changed", () => void load());
  version.value = await getVersion();
  await load();
});
onUnmounted(() => window.removeEventListener("keydown", onKey, true));
</script>

<template>
  <div class="page">
    <header>
      <h1>OpenExile</h1>
      <span class="muted">{{ version }}</span>
      <nav>
        <button
          v-for="item in pages"
          :key="item.id"
          type="button"
          class="tab"
          :aria-current="page === item.id ? 'page' : undefined"
          @click="page = item.id"
        >
          {{ item.name }}
        </button>
      </nav>
    </header>

    <p v-if="status?.warning" class="notice">{{ status.warning }}</p>
    <p v-if="status?.taken.length" class="notice">
      Another program is using {{ status.taken.map(label).join(", ") }}. Choose a different key or
      close that program.
    </p>
    <p v-if="error" class="notice" role="alert">{{ error }}</p>

    <main v-if="searchItem || page === 'campaign' || page === 'vendor'">
      <!-- Keeps each page's choices while switching pages. -->
      <KeepAlive>
        <SearchBuilder
          v-if="searchItem"
          :key="searchItem.id"
          :item="searchItem"
          :presets="settings?.presets"
          @update:presets="setPresets"
        />
        <GearBuilder
          v-else
          :key="page"
          :mode="page === 'vendor' ? 'vendor' : 'campaign'"
          :presets="settings?.presets"
          @update:presets="setPresets"
        />
      </KeepAlive>
    </main>

    <main v-else-if="settings && page === 'favorites'">
      <FavoritesPage
        :favorites="settings.favorites"
        :list-key="label(settings.hotkeys.openPresets)"
        @update:favorites="setFavorites"
      />
    </main>

    <main v-else-if="settings && page === 'notes'">
      <NotesPage
        :notes="settings.notes"
        :shown-note="settings.shownNote"
        :notes-key="label(settings.hotkeys.toggleNotes)"
        :next-key="label(settings.hotkeys.nextNote)"
        @update="setNotes"
      />
    </main>

    <main v-else-if="settings">
      <section>
        <h2>Hotkeys</h2>
        <p class="muted">
          They work only while Path of Exile 2 is the active window. Click a hotkey, then press the
          new keys. Esc cancels, Backspace removes it.
        </p>
        <ul>
          <li v-for="action in actions" :key="action.id">
            <div>
              <div :id="`${action.id}-name`">{{ action.name }}</div>
              <div class="muted">{{ action.help }}</div>
            </div>
            <button
              type="button"
              :class="{ recording: recording === action.id }"
              :aria-describedby="`${action.id}-name`"
              @click="recording = action.id"
              @blur="recording = undefined"
            >
              <template v-if="recording === action.id">Press keys…</template>
              <template v-else>{{ label(settings.hotkeys[action.id]) || "Not set" }}</template>
            </button>
          </li>
        </ul>
      </section>

      <section>
        <h2>Trade search</h2>
        <p class="muted">
          Press the trade search hotkey over an item in game. OpenExile reads the item once and
          opens a search for it on the official trade site: same base, at least your rolled
          values. Uniques are searched by name. Change the search on the trade page as you like.
        </p>
        <p class="muted">
          Leave the league empty to search the current league (asked from the trade site once
          each time OpenExile starts). Without sending to the trade site, an empty league means
          Standard.
        </p>
        <div class="scroll-row">
          <label for="trade-league">League</label>
          <span class="league">
            <input
              id="trade-league"
              list="trade-leagues"
              placeholder="Current league"
              :value="settings.trade.league"
              @change="setLeague"
            />
            <datalist id="trade-leagues">
              <option v-for="league in leagues" :key="league" :value="league" />
            </datalist>
            <button type="button" class="small" @click="loadLeagues">Load leagues</button>
          </span>
        </div>
        <p v-if="leaguesStatus" class="muted">{{ leaguesStatus }}</p>
        <label>
          <input type="checkbox" :checked="settings.trade.useApi" @change="setUseApi" />
          Send the search to the trade site
        </label>
        <p class="muted">
          On: OpenExile sends the search to the trade site once per key press and opens the
          results. GGG has not approved tools doing this, though many do. Off: the search goes
          inside the link and the trade site runs it when the page opens; OpenExile sends
          nothing.
        </p>
      </section>

      <section>
        <h2>Scroll features</h2>
        <p class="muted">
          Off until you turn them on. They work only while Path of Exile 2 is the active window
          and the mouse is over it. Each wheel notch does one thing; notches that come faster
          than a hand can turn a wheel are skipped.
        </p>
        <div class="scroll-row">
          <label>
            <input
              type="checkbox"
              :checked="settings.scroll.stashTabs"
              @change="setScrollFeature('stashTabs', $event)"
            />
            Stash tab scroll
          </label>
          <select
            aria-label="Key to hold for stash tab scroll"
            :value="settings.scroll.stashTabsKey"
            @change="setScrollKey('stashTabsKey', $event)"
          >
            <option v-for="key in heldKeys" :key="key" :value="key">Hold {{ key }}</option>
          </select>
        </div>
        <p class="muted">
          Hold the key and turn the wheel: up goes one stash tab to the left, down one to the
          right.
        </p>
        <div class="scroll-row">
          <label>
            <input
              type="checkbox"
              :checked="settings.scroll.scrollClick"
              @change="setScrollFeature('scrollClick', $event)"
            />
            Scroll click
          </label>
          <select
            aria-label="Key to hold for scroll click"
            :value="settings.scroll.scrollClickKey"
            @change="setScrollKey('scrollClickKey', $event)"
          >
            <option v-for="key in heldKeys" :key="key" :value="key">Hold {{ key }}</option>
          </select>
        </div>
        <p class="muted">
          Hold the key and turn the wheel: each notch clicks once where the mouse is. The game
          sees the keys you hold, so with Ctrl it is a Ctrl+click, which moves an item between
          stash and inventory.
        </p>
      </section>

      <section>
        <h2>General</h2>
        <label>
          <input
            type="checkbox"
            :checked="settings.closeToTray"
            @change="setOption('closeToTray', $event)"
          />
          Closing this window keeps OpenExile running in the tray
        </label>
        <label>
          <input
            type="checkbox"
            :checked="settings.startMinimized"
            @change="setOption('startMinimized', $event)"
          />
          Start with only the tray icon
        </label>
      </section>
    </main>

    <footer class="muted">
      <p>This product isn't affiliated with or endorsed by Grinding Gear Games in any way.</p>
      <p>Free and open source under GPL-3.0.</p>
    </footer>
  </div>
</template>

<style>
:root {
  color-scheme: dark;
}

body {
  margin: 0;
  background: #12141a;
  color: #e8e8e8;
  font-family: "Segoe UI", sans-serif;
  font-size: 14px;
}

.page {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  min-height: 100vh;
  padding: 20px 24px;
}

header {
  display: flex;
  align-items: baseline;
  gap: 10px;
}

nav {
  display: flex;
  gap: 4px;
  margin-left: auto;
}

button.tab {
  min-width: 0;
  border-color: transparent;
  background: none;
}

button.tab[aria-current="page"] {
  border-color: #3fd0c9;
}

h1 {
  margin: 0 0 8px;
  font-size: 22px;
}

h2 {
  margin: 20px 0 4px;
  font-size: 15px;
  color: #3fd0c9;
}

p {
  margin: 4px 0;
}

.muted {
  color: #9aa3ad;
  font-size: 12px;
}

.notice {
  padding: 8px 12px;
  border: 1px solid #f0b45a;
  border-radius: 6px;
  color: #f0b45a;
}

ul {
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
}

li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 0;
  border-top: 1px solid #262b35;
}

button {
  flex: none;
  min-width: 150px;
  padding: 6px 12px;
  border: 1px solid #3a4150;
  border-radius: 6px;
  background: #1c2029;
  color: inherit;
  font: inherit;
  cursor: pointer;
}

button:hover,
button.recording {
  border-color: #3fd0c9;
}

label {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 0;
}

input {
  accent-color: #3fd0c9;
}

.scroll-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.league {
  display: flex;
  gap: 8px;
}

#trade-league {
  width: 220px;
  padding: 5px 8px;
  border: 1px solid #3a4150;
  border-radius: 6px;
  background: #1c2029;
  color: inherit;
  font: inherit;
}

button.small {
  min-width: 0;
}

select {
  padding: 5px 8px;
  border: 1px solid #3a4150;
  border-radius: 6px;
  background: #1c2029;
  color: inherit;
  font: inherit;
}

footer {
  margin-top: auto;
  padding-top: 20px;
}
</style>
