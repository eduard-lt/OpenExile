<script setup lang="ts">
import { onMounted, ref } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { area, framed, worth, type FavourScan } from "./ritual.ts";

// Frames over the Ritual Favours grid (src-tauri/src/favours.rs). The window covers the
// grid exactly, so a 12 by 10 CSS grid lines up with the game's cells. Click-through and
// never focused: the game keeps every click.
const scan = ref<FavourScan | null>(null);

onMounted(async () => {
  await listen<FavourScan>("favours://scan", (event) => {
    scan.value = event.payload;
  });
  scan.value = await invoke<FavourScan | null>("current_favours");
});
</script>

<template>
  <div v-if="scan" class="grid">
    <div
      v-for="(favour, index) in framed(scan)"
      :key="index"
      class="frame"
      :class="{ valuable: favour.valuable, best: favour.best }"
      :style="{ gridArea: area(favour) }"
    >
      <span class="tag"><template v-if="favour.watched">★ </template>{{ worth(favour.price, scan) }}<template v-if="favour.unsure">?</template></span>
    </div>
  </div>
</template>

<style>
html,
body {
  margin: 0;
  background: transparent;
  overflow: hidden;
}
</style>

<style scoped>
.grid {
  display: grid;
  grid-template-columns: repeat(12, 1fr);
  grid-template-rows: repeat(10, 1fr);
  width: 100vw;
  height: 100vh;
}

.frame {
  position: relative;
  box-sizing: border-box;
  margin: 2px;
}

/* Cheaper items: only a small price tag, no frame. */
.tag {
  position: absolute;
  right: 2px;
  bottom: 2px;
  padding: 0 4px;
  border-radius: var(--radius-sm);
  background: rgb(15 12 10 / 0.85);
  color: var(--text-2);
  font-size: var(--text-xs);
  font-weight: 600;
  white-space: nowrap;
}

/* Worth the highlight price: an ivory frame and label. */
.frame.valuable {
  border: 4px solid var(--label);
  border-radius: var(--radius-sm);
}

.valuable .tag {
  background: var(--label);
  color: var(--ink);
  font-size: var(--text-sm);
}

/* The most valuable one: a thicker frame that glows, so it is found first. */
.frame.best {
  border-width: 6px;
  box-shadow: 0 0 16px 2px var(--label);
}

.best .tag {
  font-size: var(--text-md);
}
</style>
