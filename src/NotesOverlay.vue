<script setup lang="ts">
import { onMounted, ref } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import OverlayPanel from "./ui/OverlayPanel.vue";

// The note over the game (src-tauri/src/notes.rs). Read-only and click-through: the
// window never takes clicks or the focus, so the game keeps both. Long notes are cut off
// at the bottom of the game: the window cannot scroll, since it takes no clicks.

// Mirrors `Shown` in src-tauri/src/notes.rs.
interface Shown {
  name: string;
  text: string;
  position: string;
  empty: boolean;
}

const shown = ref<Shown>({ name: "", text: "", position: "", empty: false });

onMounted(async () => {
  await listen<Shown>("notes://shown", (event) => {
    shown.value = event.payload;
  });
  shown.value = await invoke<Shown>("current_note");
});
</script>

<template>
  <OverlayPanel size-command="notes_size" :width="340" :class="{ empty: shown.empty }">
    <template #head>
      <h1 class="label">
        <span class="name">{{ shown.name }}</span>
        <span v-if="shown.position" class="position">{{ shown.position }}</span>
      </h1>
    </template>
    <p class="text">{{ shown.text }}</p>
  </OverlayPanel>
</template>

<style scoped>
/* The note's name on an ivory tag, its place in the list as the catalog number. */
.label {
  display: flex;
  flex: 1;
  align-items: baseline;
  gap: var(--s2);
  min-width: 0;
  margin: 0;
  padding: var(--s1) var(--s3);
  border-radius: var(--radius-sm);
  background: var(--label);
  color: var(--ink);
  font-size: var(--text-md);
  font-weight: 700;
}

.name {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.position {
  flex: none;
  margin-left: auto;
  color: var(--ink-2);
  font-size: var(--text-xs);
  font-weight: 600;
}

.text {
  margin: 0;
  line-height: 1.5;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.empty .label {
  background: var(--wood-3);
  color: var(--text-2);
}

.empty .text {
  color: var(--text-2);
  font-size: var(--text-sm);
}
</style>
