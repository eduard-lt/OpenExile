<script setup lang="ts">
// One of the Abyss pictures (glyphs.ts), drawn in the text colour. Decorative.
import { boneGlyphs, type BoneArtName } from "./glyphs.ts";

withDefaults(defineProps<{ name: BoneArtName; size?: number }>(), { size: 28 });
</script>

<template>
  <svg class="art" :width="size" :height="size" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
    <path class="art-fill" :d="boneGlyphs[name].fill" />
    <path class="art-line" :d="boneGlyphs[name].line" />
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
