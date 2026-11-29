<script setup lang="ts">
import { onMounted, ref } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

// Mirrors `Report` in src-tauri/src/lib.rs.
interface Report {
  message: string;
  item: string | null;
}

const report = ref<Report>({ message: "Starting...", item: null });
const panel = ref<HTMLElement>();

onMounted(async () => {
  // The overlay window is kept exactly as big as the panel.
  new ResizeObserver(() => {
    const { offsetWidth: width, offsetHeight: height } = panel.value!;
    void invoke("panel_size", { width, height });
  }).observe(panel.value!);
  await listen<Report>("overlay://report", (event) => {
    report.value = event.payload;
  });
  report.value = await invoke<Report>("current_report");
});
</script>

<template>
  <main ref="panel" class="panel">
    <h1>OpenExile overlay test</h1>
    <p class="keys">F6 show/hide · F7 copy hovered item · Ctrl+Shift+F6 quit</p>
    <p>{{ report.message }}</p>
    <pre v-if="report.item">{{ report.item }}</pre>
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

/* A fixed width, so the panel's size never depends on the window's size. */
.panel {
  box-sizing: border-box;
  width: 460px;
  font-family: "Segoe UI", sans-serif;
  user-select: none;
  padding: 12px 16px;
  background: rgba(12, 14, 18, 0.9);
  border: 1px solid #3fd0c9;
  border-radius: 6px;
  color: #e8e8e8;
  font-size: 14px;
}

.panel h1 {
  margin: 0 0 4px;
  font-size: 16px;
}

.panel p {
  margin: 4px 0;
}

.keys {
  color: #9aa3ad;
}

.panel pre {
  margin: 8px 0 0;
  padding-top: 8px;
  border-top: 1px solid #333a44;
  white-space: pre-wrap;
  font-family: Consolas, monospace;
  font-size: 12px;
}
</style>
