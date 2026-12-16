<script setup lang="ts">
import { computed } from "vue";
import { sparkArea, sparkPath } from "./format.ts";

// A small trend line of daily prices, oldest on the left, filled below. Green when the
// price rose over the period, red when it fell (the owner's choice for price movement).
// Decorative: the percentage next to it carries the number.
const props = withDefaults(defineProps<{ values: number[]; tone?: "up" | "down" | "flat"; width?: number; height?: number }>(), {
  tone: "flat",
  width: 96,
  height: 26,
});
const line = computed(() => sparkPath(props.values, props.width, props.height));
const area = computed(() => sparkArea(props.values, props.width, props.height));
</script>

<template>
  <svg
    v-if="line"
    class="spark"
    :class="tone ?? 'flat'"
    :width="width"
    :height="height + 4"
    :viewBox="`0 -2 ${width} ${height + 4}`"
    aria-hidden="true"
    focusable="false"
  >
    <path class="fill" :d="area" />
    <path :d="line" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" />
  </svg>
  <span v-else class="none" aria-hidden="true">–</span>
</template>

<style scoped>
.spark {
  display: block;
  color: var(--text-2);
}

.spark.up {
  color: var(--ok);
}

.spark.down {
  color: var(--avoid);
}

.fill {
  fill: currentColor;
  opacity: 0.16;
}

.none {
  color: var(--text-3);
}
</style>
