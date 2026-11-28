<script setup lang="ts">
import { onMounted, ref } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

// Mirrors `Report` in src-tauri/src/lib.rs.
interface Report {
  gameFound: boolean;
  message: string;
  item: string | null;
}

const report = ref<Report>({ gameFound: false, message: "Starting...", item: null });

onMounted(async () => {
  await listen<Report>("overlay://report", (event) => {
    report.value = event.payload;
  });
  report.value = await invoke<Report>("current_report");
});
</script>

<template>
  <main class="frame">
    <section class="panel">
      <h1>OpenExile overlay test</h1>
      <p class="keys">F6 show/hide · F7 copy hovered item · Ctrl+Shift+F6 quit</p>
      <p :class="report.gameFound ? 'ok' : 'warn'">
        {{ report.gameFound ? "Game window found" : "Game window not found" }}
      </p>
      <p>{{ report.message }}</p>
      <pre v-if="report.item">{{ report.item }}</pre>
    </section>
  </main>
</template>

<style>
html,
body,
#app {
  margin: 0;
  height: 100%;
  overflow: hidden;
  background: transparent;
}

/* The border marks the overlay's edges so alignment with the game can be checked. */
.frame {
  box-sizing: border-box;
  height: 100%;
  border: 2px solid #3fd0c9;
  padding: 16px;
  font-family: "Segoe UI", sans-serif;
  user-select: none;
}

.panel {
  display: inline-block;
  max-width: 460px;
  max-height: 100%;
  overflow: hidden;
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

.ok {
  color: #7ddc7d;
}

.warn {
  color: #f0b45a;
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
