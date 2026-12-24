<script setup lang="ts">
// Everything that can be offered, in three lanes that follow the player's build. A click puts
// one on offer. Typing narrows the list, and Enter picks the first one left.
import { computed, ref } from "vue";
import FilterField from "../../ui/FilterField.vue";
import { lanes, OFFER, type Lane, type Verdict } from "./choice.ts";
import LaneMark from "./LaneMark.vue";
import TrialArt from "./TrialArt.vue";

const props = defineProps<{
  id: string;
  /** What the filter is called. */
  find: string;
  verdicts: readonly Verdict[];
  offer: readonly string[];
  /** The step each would reach, such as "II". */
  steps?: Record<string, string>;
}>();
const emit = defineEmits<{ pick: [id: string] }>();

const LANES: { id: Lane; name: string }[] = [
  { id: "good", name: "Take" },
  { id: "fine", name: "Careful" },
  { id: "bad", name: "Avoid" },
];
const query = ref("");
const found = computed(() => {
  const words = query.value.trim().toLowerCase();
  return words ? props.verdicts.filter(({ choice }) => `${choice.name} ${choice.effect}`.toLowerCase().includes(words)) : props.verdicts;
});
const sorted = computed(() => lanes(found.value));
const full = computed(() => props.offer.length >= OFFER);

function first() {
  if (!query.value.trim()) return;
  const words = query.value.trim().toLowerCase();
  const free = found.value.filter(({ choice }) => !props.offer.includes(choice.id));
  const best = free.find(({ choice }) => choice.name.toLowerCase().includes(words)) ?? free[0];
  if (!best || full.value) return;
  emit("pick", best.choice.id);
  query.value = "";
}
</script>

<template>
  <FilterField v-model="query" class="find" :label="find" @keydown.enter="first" />
  <p v-if="!found.length" class="none">Nothing with that name.</p>
  <div v-else class="lanes">
    <section v-for="lane in LANES" v-show="sorted[lane.id].length || !query" :key="lane.id" :class="lane.id" :aria-labelledby="`${id}-${lane.id}`">
      <h3 :id="`${id}-${lane.id}`"><LaneMark :lane="lane.id" />{{ lane.name }}</h3>
      <ul>
        <li v-for="{ choice } in sorted[lane.id]" :key="choice.id">
          <button
            type="button"
            :aria-pressed="offer.includes(choice.id)"
            :disabled="full && !offer.includes(choice.id)"
            :title="choice.effect"
            @click="emit('pick', choice.id)"
          >
            <TrialArt :name="choice.art" />
            <strong>{{ [choice.name, steps?.[choice.id]].filter(Boolean).join(" ") }}</strong>
            <span>{{ choice.effect }}</span>
          </button>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.find {
  margin-top: var(--s4);
}

.none {
  margin: var(--s3) 0;
  color: var(--text-2);
}

.lanes {
  display: grid;
  gap: var(--s4) var(--s3);
  margin: var(--s3) 0 var(--s2);
}

section {
  border-top: 3px solid var(--text-2);
}

.good {
  border-color: var(--ok);
}

.bad {
  border-color: var(--avoid);
}

h3 {
  display: flex;
  gap: var(--s2);
  align-items: center;
  margin: var(--s2) 0;
  color: var(--text-2);
  font-size: var(--text-md);
  font-weight: 600;
}

.good h3 {
  color: var(--ok);
}

.bad h3 {
  color: var(--avoid);
}

ul {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

button {
  display: grid;
  grid-template-columns: 24px minmax(0, 1fr);
  gap: 0 var(--s2);
  align-items: center;
  width: 100%;
  height: 100%;
  min-height: 40px;
  padding: var(--s1) var(--s2);
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  background: var(--wood-3);
  color: var(--text);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

button:hover:enabled {
  border-color: var(--text-3);
  background: var(--wood-4);
}

button:disabled {
  cursor: default;
  opacity: 0.75;
}

button svg {
  color: var(--text-2);
}

strong {
  font-size: var(--text-sm);
  font-weight: 600;
  line-height: 1.25;
}

button span {
  display: none;
  grid-column: 2;
  color: var(--text-2);
  font-size: var(--text-xs);
  line-height: 1.3;
}

button[aria-pressed="true"] {
  border-color: var(--label-edge);
  background: var(--label);
  color: var(--ink);
}

button[aria-pressed="true"] svg {
  color: var(--ink);
}

button[aria-pressed="true"] span {
  color: var(--ink-2);
}

@container mechanic (min-width: 640px) {
  .lanes {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  ul {
    grid-template-columns: minmax(0, 1fr);
  }

  button svg {
    grid-row: span 2;
  }

  strong {
    font-size: var(--text-md);
  }

  button span {
    display: block;
  }
}
</style>
