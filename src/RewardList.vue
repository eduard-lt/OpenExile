<script setup lang="ts">
import { computed } from "vue";
import { count, each, name, source, total, type RewardPrices } from "./rewards.ts";

// The Runeshape reward prices in the overlay, in the menu's order, the most valuable as an
// ivory label. Read-only; the player picks in the game.
//
// `aligned` (owner, 2026-12-17; "still looks ugly", 2026-12-19): no panel, just one price
// tag per menu line, right of the line and centred on it, with a notch pointing at it.
// The menu already names each reward, so a tag shows only the value and, for stacks, the
// price of one ("3 × 0.79 ex").
const props = defineProps<{ prices: RewardPrices; aligned?: boolean }>();
const now = Date.now();

/** Height of one tag in CSS pixels, from the distance between the menu's lines so the tags
 * look in proportion to the game's rows at any resolution; tags are centred on their
 * line. */
const tag = computed(() => {
  const ratio = window.devicePixelRatio || 1;
  const rows = props.prices.rows;
  const gaps = rows.slice(1).map((row, i) => (row - rows[i]) / ratio).filter((gap) => gap > 0);
  const pitch = gaps.length ? Math.min(...gaps) : 60;
  return Math.round(Math.min(52, Math.max(28, pitch * 0.5)));
});
/** Each tag's top in CSS pixels from the window's top. `rows` are physical pixels from
 * the window's top to each line's middle; the device pixel ratio includes the overlay's
 * zoom. Tags never overlap: one too close to the tag above moves down. */
const tops = computed(() => {
  const ratio = window.devicePixelRatio || 1;
  const placed: number[] = [];
  for (const row of props.prices.rows) {
    const wanted = Math.max(0, row / ratio - tag.value / 2);
    const below = placed.length ? placed[placed.length - 1] + tag.value + 2 : 0;
    placed.push(Math.max(wanted, below));
  }
  return placed;
});
const height = computed(() => (tops.value.length ? Math.max(...tops.value) + tag.value : 0));
const caption = computed(
  () => props.prices.note ?? (source(props.prices, now).replace("Prices: poe2scout,", "poe2scout ·") || "No prices"),
);
</script>

<template>
  <section
    v-if="aligned"
    class="tags"
    aria-label="Runeshape reward prices"
    :style="{ height: `${height + 28}px`, '--tag': `${tag}px` }"
  >
    <div
      v-for="(reward, index) in prices.rewards"
      :key="index"
      class="tag"
      :class="{ best: reward.best, none: reward.total == null && !reward.tradeLabel?.match(/^\d/) }"
      :style="{ top: `${tops[index]}px` }"
    >
      <span class="value">{{ total(reward, prices) }}</span>
      <span v-if="reward.best" class="mark">best</span>
      <span v-else-if="each(reward, prices)" class="stack">{{ each(reward, prices) }}</span>
    </div>
    <p class="caption" :style="{ top: `${height + 6}px` }">{{ caption }}</p>
  </section>

  <section v-else class="reward-list" aria-label="Runeshape reward prices">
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
/* ---- Price tags beside the menu ---- */
.tags {
  --tag-ground: rgba(15, 12, 10, 0.95);
  position: relative;
  /* Room for the notch. */
  margin-left: 8px;
}

.tag {
  position: absolute;
  right: 0;
  left: 0;
  height: var(--tag);
  display: flex;
  gap: var(--s2);
  align-items: center;
  padding: 0 var(--s3);
  border: 1px solid var(--grain-strong);
  border-left-width: 0;
  border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
  background: var(--tag-ground);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.5);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

/* The notch, pointing left at the menu line: an outline, then the fill. */
.tag::before,
.tag::after {
  content: "";
  position: absolute;
  top: -1px;
  width: 0;
  height: 0;
  border-style: solid;
  border-color: transparent;
}

.tag::before {
  left: -9px;
  border-width: calc(var(--tag) / 2) 9px calc(var(--tag) / 2) 0;
  border-right-color: var(--grain-strong);
}

.tag::after {
  left: -8px;
  border-width: calc(var(--tag) / 2) 8px calc(var(--tag) / 2) 0;
  border-right-color: var(--tag-ground);
}

.value {
  font-size: calc(var(--tag) * 0.46);
  font-weight: 650;
}

.stack,
.mark {
  margin-left: auto;
  font-size: var(--text-xs);
}

.stack {
  color: var(--text-3);
}

.mark {
  color: var(--ink-2);
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.none .value {
  color: var(--text-3);
  font-size: var(--text-sm);
  font-weight: 400;
}

/* The one to pick: an ivory label with dark ink, as everywhere in the app. */
.tag.best {
  --tag-ground: var(--label);
  border-color: var(--label-edge);
  color: var(--ink);
}

.tag.best::before {
  border-right-color: var(--label-edge);
}

.caption {
  position: absolute;
  left: 0;
  margin: 0;
  padding: 2px var(--s2);
  border-radius: var(--radius-sm);
  background: rgba(15, 12, 10, 0.8);
  color: var(--text-3);
  font-size: var(--text-xs);
  white-space: nowrap;
}

/* ---- The list in the corner, when the menu's place is unknown ---- */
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
