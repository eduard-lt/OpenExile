<script setup lang="ts">
// One of the Trial pictures (glyphs.ts), drawn in the text colour. Decorative.
import { trialGlyphs, type TrialArtName } from "./glyphs.ts";

withDefaults(defineProps<{ name: TrialArtName; size?: number }>(), { size: 24 });
</script>

<template>
  <svg class="art" :width="size" :height="size" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
    <path class="art-fill" :d="trialGlyphs[name].fill" />
    <path class="art-line" :d="trialGlyphs[name].line" />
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

.art-line {
  fill: none;
  stroke: currentColor;
  stroke-width: 1.5;
  stroke-linecap: round;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
}
</style>
