<script setup lang="ts">
import MarketLine from "./MarketLine.vue";
import { offer, type TradeHelp } from "./trade-helper.ts";

// The whisper card: someone wants to buy, at the price the player listed, and what the
// market says. Information only: the app never answers or invites anyone.
defineProps<{ helper: TradeHelp }>();
</script>

<template>
  <section class="helper" aria-label="Trade whisper">
    <p class="item">{{ helper.whisper.item }}</p>
    <dl class="facts">
      <dt>Offer</dt>
      <dd class="offer">{{ offer(helper.whisper) }}</dd>
      <template v-if="helper.whisper.stash">
        <dt>Stash</dt>
        <dd>{{ helper.whisper.stash }}</dd>
      </template>
    </dl>
    <MarketLine :help="helper.help" class="market" />
  </section>
</template>

<style scoped>
.item {
  margin: 0;
  padding: 3px var(--s2);
  border-radius: var(--radius-sm);
  background: var(--label);
  color: var(--ink);
  font-size: var(--text-md);
  font-weight: 600;
}

.facts {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 2px var(--s3);
  margin: var(--s2) 0 0;
  font-size: var(--text-sm);
}

.facts dt {
  color: var(--text-3);
}

.facts dd {
  margin: 0;
  color: var(--text-2);
}

.offer {
  color: var(--text);
  font-weight: 600;
}

.market {
  margin-top: var(--s2);
}
</style>
