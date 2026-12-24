<script setup lang="ts">
// Which three Emotions put a passive on an amulet, found by its name or by what it should do,
// cheapest first.
import { computed, onMounted, ref, shallowRef } from "vue";
import FilterField from "../../ui/FilterField.vue";
import Group from "../../ui/Group.vue";
import MechanicArt from "../MechanicArt.vue";
import { costOf, emotion, findPassives, IDEAS, type Passive, type Prices } from "./emotions.ts";

const props = defineProps<{ prices: Prices; show: (price: number | undefined) => string }>();
const STEP = 6;

const passives = shallowRef<Passive[]>([]);
onMounted(async () => {
  // Loaded only here: nobody else needs the thousand passives.
  passives.value = (await import("./instil.json")).default.passives as Passive[];
});

const query = ref("");
const shown = ref(STEP);
function search(text: string) {
  query.value = text;
  shown.value = STEP;
}
const found = computed(() => findPassives(passives.value, query.value, props.prices));
</script>

<template>
  <Group id="amulet-finder" title="Put a passive on an amulet">
    <FilterField class="field" :model-value="query" label="Find a passive" placeholder="Name, or what it should do" @update:model-value="search" />
    <div class="chips" role="group" aria-label="Ideas">
      <button v-for="idea in IDEAS" :key="idea.name" type="button" :aria-pressed="query === idea.query" @click="search(query === idea.query ? '' : idea.query)">
        {{ idea.name }}
      </button>
    </div>
    <template v-if="query.trim()">
      <p class="count" role="status">{{ found.length ? `${found.length} found, best match first, then cheapest` : "Nothing found. Try one word of what it does." }}</p>
      <ul>
        <li v-for="[name, recipe, effect] in found.slice(0, shown)" :key="recipe">
          <div class="words"><strong>{{ name }}</strong><span>{{ effect }}</span></div>
          <ol :aria-label="`Emotions for ${name}, in order`">
            <li v-for="(letter, i) in recipe" :key="i" :title="emotion(letter).name">
              <MechanicArt name="drop" :size="16" :class="{ strong: letter > 'j' }" />{{ emotion(letter).short }}
            </li>
          </ol>
          <b>{{ show(costOf(recipe, prices)) }}</b>
        </li>
      </ul>
      <button v-if="found.length > shown" type="button" class="btn btn-sm" @click="shown += STEP * 2">Show more</button>
    </template>
    <p class="foot">At the Withered Willow, in this order.</p>
  </Group>
</template>

<style scoped>
.field {
  max-width: 420px;
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s2);
  margin-top: var(--s3);
}

.chips button {
  min-height: 28px;
  padding: 0 var(--s3);
  border: 1px solid var(--grain-strong);
  border-radius: 14px;
  background: var(--wood-3);
  color: var(--text);
  font: inherit;
  font-size: var(--text-sm);
  cursor: pointer;
}

.chips button:hover {
  border-color: var(--text-3);
  background: var(--wood-4);
}

.chips button[aria-pressed="true"] {
  border-color: var(--label-edge);
  background: var(--label);
  color: var(--ink);
  font-weight: 600;
}

.count {
  margin: var(--s3) 0 var(--s1);
  color: var(--text-3);
  font-size: var(--text-xs);
}

ul,
ol {
  margin: 0;
  padding: 0;
  list-style: none;
}

ul {
  margin-bottom: var(--s3);
}

ul > li {
  display: grid;
  grid-template-columns: 1fr auto 72px;
  align-items: center;
  gap: var(--s2) var(--s4);
  padding: var(--s2) 0;
  border-top: 1px solid var(--grain);
}

.words {
  display: grid;
}

.words span {
  color: var(--text-2);
  font-size: var(--text-xs);
}

strong,
b {
  font-weight: 600;
}

b {
  text-align: right;
}

ol {
  display: grid;
  grid-template-columns: repeat(3, 96px);
  gap: 6px;
}

ol li {
  display: flex;
  align-items: center;
  gap: 5px;
  min-height: 26px;
  padding: 0 6px;
  border-radius: var(--radius-sm);
  background: var(--wood-3);
  font-size: var(--text-xs);
}

ol .art {
  color: var(--mechanic);
}

ol .strong {
  color: var(--rarity-unique);
}

.foot {
  margin: var(--s3) 0 var(--s2);
  color: var(--text-3);
  font-size: var(--text-xs);
}

@container mechanic (max-width: 639px) {
  ul > li {
    grid-template-columns: 1fr auto;
  }

  .words {
    grid-column: 1 / -1;
  }
}
</style>
