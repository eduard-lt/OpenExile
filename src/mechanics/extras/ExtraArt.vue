<script setup lang="ts">
// One of the map extras' pictures (glyphs.ts), drawn in the text colour. Decorative: the words
// next to it carry the meaning.
import { extraGlyphs, type ExtraArtName } from "./glyphs.ts";

withDefaults(defineProps<{ name: ExtraArtName; size?: number }>(), { size: 26 });
</script>

<template>
  <svg class="art" :width="size" :height="size" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
    <path class="art-fill" :d="extraGlyphs[name].fill" />
    <path class="art-line" :d="extraGlyphs[name].line" />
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
