<script setup lang="ts">
import { computed } from "vue";
import { changes, inUnit, price, type Help } from "./trade-helper.ts";

// poe2scout's market price for one item, in the overlay: under the price check's listings
// and on the whisper card. Read-only. The verdict only describes; the player decides.
const props = defineProps<{ help: Help }>();
const moves = computed(() => changes(props.help));
const exact = computed(() => {
  const shown = price(props.help.market, props.help);
  const base = inUnit(props.help.market, props.help.unit);
  return shown === base ? "" : base;
});
const tones = { under: "warn", fair: "ok", over: "plain" } as const;
</script>

<template>
  <section class="market" aria-label="Market price">
    <div class="line">
      <img v-if="help.icon" :src="help.icon" alt="" class="icon" />
      <span class="label">Market</span>
      <span class="price">{{ help.market == null ? "no price" : price(help.market, help) }}</span>
      <span v-if="exact" class="exact">{{ exact }}</span>
      <span v-for="move in moves" :key="move.text" class="change" :class="move.tone">{{ move.text }}</span>
      <span v-if="help.listed != null" class="listed">{{ help.listed.toLocaleString("en-US") }} listed</span>
    </div>
    <p v-if="help.verdict" class="verdict" :class="tones[help.verdict.tone]">{{ help.verdict.text }}</p>
    <p v-if="help.note" class="note">{{ help.note }}</p>
  </section>
</template>

<style scoped>
.line {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s1) var(--s3);
  align-items: center;
  font-size: var(--text-sm);
}

.icon {
  width: 24px;
  height: 24px;
  object-fit: contain;
}

.label {
  color: var(--text-3);
}

.price {
  color: var(--text);
  font-size: var(--text-md);
  font-weight: 600;
}

.change.up {
  color: var(--ok);
}

.change.down {
  color: var(--avoid);
}

.change.flat,
.exact,
.listed {
  color: var(--text-3);
}

.verdict,
.note {
  margin: var(--s1) 0 0;
  font-size: var(--text-sm);
}

.verdict.warn {
  color: var(--warn);
  font-weight: 600;
}

.verdict.ok {
  color: var(--ok);
}

.verdict.plain,
.note {
  color: var(--text-2);
}
</style>
