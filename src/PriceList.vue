<script setup lang="ts">
import { computed } from "vue";
import ListAtLine from "./ListAtLine.vue";
import MarketLine from "./MarketLine.vue";
import { cheapestFirst, formatAmount, formatListed, sellerState, summary, type PriceCheck } from "./price-check.ts";

// The cheapest listings from a price check. Read-only: the price to beat on top as a
// label, then the rest. The overlay shows no seller names; the clickable price check
// (`sellers`) shows account names, as the trade site does.
const props = defineProps<{ check: PriceCheck; sellers?: boolean }>();
const listings = computed(() => cheapestFirst(props.check.listings));
const now = Date.now();
</script>

<template>
  <section class="price-list" aria-label="Cheapest listings">
    <!-- Currency is traded on the in-game Currency Exchange, so its price comes first; the
         listings under it are often stale or bait, so none is marked as the price to beat. -->
    <MarketLine v-if="check.currency && check.market" :help="check.market" class="exchange" />
    <p v-if="!check.currency" class="summary">{{ summary(check) }}</p>
    <ListAtLine :check="check" />
    <p v-if="check.currency && (listings.length || !check.market)" class="summary">Trade site: {{ summary(check) }}</p>
    <ol v-if="listings.length" class="rows" :class="{ sellers }">
      <li v-for="(listing, index) in listings" :key="index" :class="{ first: index === 0 && !check.currency }">
        <span class="amount">{{ formatAmount(listing) }}</span>
        <span class="stack">{{ listing.stack && listing.stack > 1 ? `for ${listing.stack}` : "" }}</span>
        <span class="age">{{ formatListed(listing.listed, now) }}</span>
        <span v-if="sellers" class="account" :title="listing.seller ?? ''">{{ listing.seller ?? "" }}</span>
        <span class="seller" :class="sellerState(listing)">{{ sellerState(listing) }}</span>
      </li>
    </ol>
    <MarketLine v-if="check.market && !check.currency" :help="check.market" class="market" />
  </section>
</template>

<style scoped>
.summary {
  margin: 0 0 var(--s2);
  color: var(--text-2);
  font-size: var(--text-sm);
}

.exchange {
  margin-bottom: var(--s2);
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

.rows.sellers li {
  grid-template-columns: 1fr auto auto minmax(0, 110px) 56px;
}

.account {
  overflow: hidden;
  color: var(--text-3);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.first .account {
  color: var(--ink-2);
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

.seller.online,
.seller.instant {
  color: var(--ok);
}

.first .seller,
.first .seller.online,
.first .seller.instant {
  color: var(--ink-2);
}
</style>
