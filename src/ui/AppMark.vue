<script setup lang="ts">
// The app icon, as drawn for the installer and tray (src/assets/app-icon.svg).
import icon from "../assets/app-icon.svg";

withDefaults(defineProps<{ size?: number }>(), { size: 20 });
</script>

<template>
  <img class="app-mark" :src="icon" :width="size" :height="size" alt="" draggable="false" />
</template>

<style scoped>
.app-mark {
  flex: none;
  pointer-events: none;
}
</style>
