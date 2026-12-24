<script setup lang="ts">
// Trial of Chaos: tick your build, click the three penalties on offer, and see which hurts you
// least. "I took it" counts the round and remembers it, so later choices weigh it in.
import { computed, ref, watch } from "vue";
import Group from "../../ui/Group.vue";
import Notice from "../../ui/Notice.vue";
import { build } from "../build.ts";
import BuildChips from "../BuildChips.vue";
import { CHAOS_TRAITS, isBossRound, penalty, PENALTIES, ROMAN, stepNow, weigh } from "./chaos.ts";
import { OFFER, rank, toggleOffer } from "./choice.ts";
import ChoiceLanes from "./ChoiceLanes.vue";
import OfferCards from "./OfferCards.vue";
import { penaltyOffer as offer, taken } from "./run.ts";
import TrialArt from "./TrialArt.vue";

const verdicts = computed(() => PENALTIES.map((each) => weigh(each, build.value, taken.value)));
const onOffer = computed(() => rank(verdicts.value.filter(({ choice }) => offer.value.includes(choice.id))));
const allBad = computed(() => onOffer.value.length === OFFER && onOffer.value.every(({ lane }) => lane === "bad"));
const round = computed(() => taken.value.length + 1);

/** "II" and up, on a penalty that was taken before. */
const steps = computed(() => {
  const shown: Record<string, string> = {};
  for (const id of taken.value) {
    const again = penalty(id)!;
    if (again.steps > 1) shown[id] = ROMAN[stepNow(again, taken.value) - 1]!;
  }
  return shown;
});
const run = computed(() =>
  [...new Set(taken.value)].map((id) => {
    const each = penalty(id)!;
    const times = Math.min(each.steps, taken.value.filter((other) => other === id).length);
    return { ...each, step: each.steps > 1 ? ROMAN[times - 1] : "" };
  }),
);

const cards = ref<HTMLElement>();
// The list is long: with three picked, bring the answer back into view.
watch(() => offer.value.length, (now) => {
  if (now === OFFER) cards.value?.scrollIntoView({ block: "nearest" });
}, { flush: "post" });

function take(id: string) {
  taken.value = [...taken.value, id];
  offer.value = [];
}
function newRun() {
  taken.value = [];
  offer.value = [];
}
</script>

<template>
  <Group id="chaos-penalties" title="Which penalty to take">
    <template #help>Tick your build, then click the three on offer.</template>
    <BuildChips :traits="CHAOS_TRAITS" />

    <div class="run">
      <p class="round"><strong>Round {{ round }}</strong><span v-if="isBossRound(round)">Boss round</span></p>
      <ul v-if="run.length" aria-label="Taken this run">
        <li v-for="each in run" :key="each.id" :title="each.effect"><TrialArt :name="each.art" :size="18" />{{ each.name }} {{ each.step }}</li>
      </ul>
      <div v-if="taken.length" class="buttons">
        <button type="button" class="btn btn-sm" @click="taken = taken.slice(0, -1)">Undo</button>
        <button type="button" class="btn btn-sm" @click="newRun">New run</button>
      </div>
    </div>

    <div ref="cards" class="cards">
      <OfferCards :verdicts="onOffer" :steps="steps" can-take @remove="offer = toggleOffer(offer, $event)" @take="take" />
      <Notice v-if="allBad" tone="warn">All three hurt you. You can still leave with your loot.</Notice>
    </div>
    <ChoiceLanes id="penalties" find="Find a penalty" :verdicts="verdicts" :offer="offer" :steps="steps" @pick="offer = toggleOffer(offer, $event)" />
  </Group>
</template>

<style scoped>
.run {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s2) var(--s3);
  align-items: center;
  min-height: 28px;
  margin: var(--s4) 0 var(--s3);
}

.round {
  display: flex;
  gap: var(--s3);
  margin: 0;
}

.round strong,
.round span {
  font-weight: 600;
}

.round span {
  color: var(--warn);
}

ul {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

li {
  display: flex;
  gap: 6px;
  align-items: center;
  padding: 4px 9px 4px 6px;
  border-radius: var(--radius-sm);
  background: var(--wood-3);
  font-size: var(--text-xs);
}

li svg {
  color: var(--text-2);
}

.buttons {
  display: flex;
  gap: 6px;
  margin-left: auto;
}

.cards {
  display: grid;
  gap: var(--s2);
  scroll-margin: var(--s4);
}

@container mechanic (max-width: 639px) {
  ul {
    flex-basis: 100%;
    order: 1;
  }
}
</style>
