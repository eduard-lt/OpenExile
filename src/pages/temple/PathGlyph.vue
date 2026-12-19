<script setup lang="ts">
// A Path card's shape as it looks on the diamond board: a crossing, or a straight corridor
// running up-right (╱) or down-right (╲). Decorative: the name goes in the text.
import type { PathShape } from "../../temple/board.ts";

withDefaults(defineProps<{ shape: PathShape; size?: number }>(), { size: 14 });
const LINES: Record<PathShape, string> = {
  cross: "M3 3l10 10M13 3 3 13",
  ns: "M13 3 3 13",
  ew: "M3 3l10 10",
};
</script>

<template>
  <svg :width="size" :height="size" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="butt" aria-hidden="true" focusable="false">
    <path :d="LINES[shape]" />
  </svg>
</template>
