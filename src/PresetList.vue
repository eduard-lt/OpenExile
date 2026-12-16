<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { groupPresets, type Preset } from "./regex/presets.ts";
import { displayName, type Favorite } from "./quick/favorites.ts";
import Icon from "./ui/Icon.vue";
import Keys from "./ui/Keys.vue";
import OverlayPanel from "./ui/OverlayPanel.vue";

// The list over the game (src-tauri/src/preset_list.rs). Clicking a search copies it;
// the user pastes it into the game with Ctrl+V. Nothing is typed into the game.
// Clicking a favorite opens it in the browser. The one overlay that takes the focus.

// Mirrors `ListContent` in src-tauri/src/preset_list.rs.
interface ListContent {
  presets: Preset[];
  favorites: Favorite[];
}

const presets = ref<Preset[]>([]);
const favorites = ref<Favorite[]>([]);
const error = ref("");
const frame = ref<InstanceType<typeof OverlayPanel>>();
const groups = computed(() => groupPresets(presets.value));

async function pick(preset: Preset) {
  error.value = "";
  try {
    await invoke("use_preset", { search: preset.search });
  } catch (reason) {
    error.value = String(reason);
  }
}

async function openFavorite(favorite: Favorite) {
  error.value = "";
  try {
    await invoke("open_favorite", { url: favorite.url });
  } catch (reason) {
    error.value = String(reason);
  }
}

const items = (): HTMLButtonElement[] =>
  Array.from(frame.value?.panel?.querySelectorAll<HTMLButtonElement>("button.entry") ?? []);

function onKey(event: KeyboardEvent) {
  if (event.key === "Escape") {
    event.preventDefault();
    void invoke("close_presets");
    return;
  }
  // Up and down move through the list, as Tab and Shift+Tab do.
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    const list = items();
    const at = list.indexOf(document.activeElement as HTMLButtonElement);
    const step = event.key === "ArrowDown" ? 1 : -1;
    list[(at + step + list.length) % list.length]?.focus();
  }
}

async function showList(next: ListContent) {
  presets.value = next.presets;
  favorites.value = next.favorites;
  error.value = "";
  await nextTick();
  // Enter picks the first search at once; Tab or the arrow keys move through the others.
  items()[0]?.focus();
}

onMounted(async () => {
  window.addEventListener("keydown", onKey);
  await listen<ListContent>("presets://opened", (event) => void showList(event.payload));
  const first = await invoke<ListContent>("saved_presets");
  presets.value = first.presets;
  favorites.value = first.favorites;
});
</script>

<template>
  <OverlayPanel ref="frame" size-command="preset_list_size" :width="380">
    <template #head>
      <h1>Saved searches</h1>
      <span class="close"><Keys keys="Esc" size="sm" /> closes</span>
    </template>

    <p class="help">Click a search to copy it, then press <Keys keys="Ctrl+V" size="sm" /> in the game's search box.</p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-if="groups.length === 0" class="empty">
      No saved searches yet. Save presets on the Waystones, Tablets, Relics, Campaign or Vendor
      page in the OpenExile main window.
    </p>

    <section v-for="group in groups" :key="group.title" class="group">
      <h2>{{ group.title }}</h2>
      <button
        v-for="preset in group.presets"
        :key="preset.name"
        type="button"
        class="entry"
        :title="preset.search"
        @click="pick(preset)"
      >
        <span class="name">{{ preset.name }}</span>
        <span class="search">{{ preset.search }}</span>
        <Icon name="copy" class="act" />
      </button>
    </section>

    <section v-if="favorites.length" class="group">
      <h2>Favorites <span class="note">open in your browser</span></h2>
      <button
        v-for="(favorite, index) in favorites"
        :key="index"
        type="button"
        class="entry"
        :title="favorite.url"
        @click="openFavorite(favorite)"
      >
        <span class="name">{{ displayName(favorite) }}</span>
        <span class="search url">{{ favorite.url }}</span>
        <Icon name="external" class="act" />
      </button>
    </section>
  </OverlayPanel>
</template>

<style>
/* This window is not see-through: it takes the focus, so it is drawn solid. */
html,
body,
#app {
  background: var(--wood-0);
}

body {
  overflow-y: auto;
}
</style>

<style scoped>
.ov-panel {
  border-radius: 0;
  background: var(--wood-0);
}

h1 {
  margin: 0;
  font-size: var(--text-lg);
  font-weight: 700;
}

.close {
  display: inline-flex;
  align-items: center;
  gap: var(--s1);
  margin-left: auto;
  color: var(--text-3);
  font-size: var(--text-xs);
}

.help,
.empty {
  margin: 0;
  color: var(--text-2);
  font-size: var(--text-sm);
}

.empty {
  margin-top: var(--s3);
  padding: var(--s3);
  border: 1px dashed var(--grain-strong);
  border-radius: var(--radius);
}

.error {
  margin: var(--s2) 0 0;
  color: var(--avoid);
  font-size: var(--text-sm);
}

.group {
  margin-top: var(--s3);
}

h2 {
  margin: 0 0 var(--s1);
  color: var(--text-3);
  font-size: var(--text-xs);
  font-weight: 600;
}

.note {
  font-weight: 400;
}

.entry {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  column-gap: var(--s2);
  width: 100%;
  margin-top: var(--s1);
  padding: var(--s2) var(--s3);
  border: 1px solid var(--grain);
  border-radius: var(--radius-sm);
  background: var(--wood-2);
  color: var(--text);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition:
    background var(--fast) var(--ease),
    border-color var(--fast) var(--ease);
}

.name {
  grid-column: 1;
  font-weight: 600;
}

.search {
  grid-column: 1;
  overflow: hidden;
  color: var(--text-3);
  font-family: var(--font-mono);
  font-size: var(--text-xs);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.url {
  font-family: var(--font);
}

.act {
  grid-column: 2;
  grid-row: 1 / span 2;
  align-self: center;
  color: var(--text-3);
}

/* The focused entry, the one Enter picks, becomes the label. */
.entry:hover,
.entry:focus-visible {
  border-color: var(--label-edge);
  background: var(--label);
  outline: none;
}

.entry:hover .name,
.entry:focus-visible .name,
.entry:hover .act,
.entry:focus-visible .act {
  color: var(--ink);
}

.entry:hover .search,
.entry:focus-visible .search {
  color: var(--ink-2);
}
</style>
