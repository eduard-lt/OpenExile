<script setup lang="ts">
import { SIDES, type PathShape } from "../../temple/board.ts";

withDefaults(defineProps<{ shape: PathShape; size?: number }>(), { size: 18 });
const arms = { up: "M8 8L14 2", right: "M8 8L14 14", down: "M8 8L2 14", left: "M8 8L2 2" };
</script>

<template>
  <svg :width="size" :height="size" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="butt" aria-hidden="true" focusable="false">
    <path v-for="side in SIDES[shape]" :key="side" :d="arms[side]" stroke-linecap="round" />
  </svg>
</template>
