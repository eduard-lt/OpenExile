<script setup lang="ts">
import { count, each, name, source, total, type RewardPrices } from "./rewards.ts";

// The Runeshape reward prices in the overlay: the menu's lines in the same order, each
// with its total value, the most valuable as a label. Read-only; the player picks in the
// game.
defineProps<{ prices: RewardPrices }>();
const now = Date.now();
</script>

<template>
  <section class="reward-list" aria-label="Runeshape reward prices">
    <ol class="rows">
      <li v-for="(reward, index) in prices.rewards" :key="index" :class="{ best: reward.best, none: reward.total == null }">
        <img v-if="reward.icon" :src="reward.icon" alt="" class="icon" />
        <span v-else class="icon" aria-hidden="true"></span>
        <span class="name"><span class="count">{{ count(reward) }}</span> {{ name(reward) }}</span>
        <span class="each">{{ each(reward, prices) }}</span>
        <span class="total">{{ total(reward, prices) }}</span>
      </li>
    </ol>
    <p v-if="prices.note" class="note">{{ prices.note }}</p>
    <p v-if="source(prices, now)" class="source">{{ source(prices, now) }}. Press the key again after the menu changes.</p>
  </section>
</template>

<style scoped>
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
