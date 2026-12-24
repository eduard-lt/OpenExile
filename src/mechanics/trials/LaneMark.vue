<script setup lang="ts">
// Good, careful, bad: a dot, a bar and a diamond, so colour is never the only sign.
import type { Lane } from "./choice.ts";

defineProps<{ lane: Lane }>();
</script>

<template>
  <svg viewBox="-8 -8 16 16" width="14" height="14" aria-hidden="true" focusable="false">
    <circle v-if="lane === 'good'" r="5.5" />
    <rect v-else-if="lane === 'fine'" x="-7" y="-2.5" width="14" height="5" rx="2.5" />
    <path v-else d="M0-7.5 7.5 0 0 7.5-7.5 0Z" />
  </svg>
</template>

<style scoped>
svg {
  flex: none;
  fill: currentColor;
}
</style>
