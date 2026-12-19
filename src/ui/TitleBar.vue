<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { getCurrentWindow } from "@tauri-apps/api/window";
import AppMark from "./AppMark.vue";

// The main window draws its own title bar ("decorations": false in tauri.conf.json), so
// Windows' accent colour never paints it. The empty parts drag the window; a double
// click there maximizes, as in a normal title bar. The default slot sits after the
// name (the narrow layout puts its page menu there).

defineProps<{ version: string }>();

const appWindow = getCurrentWindow();
const maximized = ref(false);
let stopListening: (() => void) | undefined;

async function refresh() {
  maximized.value = await appWindow.isMaximized();
}

onMounted(async () => {
  stopListening = await appWindow.onResized(() => void refresh());
  await refresh();
});
onUnmounted(() => stopListening?.());
</script>

<template>
  <header class="titlebar" data-tauri-drag-region>
    <span class="name" data-tauri-drag-region>
      <AppMark :size="16" />
      <span data-tauri-drag-region>OpenExile</span>
      <span class="version" data-tauri-drag-region>{{ version }}</span>
    </span>
    <slot />
    <span class="spacer" data-tauri-drag-region></span>
    <div class="controls">
      <button type="button" class="control" aria-label="Minimize" @click="appWindow.minimize()">
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
          <path d="M0 5.5h10" />
        </svg>
      </button>
      <button
        type="button"
        class="control"
        :aria-label="maximized ? 'Restore' : 'Maximize'"
        @click="appWindow.toggleMaximize()"
      >
        <svg v-if="maximized" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
          <path d="M2.5 2.5V.5h7v7h-2M.5 2.5h7v7h-7z" />
        </svg>
        <svg v-else width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
          <path d="M.5.5h9v9h-9z" />
        </svg>
      </button>
      <button type="button" class="control close" aria-label="Close" @click="appWindow.close()">
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
          <path d="M.5.5l9 9M9.5.5l-9 9" />
        </svg>
      </button>
    </div>
  </header>
</template>

<style scoped>
.titlebar {
  display: flex;
  align-items: center;
  height: 32px;
  border-bottom: 1px solid var(--grain);
  background: var(--wood-0);
  user-select: none;
}

.name {
  display: flex;
  align-items: center;
  gap: var(--s2);
  padding: 0 var(--s3) 0 var(--s4);
  color: var(--text-2);
  font-size: var(--text-sm);
  font-weight: 600;
}

.version {
  color: var(--text-3);
  font-size: var(--text-xs);
  font-weight: 400;
}

.spacer {
  flex: 1;
  align-self: stretch;
}

.controls {
  display: flex;
  align-self: stretch;
}

/* Windows' own caption buttons are 46 px wide; keeping that size keeps the targets where
   hands expect them. */
.control {
  display: grid;
  place-items: center;
  width: 46px;
  border: 0;
  background: transparent;
  color: var(--text-2);
  cursor: default;
  transition:
    background var(--fast) var(--ease),
    color var(--fast) var(--ease);
}

.control svg {
  fill: none;
  stroke: currentColor;
  stroke-width: 1;
}

.control:not(.close) svg {
  shape-rendering: crispEdges;
}

.control:hover {
  background: var(--wood-3);
  color: var(--text);
}

.control:active {
  background: var(--wood-4);
}

/* Closing is the one red button, as on every Windows title bar. */
.control.close:hover {
  background: var(--avoid-edge);
  color: var(--text);
}

.control:focus-visible {
  outline: 2px solid var(--brass);
  outline-offset: -2px;
}
</style>
