<script setup lang="ts">
// Trial of the Sekhemas: compare the afflictions on the next rooms, by build, by the boons in
// hand and by how much of the run is left. Below it, which boon undoes which affliction.
import { computed, ref, watch } from "vue";
import Group from "../../ui/Group.vue";
import { build } from "../build.ts";
import BuildChips from "../BuildChips.vue";
import { AFFLICTIONS, BOONS, cureFor, SEKHEMAS_TRAITS, weighAffliction, type Boon } from "./afflictions.ts";
import { OFFER, rank, toggleOffer } from "./choice.ts";
import ChoiceLanes from "./ChoiceLanes.vue";
import OfferCards from "./OfferCards.vue";
import { afflictionOffer as offer, boons, late } from "./run.ts";
import Segments from "./Segments.vue";
import TrialArt from "./TrialArt.vue";

const WHEN = [
  { id: "early", name: "Early in the run" },
  { id: "late", name: "Last rooms" },
] as const;
const when = computed({ get: () => (late.value ? "late" : "early"), set: (now: "early" | "late") => (late.value = now === "late") });

const verdicts = computed(() => AFFLICTIONS.map((each) => weighAffliction(each, build.value, boons.value, late.value)));
const onOffer = computed(() => rank(verdicts.value.filter(({ choice }) => offer.value.includes(choice.id))));
/** Names the boon that would undo it, while it still hurts. */
const hints = computed(() => {
  const shown: Record<string, string> = {};
  for (const { choice, lane } of onOffer.value) {
    const cure = cureFor(choice);
    if (cure && lane !== "good") shown[choice.id] = `${cure.name} undoes it.`;
  }
  return shown;
});

const cards = ref<HTMLElement>();
watch(() => offer.value.length, (now) => {
  if (now === OFFER) cards.value?.scrollIntoView({ block: "nearest" });
}, { flush: "post" });

const nameOf = (id: string) => AFFLICTIONS.find((each) => each.id === id)!.name;
function undone(boon: Boon): string {
  if (boon.undoes === "next") return "the next one, once";
  if (boon.undoes === "minor") return "every new minor one";
  return boon.id === "all-seeing-eye" ? "every Smoke, Veiled Sight" : boon.undoes.map(nameOf).join(", ");
}
function toggleBoon(id: string) {
  boons.value = boons.value.includes(id) ? boons.value.filter((each) => each !== id) : [...boons.value, id];
}
</script>

<template>
  <Group id="sekhemas-afflictions" title="Which affliction to take">
    <template #help>Click the ones on your next rooms. The least harmful comes first.</template>
    <BuildChips :traits="SEKHEMAS_TRAITS" />
    <div class="when"><Segments v-model="when" :options="WHEN" label="How far you are" /></div>
    <div ref="cards" class="cards">
      <OfferCards :verdicts="onOffer" :hints="hints" @remove="offer = toggleOffer(offer, $event)" />
    </div>
    <button v-if="offer.length" type="button" class="btn btn-sm next" @click="offer = []">Next rooms</button>
    <ChoiceLanes id="afflictions" find="Find an affliction" :verdicts="verdicts" :offer="offer" @pick="offer = toggleOffer(offer, $event)" />
  </Group>

  <Group id="sekhemas-boons" title="Boons that undo an affliction">
    <template #help>Click the ones you have. The list above follows.</template>
    <ul>
      <li v-for="boon in BOONS" :key="boon.id">
        <button type="button" :aria-pressed="boons.includes(boon.id)" :title="boon.effect" @click="toggleBoon(boon.id)">
          <TrialArt :name="boon.art" :size="26" />
          <strong>{{ boon.name }}</strong>
          <span>undoes {{ undone(boon) }}</span>
        </button>
      </li>
    </ul>
  </Group>
</template>

<style scoped>
.when {
  margin: var(--s3) 0;
}

.cards {
  scroll-margin: var(--s4);
}

.next {
  margin-top: var(--s2);
}

ul {
  display: grid;
  gap: var(--s2);
  margin: 0 0 var(--s2);
  padding: 0;
  list-style: none;
}

li button {
  display: grid;
  grid-template-columns: 26px minmax(0, 1fr);
  gap: 0 10px;
  align-items: center;
  width: 100%;
  height: 100%;
  padding: 7px 10px;
  border: 1px solid var(--grain-strong);
  border-radius: var(--radius-sm);
  background: var(--wood-3);
  color: var(--text);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

li button:hover {
  border-color: var(--text-3);
  background: var(--wood-4);
}

li svg {
  grid-row: span 2;
}

strong {
  font-size: var(--text-sm);
  font-weight: 600;
}

li span {
  color: var(--text-2);
  font-size: var(--text-xs);
}

li button[aria-pressed="true"] {
  border-color: var(--label-edge);
  background: var(--label);
  color: var(--ink);
}

li button[aria-pressed="true"] span {
  color: var(--ink-2);
}

@container mechanic (min-width: 640px) {
  ul {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
