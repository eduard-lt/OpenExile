<script setup lang="ts">
import { computed } from "vue";
import { sparkPath } from "./format.ts";

// A small trend line of daily prices, oldest on the left. Decorative: the change columns
// next to it carry the numbers.
const props = defineProps<{ values: number[] }>();
const width = 72;
const height = 20;
const path = computed(() => sparkPath(props.values, width, height));
</script>

<template>
  <svg
    v-if="path"
    class="spark"
    :width="width"
    :height="height + 4"
    :viewBox="`0 -2 ${width} ${height + 4}`"
    aria-hidden="true"
    focusable="false"
  >
    <path :d="path" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" />
  </svg>
  <span v-else class="none" aria-hidden="true">–</span>
</template>

<style scoped>
.spark {
  display: block;
  color: var(--text-2);
}

.none {
  color: var(--text-3);
}
</style>
