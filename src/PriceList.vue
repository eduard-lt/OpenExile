<script setup lang="ts">
import { computed } from "vue";
import MarketLine from "./MarketLine.vue";
import { cheapestFirst, formatAmount, formatListed, summary, type PriceCheck } from "./price-check.ts";

// The cheapest listings from a price check, inside the click-through overlay. Read-only:
// the price to beat on top as a label, then the rest. No seller names.
const props = defineProps<{ check: PriceCheck }>();
const listings = computed(() => cheapestFirst(props.check.listings));
const now = Date.now();
</script>

<template>
  <section class="price-list" aria-label="Cheapest listings">
    <p class="summary">{{ summary(check) }}</p>
    <ol v-if="listings.length" class="rows">
      <li v-for="(listing, index) in listings" :key="index" :class="{ first: index === 0 }">
        <span class="amount">{{ formatAmount(listing) }}</span>
        <span class="stack">{{ listing.stack && listing.stack > 1 ? `for ${listing.stack}` : "" }}</span>
        <span class="age">{{ formatListed(listing.listed, now) }}</span>
        <span class="seller" :class="{ online: listing.online }">{{ listing.online ? "online" : "offline" }}</span>
      </li>
    </ol>
    <MarketLine v-if="check.market" :help="check.market" class="market" />
  </section>
</template>

<style scoped>
.summary {
  margin: 0 0 var(--s2);
  color: var(--text-2);
  font-size: var(--text-sm);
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
  grid-template-columns: 1fr auto auto 56px;
  gap: var(--s3);
  align-items: baseline;
  padding: 3px var(--s2);
  border-radius: var(--radius-sm);
  font-size: var(--text-sm);
}

/* The price to beat: the one thing to take back to the game. */
.rows li.first {
  background: var(--label);
  color: var(--ink);
  font-weight: 600;
}

.market {
  margin-top: var(--s2);
  padding-top: var(--s2);
  border-top: 1px solid var(--grain);
}

.amount {
  font-size: var(--text-md);
}

.stack,
.age {
  color: var(--text-3);
}

.first .stack,
.first .age {
  color: var(--ink-2);
}

.seller {
  color: var(--text-3);
  text-align: right;
}

.seller.online {
  color: var(--ok);
}

.first .seller,
.first .seller.online {
  color: var(--ink-2);
}
</style>
