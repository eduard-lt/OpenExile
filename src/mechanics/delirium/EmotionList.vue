<script setup lang="ts">
// Every Liquid Emotion: what it does where the player wants to use it, what it costs today, and
// whether three of them are worth more as one of the next.
import { computed, ref } from "vue";
import Group from "../../ui/Group.vue";
import MechanicArt from "../MechanicArt.vue";
import Segments from "../trials/Segments.vue";
import { effectOf, EMOTIONS, POTENT, upgrade, type Prices, type Use } from "./emotions.ts";

const props = defineProps<{ prices: Prices; state: "loading" | "ready" | "failed"; show: (price: number | undefined) => string }>();
const emit = defineEmits<{ retry: [] }>();

const USES: { id: Use; name: string }[] = [
  { id: "waystone", name: "Waystone" },
  { id: "ruby", name: "Ruby" },
  { id: "sapphire", name: "Sapphire" },
  { id: "emerald", name: "Emerald" },
];
const use = ref<Use>("waystone");
const VERDICTS = { reforge: "Reforge", sell: "Sell", even: "Same" };

const rows = computed(() =>
  EMOTIONS.map((one, i) => {
    const up = upgrade(i, props.prices);
    return {
      ...one,
      price: props.show(props.prices.get(one.name)),
      verdict: up?.verdict,
      next: up && `${EMOTIONS[i + 1].short}: ${up.gain === 0 ? "equal" : `${Math.abs(up.gain)}% ${up.gain > 0 ? "more" : "less"}`}`,
    };
  }),
);
</script>

<template>
  <Group id="emotions" title="Liquid Emotions">
    <div class="use"><span>Use it on</span><Segments v-model="use" :options="USES" label="Use it on" /></div>
    <p v-if="state === 'loading'" class="muted">Loading today's prices…</p>
    <p v-else-if="state === 'failed'" class="muted">
      No prices right now. <button type="button" class="inline-link" @click="emit('retry')">Try again</button>
    </p>
    <table>
      <thead>
        <tr>
          <th scope="col">Emotion</th>
          <th scope="col">{{ use === "waystone" ? "On the map" : "On the jewel" }}</th>
          <th scope="col" class="price">Price</th>
          <th scope="col" class="three">Three into the next</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="one in rows" :key="one.letter">
          <th scope="row"><MechanicArt name="drop" :size="24" />{{ one.short }}</th>
          <td class="effect"><b v-if="use === 'waystone'">{{ one.delirious }}% Delirious</b> {{ use !== "waystone" || one.map ? effectOf(one, use) : "" }}</td>
          <td class="price">{{ one.price }}</td>
          <td class="three"><template v-if="one.verdict"><b :class="one.verdict">{{ VERDICTS[one.verdict] }}</b> {{ one.next }}</template></td>
        </tr>
      </tbody>
      <tbody>
        <tr><th scope="colgroup" colspan="4" class="potent">Potent: rare drops from Uniques in the fog</th></tr>
        <tr v-for="one in POTENT" :key="one.letter">
          <th scope="row"><MechanicArt name="drop" :size="24" class="strong" />{{ one.short }}</th>
          <td class="effect"><b v-if="use === 'waystone'">{{ one.delirious }}% Delirious</b> {{ use === "waystone" ? `From ${one.from}` : effectOf(one, use) }}</td>
          <td class="price">{{ show(prices.get(one.name)) }}</td>
          <td class="three" />
        </tr>
      </tbody>
    </table>
    <p class="foot">On a jewel it replaces a random modifier. Ancient Emotions are for Time-Lost Jewels.</p>
  </Group>
</template>

<style scoped>
.use {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--s2) var(--s3);
}

.use > span {
  color: var(--text-2);
  font-size: var(--text-sm);
}

table {
  width: 100%;
  margin-top: var(--s3);
  border-collapse: collapse;
}

thead th {
  padding: 0 var(--s4) var(--s1) 0;
  color: var(--text-3);
  font-size: var(--text-xs);
  font-weight: 400;
}

th {
  text-align: left;
}

tbody tr {
  border-bottom: 1px solid var(--grain);
}

tbody :is(th, td) {
  padding: 7px var(--s4) 7px 0;
}

tbody th {
  font-weight: 600;
}

tbody th .art {
  margin-right: 10px;
  color: var(--mechanic);
  vertical-align: middle;
}

tbody th .strong {
  color: var(--rarity-unique);
}

.effect,
.three {
  color: var(--text-2);
  font-size: var(--text-sm);
}

.effect b {
  margin-right: var(--s2);
  color: var(--text);
  font-weight: 400;
}

.price {
  text-align: right;
  white-space: nowrap;
}

td.price {
  font-weight: 600;
}

.three {
  width: 200px;
  white-space: nowrap;
}

.three b {
  display: inline-block;
  min-width: 62px;
  color: var(--text);
  font-weight: 600;
}

.three .reforge {
  color: var(--ok);
}

.three .even {
  color: var(--text-2);
  font-weight: 400;
}

tbody .potent {
  padding-top: var(--s4);
}

.foot {
  margin: var(--s3) 0 var(--s2);
  color: var(--text-3);
  font-size: var(--text-xs);
}

@container mechanic (max-width: 639px) {
  thead {
    display: none;
  }

  tbody tr {
    display: grid;
    grid-template-columns: 1fr auto;
    padding: 6px 0;
  }

  tbody :is(th, td) {
    padding: 0;
  }

  .effect {
    grid-row: 2;
    padding-left: 34px;
  }

  .three {
    grid-column: 2;
    width: auto;
    font-size: var(--text-xs);
    text-align: right;
  }

  .three b {
    min-width: 0;
  }

  tbody .potent {
    grid-column: 1 / -1;
    padding-top: var(--s3);
  }
}
</style>
