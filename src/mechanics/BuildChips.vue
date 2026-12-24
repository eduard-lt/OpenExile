<script setup lang="ts">
// "What does your build rely on?": the ticks behind the rune picker and the Trial tools.
import { build, TRAITS, type BuildTrait } from "./build.ts";

defineProps<{ traits: readonly BuildTrait[] }>();

function toggle(trait: BuildTrait) {
  build.value = build.value.includes(trait) ? build.value.filter((id) => id !== trait) : [...build.value, trait];
}
</script>

<template>
  <div class="chips" role="group" aria-label="Your build">
    <button v-for="trait in traits" :key="trait" type="button" :aria-pressed="build.includes(trait)" @click="toggle(trait)">
      {{ TRAITS[trait] }}
    </button>
  </div>
</template>

<style scoped>
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s2);
}

button {
  min-height: 28px;
  padding: 0 var(--s3);
  border: 1px solid var(--grain-strong);
  border-radius: 14px;
  background: var(--wood-3);
  color: var(--text);
  font: inherit;
  font-size: var(--text-sm);
  cursor: pointer;
}

button:hover {
  border-color: var(--text-3);
  background: var(--wood-4);
}

button[aria-pressed="true"] {
  border-color: var(--label-edge);
  background: var(--label);
  color: var(--ink);
  font-weight: 600;
}
</style>
