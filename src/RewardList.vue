<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { count, each, name, source, total, type RewardPrices } from "./rewards.ts";

// The Runeshape reward prices in the overlay: the menu's lines in the same order, each
// with its total value, the most valuable as a label. Read-only; the player picks in the
// game. With `aligned`, the panel sits right of the menu and each price is at the height
// of its line (owner, 2026-12-17), so it reads as a column of price tags.
const props = defineProps<{ prices: RewardPrices; aligned?: boolean }>();
const now = Date.now();

/** Half a row's height in CSS pixels: rows are centred on their line. */
const HALF_ROW = 15;
const list = ref<HTMLElement>();
/** Where the list starts below the window's top, in CSS pixels. */
const inset = ref(0);
onMounted(() => {
  inset.value = list.value?.getBoundingClientRect().top ?? 0;
});
/** Each row's top in the list, in CSS pixels: the line's middle less half a row. The page's
 * device pixel ratio includes the overlay's zoom, so physical pixels divide by it. */
const tops = computed(() => {
  const ratio = window.devicePixelRatio || 1;
  const raw = props.prices.rows.map((row) => row / ratio - inset.value - HALF_ROW);
  const shift = Math.max(0, -Math.min(0, ...raw));
  return raw.map((top) => top + shift);
});
const height = computed(() => Math.max(0, ...tops.value) + HALF_ROW * 2);
</script>

<template>
  <section class="reward-list" aria-label="Runeshape reward prices">
    <ol ref="list" class="rows" :class="{ aligned }" :style="aligned ? { height: `${height}px` } : undefined">
      <li
        v-for="(reward, index) in prices.rewards"
        :key="index"
        :class="{ best: reward.best, none: reward.total == null }"
        :style="aligned ? { top: `${tops[index]}px` } : undefined"
      >
        <img v-if="reward.icon" :src="reward.icon" alt="" class="icon" />
        <span v-else class="icon" aria-hidden="true"></span>
        <span v-if="!aligned" class="name"><span class="count">{{ count(reward) }}</span> {{ name(reward) }}</span>
        <span class="each">{{ each(reward, prices) }}</span>
        <span class="total">{{ total(reward, prices) }}</span>
      </li>
    </ol>
    <p v-if="prices.note" class="note">{{ prices.note }}</p>
    <p v-if="source(prices, now)" class="source">{{ source(prices, now) }}. Press the key again after the menu changes.</p>
  </section>
</template>

<style scoped>
/* Price tags beside the menu: the name is already on the game's line. */
.rows.aligned {
  position: relative;
  display: block;
}

.rows.aligned li {
  position: absolute;
  right: 0;
  left: 0;
  height: 30px;
  grid-template-columns: 22px auto 1fr;
}

.rows.aligned .total {
  text-align: left;
}

.rows {
  display: grid;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.rows li {
  display: grid;
  grid-template-columns: 22px 1fr auto auto;
  gap: var(--s2);
  align-items: center;
  padding: 3px var(--s2);
  border-radius: var(--radius-sm);
  font-size: var(--text-sm);
}

.icon {
  width: 22px;
  height: 22px;
  object-fit: contain;
}

.name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.count {
  color: var(--text-3);
}

.each {
  color: var(--text-3);
  font-size: var(--text-xs);
}

.total {
  font-size: var(--text-md);
  font-weight: 600;
  text-align: right;
}

.none .total {
  color: var(--text-3);
  font-weight: 400;
}

/* The one to pick: an ivory label, as the price to beat in the price check. */
.rows li.best {
  background: var(--label);
  color: var(--ink);
}

.best .count,
.best .each {
  color: var(--ink-2);
}

.note,
.source {
  margin: var(--s2) 0 0;
  color: var(--text-3);
  font-size: var(--text-xs);
}

.note {
  color: var(--warn);
}
</style>
