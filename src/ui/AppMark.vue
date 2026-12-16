<script setup lang="ts">
// The app icon: Eduard's own artwork, the same files as the installer and tray icon
// (master image in design/icon/icon-1024.png). The browser picks the size that matches
// the screen's scale, so the mark stays sharp at 16 px. `?no-inline` keeps the small
// PNGs as files: Vite would otherwise turn them into data: URLs, which the app's CSP blocks.
import { computed } from "vue";
import icon16 from "../assets/app-icon/icon-16.png?no-inline";
import icon32 from "../assets/app-icon/icon-32.png?no-inline";
import icon64 from "../assets/app-icon/icon-64.png?no-inline";
import icon128 from "../assets/app-icon/icon-128.png?no-inline";

const props = withDefaults(defineProps<{ size?: number }>(), { size: 20 });

const files: [number, string][] = [
  [16, icon16],
  [32, icon32],
  [64, icon64],
  [128, icon128],
];

const srcset = computed(() => files.map(([px, url]) => `${url} ${px / props.size}x`).join(", "));
const src = computed(() => (files.find(([px]) => px >= props.size) ?? files[files.length - 1])[1]);
</script>

<template>
  <img
    class="app-mark"
    :src="src"
    :srcset="srcset"
    :width="size"
    :height="size"
    alt=""
    draggable="false"
  />
</template>

<style scoped>
.app-mark {
  flex: none;
  pointer-events: none;
}
</style>
