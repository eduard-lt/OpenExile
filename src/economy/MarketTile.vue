<script setup lang="ts">
import { computed } from "vue";
import Sparkline from "./Sparkline.vue";
import { direction, formatChange, formatPrice, type PriceUnit } from "./format.ts";
import type { Item, League } from "./types.ts";

// One item as a card on the overview: picture, name, price, the day's change and the
// week's trend. The whole card opens the item's chart.
const props = defineProps<{
  item: Item;
  kind: "currency" | "unique";
  league: League | undefined;
  unit: PriceUnit;
  icon?: string;
  /** A short line above the name, such as "Most traded". */
  eyebrow?: string;
  /** Extra line under the price, such as the exchange volume. */
  note?: string;
}>();
const emit = defineEmits<{ open: [item: Item] }>();

// A Divine Orb priced in divines says nothing, so it always shows in the base currency.
const price = computed(() =>
  formatPrice(
    props.item.price,
    props.league ?? { base: "Exalted Orb", divine: null },
    props.item.name === "Divine Orb" ? "base" : props.unit,
  ),
);
</script>

<template>
  <button type="button" class="tile" @click="emit('open', item)">
    <span v-if="eyebrow" class="eyebrow">{{ eyebrow }}</span>
    <span class="head">
      <span class="icon" aria-hidden="true"><img v-if="icon" :src="icon" alt="" width="40" height="40" /></span>
      <span class="name" :class="kind">
        {{ item.name }}
        <span v-if="item.base" class="base">{{ item.base }}</span>
      </span>
    </span>
    <span class="price">
      {{ price.main }}
      <span class="change" :class="direction(item.changeDay)">{{ formatChange(item.changeDay) }}</span>
    </span>
    <span v-if="price.sub || note" class="sub">{{ [price.sub, note].filter(Boolean).join(" · ") }}</span>
    <Sparkline class="spark" :values="item.trend" :tone="direction(item.changeWeek)" :width="200" :height="34" />
  </button>
</template>

<style scoped>
.tile {
  display: flex;
  flex-direction: column;
  gap: var(--s1);
  min-width: 0;
  padding: var(--s3);
  border: 1px solid var(--grain);
  border-radius: var(--radius);
  background: var(--wood-2);
  color: var(--text);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color var(--fast) var(--ease), background var(--fast) var(--ease);
}

.tile:hover {
  border-color: var(--grain-strong);
  background: var(--wood-3);
}

.eyebrow {
  color: var(--text-3);
  font-size: var(--text-xs);
  font-weight: 600;
}

.head {
  display: flex;
  gap: var(--s2);
  align-items: center;
  min-width: 0;
}

.icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 40px;
  height: 40px;
}

.icon img {
  max-width: 40px;
  max-height: 40px;
  object-fit: contain;
}

.name {
  overflow: hidden;
  font-weight: 600;
  line-height: 1.25;
  text-overflow: ellipsis;
}

.name.currency {
  color: var(--rarity-currency);
}

.name.unique {
  color: var(--rarity-unique);
}

.base {
  display: block;
  color: var(--text-3);
  font-size: var(--text-xs);
  font-weight: 400;
}

.price {
  display: flex;
  gap: var(--s2);
  align-items: baseline;
  margin-top: var(--s1);
  font-family: var(--font-display);
  font-size: var(--text-xl);
  font-weight: 600;
}

.change {
  font-family: var(--font);
  font-size: var(--text-sm);
  font-weight: 600;
}

.change.up {
  color: var(--ok);
}

.change.down {
  color: var(--avoid);
}

.change.flat,
.sub {
  color: var(--text-3);
}

.sub {
  font-size: var(--text-xs);
}

.spark {
  width: 100%;
  height: auto;
  margin-top: var(--s1);
}
</style>
