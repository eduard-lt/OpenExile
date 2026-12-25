<script setup lang="ts">
// How dear a Favour this Tribute still buys or defers, as one bar. Used on the Ritual tab
// and in the overlay, so it brings its own colour.
import { computed } from "vue";
import { mechanic } from "../list.ts";
import { along, reach, upTo, type Share } from "./spend.ts";

const props = defineProps<{ label: string; tribute: number; share: Share; cost?: number | null }>();

const to = computed(() => reach(Math.max(0, props.tribute), props.share));
const colour = mechanic("ritual")!.colour;
</script>

<template>
  <div class="reach" :style="{ '--ritual': colour }">
    <strong>{{ label }}</strong>
    <span class="words">Buy {{ upTo(to.buy) }} · Defer {{ upTo(to.defer) }}</span>
    <div class="bar" aria-hidden="true">
      <i class="maybe" :style="{ width: `${along(to.maybe)}%` }" />
      <i class="defer" :style="{ width: `${along(to.defer)}%` }" />
      <i class="buy" :style="{ width: `${along(to.buy)}%` }" />
      <b v-if="cost" :style="{ left: `${along(cost)}%` }" />
    </div>
  </div>
</template>

<style scoped>
.reach {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 5px var(--s3);
  align-items: baseline;
  font-size: var(--text-sm);
}

strong {
  font-weight: 600;
}

.words {
  color: var(--text-2);
  text-align: right;
}

.bar {
  position: relative;
  grid-column: 1 / -1;
  height: 22px;
  border: 1px solid var(--grain-strong);
  border-radius: var(--radius-sm);
  background: var(--wood-0);
}

.bar i {
  position: absolute;
  inset-block: 0;
  left: 0;
  border-radius: 4px;
}

.maybe {
  background: color-mix(in srgb, var(--ritual) 18%, var(--wood-0));
}

.defer {
  background: color-mix(in srgb, var(--ritual) 45%, var(--wood-0));
}

.buy {
  background: var(--ritual);
}

.bar b {
  position: absolute;
  top: -5px;
  bottom: -5px;
  width: 3px;
  margin-left: -1.5px;
  border-radius: 1px;
  background: var(--label);
  box-shadow: 0 0 0 1px var(--wood-0);
}
</style>
