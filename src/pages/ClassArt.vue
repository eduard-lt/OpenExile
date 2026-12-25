<script setup lang="ts">
// The portrait of a class or ascendancy, cut from the passive tree's art.
import { computed } from "vue";
import atlas from "../lab/art/passives.webp";
import art from "../lab/art/passives.json";

const props = defineProps<{ name?: string; fallback?: string }>();
const icons: Record<string, number> = art.icons;
const rows = Math.ceil(Object.keys(icons).length / art.columns);
const style = computed(() => {
  const cell = icons[`Classes${props.name}`] ?? icons[`Classes${props.fallback}`];
  if (cell === undefined) return undefined;
  const x = (cell % art.columns) / (art.columns - 1), y = Math.floor(cell / art.columns) / (rows - 1);
  return { backgroundImage: `url(${atlas})`, backgroundSize: `${art.columns * 100}% ${rows * 100}%`, backgroundPosition: `${x * 100}% ${y * 100}%` };
});
</script>

<template><span class="portrait" :style="style" aria-hidden="true" /></template>

<style scoped>
.portrait { display: block; flex: none; width: 48px; aspect-ratio: 1; border-radius: 50%; background-color: var(--wood-0); }
</style>
