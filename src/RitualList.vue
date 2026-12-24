<script setup lang="ts">
import { computed } from "vue";
import TributeReach from "./mechanics/ritual/TributeReach.vue";
import { advise, feeShare, readCuts, REROLL } from "./mechanics/ritual/spend.ts";
import { perThousand, place, tribute, unnamedText, worth, type FavourScan } from "./ritual.ts";

// The Ritual Favours reading in the overlay: the named items, most valuable first, with
// where they are on the grid. The frames over the grid itself are FavourFrames.vue.
// Read-only; the player buys, defers or rerolls in the game.
const props = defineProps<{ scan: FavourScan }>();

/** What the player ticked on the Ritual tab; read again for every reading. */
const cuts = computed(() => (void props.scan, readCuts()));
const share = computed(() => feeShare(cuts.value));
/** Buy or defer, for a hovered Favour worth having. Rerolls left are not on the picture. */
const advice = computed(() => {
  const { hovered, tribute: have, favours, highlightAbove } = props.scan;
  if (!hovered?.cost || !have) return null;
  const want = (hovered.price ?? 0) >= highlightAbove || favours.some((f) => f.watched && f.name === hovered.name);
  return want ? advise({ ...cuts.value, tribute: have, cost: hovered.cost, want, rerolls: 0, rerollCost: REROLL }) : null;
});
</script>

<template>
  <section class="ritual-list" aria-label="Ritual favours">
    <TributeReach
      v-if="scan.tribute"
      class="tribute"
      :label="`${tribute(scan.tribute)} Tribute`"
      :tribute="scan.tribute"
      :share="share"
      :cost="scan.hovered?.cost"
    />
    <p v-else-if="scan.tribute === 0" class="tribute">You have no Tribute.</p>
    <p v-if="advice" class="advice"><strong>{{ advice.title }}.</strong> {{ advice.why }}</p>
    <p v-if="scan.hovered" class="hovered">
      Under the mouse: <strong>{{ scan.hovered.name }}</strong>, {{ worth(scan.hovered.price, scan) }}<template v-if="scan.hovered.cost != null">
        for {{ tribute(scan.hovered.cost) }} Tribute ({{ perThousand(scan.hovered, scan) }})</template>.
    </p>
    <ol class="rows">
      <li
        v-for="(favour, index) in scan.favours"
        :key="index"
        :class="{ best: favour.best, valuable: favour.valuable, none: favour.price == null }"
      >
        <img v-if="favour.icon" :src="favour.icon" alt="" class="icon" />
        <span v-else class="icon" aria-hidden="true"></span>
        <span class="name"><span v-if="favour.watched" title="On your watch list">★ </span>{{ favour.name }}<span v-if="favour.unsure" class="unsure"> (or its mirror)</span></span>
        <span class="where">{{ place(favour) }}</span>
        <span class="total">{{ worth(favour.price, scan) }}</span>
      </li>
    </ol>
    <p v-if="unnamedText(scan.unnamed)" class="note-line">{{ unnamedText(scan.unnamed) }}</p>
    <p v-if="scan.note" class="note">{{ scan.note }}</p>
    <p class="note-line">Frames stay over the grid for two minutes. Press the key again after a reroll.</p>
  </section>
</template>

<style scoped>
.tribute,
.hovered {
  margin: 0 0 var(--s2);
  font-size: var(--text-sm);
}

.advice {
  margin: 0 0 var(--s2);
  padding: var(--s2) var(--s3);
  border-radius: var(--radius-sm);
  background: var(--label);
  color: var(--ink);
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

.unsure,
.where {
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

/* Worth the highlight price: an ivory label, as the best reward in the Runeshape list. */
.rows li.valuable {
  background: var(--label);
  color: var(--ink);
}

.valuable .where,
.valuable .unsure {
  color: var(--ink-2);
}

.rows li.best .name {
  font-weight: 700;
}

.note-line,
.note {
  margin: var(--s2) 0 0;
  color: var(--text-3);
  font-size: var(--text-xs);
}

.note {
  color: var(--warn);
}
</style>
