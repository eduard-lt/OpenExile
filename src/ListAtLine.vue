<script setup lang="ts">
import { computed } from "vue";
import { listAt, priceText } from "./list-at.ts";
import type { PriceCheck } from "./price-check.ts";

// The "List at" line: a price to type into the game's Set Item Price box, from the
// listings this price check already fetched. Read-only; nothing is typed into the game.
const props = defineProps<{ check: PriceCheck }>();
const found = computed(() =>
  listAt(
    props.check.listings,
    props.check.total,
    props.check.rates,
    props.check.currency ? { price: props.check.market?.market ?? null } : null,
  ),
);
</script>

<template>
  <section v-if="found" class="list-at" aria-label="Suggested listing price">
    <div class="line">
      <span class="label">List at</span>
      <span class="price">{{ priceText(found.list) }}</span>
      <span v-if="found.other" class="other">{{ found.other }}</span>
      <span v-if="found.fast" class="fast">sell fast {{ priceText(found.fast) }}</span>
      <span v-if="found.confidence === 'low'" class="low">low confidence</span>
    </div>
    <p v-for="note in found.notes" :key="note" class="note">{{ note }}</p>
  </section>
</template>

<style scoped>
.list-at {
  margin: 0 0 var(--s2);
  padding: var(--s2);
  border: 1px solid var(--grain-strong);
  border-radius: var(--radius-sm);
}

.line {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s1) var(--s3);
  align-items: baseline;
  font-size: var(--text-sm);
}

.label {
  color: var(--text-3);
}

.price {
  color: var(--brass);
  font-size: var(--text-lg);
  font-weight: 600;
}

.other,
.fast {
  color: var(--text-2);
}

.low {
  color: var(--warn);
}

.note {
  margin: var(--s1) 0 0;
  color: var(--text-3);
  font-size: var(--text-xs);
}
</style>
