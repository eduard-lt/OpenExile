<script setup lang="ts">
import { onMounted, ref } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

// The note over the game (src-tauri/src/notes.rs). Read-only and click-through: the
// window never takes clicks or the focus, so the game keeps both.

// Mirrors `Shown` in src-tauri/src/notes.rs.
interface Shown {
  name: string;
  text: string;
  position: string;
  empty: boolean;
}

const shown = ref<Shown>({ name: "", text: "", position: "", empty: false });
const panel = ref<HTMLElement>();

onMounted(async () => {
  // The window is kept exactly as big as the note (up to the game's size).
  new ResizeObserver(() => {
    const { offsetWidth: width, offsetHeight: height } = panel.value!;
    void invoke("notes_size", { width, height });
  }).observe(panel.value!);
  await listen<Shown>("notes://shown", (event) => {
    shown.value = event.payload;
  });
  shown.value = await invoke<Shown>("current_note");
});
</script>

<template>
  <main ref="panel" class="panel" :class="{ empty: shown.empty }">
    <header>
      <h1>{{ shown.name }}</h1>
      <span v-if="shown.position" class="position">{{ shown.position }}</span>
    </header>
    <p class="text">{{ shown.text }}</p>
  </main>
</template>

<style>
html,
body,
#app {
  margin: 0;
  overflow: hidden;
  background: transparent;
}

/* A fixed width, so the panel's size never depends on the window's size. Long notes are
   cut off at the bottom of the game: the window cannot scroll, since it takes no clicks. */
.panel {
  box-sizing: border-box;
  width: 340px;
  padding: 10px 14px 12px;
  background: rgba(12, 14, 18, 0.85);
  border: 1px solid #3fd0c9;
  border-radius: 6px;
  color: #e8e8e8;
  font-family: "Segoe UI", sans-serif;
  font-size: 14px;
  user-select: none;
}

header {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

h1 {
  margin: 0 0 6px;
  overflow: hidden;
  font-size: 15px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.position {
  flex: none;
  margin-left: auto;
  color: #9aa3ad;
  font-size: 12px;
}

.text {
  margin: 0;
  line-height: 1.4;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.empty .text {
  color: #9aa3ad;
  font-size: 12px;
}
</style>
