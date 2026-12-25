<script setup lang="ts">
// One of our own pictures (glyphs.ts), drawn in the text colour. Decorative: the words next
// to it carry the meaning.
import { glyphs, type GlyphName } from "./glyphs.ts";

withDefaults(defineProps<{ name: GlyphName; size?: number }>(), { size: 32 });
</script>

<template>
  <svg class="art" :width="size" :height="size" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
    <path class="art-fill" :d="glyphs[name].fill" />
    <path class="art-line" :d="glyphs[name].line" />
  </svg>
</template>

<style scoped>
.art {
  flex: none;
}

.art-fill {
  fill: currentColor;
  opacity: 0.28;
}

/* The outline keeps its weight at every size. */
.art-line {
  fill: none;
  stroke: currentColor;
  stroke-width: 1.6;
  stroke-linecap: round;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
}
</style>
