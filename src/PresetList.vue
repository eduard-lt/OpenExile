<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { groupPresets, type Preset } from "./regex/presets.ts";
import { displayName, type Favorite } from "./quick/favorites.ts";

// The list over the game (src-tauri/src/preset_list.rs). Clicking a search copies it;
// the user pastes it into the game with Ctrl+V. Nothing is typed into the game.
// Clicking a favorite opens it in the browser.

// Mirrors `ListContent` in src-tauri/src/preset_list.rs.
interface ListContent {
  presets: Preset[];
  favorites: Favorite[];
}

const presets = ref<Preset[]>([]);
const favorites = ref<Favorite[]>([]);
const error = ref("");
const panel = ref<HTMLElement>();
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

function onKey(event: KeyboardEvent) {
  if (event.key === "Escape") {
    event.preventDefault();
    void invoke("close_presets");
  }
}

async function showList(next: ListContent) {
  presets.value = next.presets;
  favorites.value = next.favorites;
  error.value = "";
  await nextTick();
  // Enter picks the first search at once; Tab moves through the others.
  panel.value?.querySelector("button")?.focus();
}

onMounted(async () => {
  window.addEventListener("keydown", onKey);
  // The window is kept exactly as big as the list (up to most of the game's height).
  new ResizeObserver(() => {
    const { offsetWidth: width, offsetHeight: height } = panel.value!;
    void invoke("preset_list_size", { width, height });
  }).observe(panel.value!);
  await listen<ListContent>("presets://opened", (event) => void showList(event.payload));
  const first = await invoke<ListContent>("saved_presets");
  presets.value = first.presets;
  favorites.value = first.favorites;
});
</script>

<template>
  <main ref="panel" class="panel">
    <h1>Saved searches</h1>
    <p class="help">
      Click a search to copy it, then press Ctrl+V in the game's search box. Esc closes.
    </p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-if="groups.length === 0" class="empty">
      No saved searches yet. Save presets on the Waystones, Tablets, Relics, Campaign or Vendor page
      in the OpenExile main window.
    </p>
    <section v-for="group in groups" :key="group.title">
      <h2>{{ group.title }}</h2>
      <button
        v-for="preset in group.presets"
        :key="preset.name"
        type="button"
        :title="preset.search"
        @click="pick(preset)"
      >
        <span class="name">{{ preset.name }}</span>
        <span class="search">{{ preset.search }}</span>
      </button>
    </section>
    <section v-if="favorites.length" class="favorites">
      <h2>Favorites</h2>
      <p class="help">Opens in your browser.</p>
      <button
        v-for="(favorite, index) in favorites"
        :key="index"
        type="button"
        :title="favorite.url"
        @click="openFavorite(favorite)"
      >
        <span class="name">{{ displayName(favorite) }}</span>
        <span class="search">{{ favorite.url }}</span>
      </button>
    </section>
  </main>
</template>

<style>
:root {
  color-scheme: dark;
}

html,
body,
#app {
  margin: 0;
  background: #0c0e12;
}

body {
  overflow-y: auto;
}

/* A fixed width, so the list's size never depends on the window's size. */
.panel {
  box-sizing: border-box;
  width: 380px;
  padding: 12px 14px 14px;
  border: 1px solid #3fd0c9;
  color: #e8e8e8;
  font-family: "Segoe UI", sans-serif;
  font-size: 14px;
  user-select: none;
}

h1 {
  margin: 0;
  font-size: 16px;
}

h2 {
  margin: 12px 0 4px;
  color: #3fd0c9;
  font-size: 13px;
  font-weight: 600;
}

p {
  margin: 4px 0;
}

.help,
.empty {
  color: #9aa3ad;
  font-size: 12px;
}

.empty {
  margin-top: 12px;
}

.error {
  color: #f0b45a;
}

button {
  display: block;
  width: 100%;
  margin: 4px 0 0;
  padding: 6px 10px;
  border: 1px solid #3a4150;
  border-radius: 6px;
  background: #1c2029;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

button:hover,
button:focus-visible {
  border-color: #3fd0c9;
  outline: none;
}

.name {
  display: block;
}

.search {
  display: block;
  overflow: hidden;
  color: #9aa3ad;
  font-family: Consolas, monospace;
  font-size: 12px;
  white-space: nowrap;
  text-overflow: ellipsis;
}
</style>
