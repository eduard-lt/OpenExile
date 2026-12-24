<script setup lang="ts">
// "Which one fits your item?": pick an item, see what each Essence is sure to add to it.
import { computed, ref } from "vue";
import Group from "../../ui/Group.vue";
import { essenceName, fitsFor, SLOTS, type Slot } from "./essences.ts";
import ExtraArt from "./ExtraArt.vue";

const slots = Object.keys(SLOTS) as Slot[];
const slot = ref<Slot>("body");
const lanes = computed(() => {
  const { magic, rare } = fitsFor(slot.value);
  return [
    { id: "magic", name: "Use on a magic item", fits: magic },
    { id: "rare", name: "Use on a rare item", fits: rare },
  ];
});
</script>

<template>
  <Group id="essence-finder" title="Which one fits your item?">
    <template #help>Pick the item. You see what each Essence is sure to add.</template>
    <div class="slots" role="group" aria-label="Your item">
      <button v-for="id in slots" :key="id" type="button" :aria-pressed="slot === id" @click="slot = id">
        <ExtraArt :name="SLOTS[id].art" />{{ SLOTS[id].name }}
      </button>
    </div>
    <div class="lanes" aria-live="polite">
      <section v-for="lane in lanes" :key="lane.id" :class="lane.id" :aria-labelledby="`essence-${lane.id}`">
        <h3 :id="`essence-${lane.id}`">{{ lane.name }}</h3>
        <p v-if="!lane.fits.length">None for this item.</p>
        <ul v-else>
          <li v-for="fit in lane.fits" :key="fit.grade + fit.essence">
            <strong>{{ fit.effect }}</strong><span>{{ essenceName(fit) }}</span>
          </li>
        </ul>
      </section>
    </div>
  </Group>
</template>

<style scoped>
.slots {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 6px;
}

button {
  display: grid;
  gap: var(--s1);
  place-items: center;
  min-height: 56px;
  padding: 6px 0;
  border: 1px solid var(--grain-strong);
  border-radius: var(--radius-sm);
  background: var(--wood-3);
  color: var(--text);
  font: inherit;
  font-size: 0.6875rem;
  cursor: pointer;
}

button svg {
  color: var(--text-2);
}

button:hover {
  border-color: var(--text-3);
  background: var(--wood-4);
}

button[aria-pressed="true"] {
  border-color: var(--label-edge);
  background: var(--label);
  color: var(--ink);
  font-weight: 600;
}

button[aria-pressed="true"] svg {
  color: var(--ink);
}

.lanes {
  display: grid;
  gap: var(--s3) 14px;
  margin: var(--s4) 0 var(--s2);
}

section {
  border-top: 3px solid currentColor;
}

.magic {
  color: var(--rarity-magic);
}

.rare {
  color: var(--rarity-rare);
}

h3 {
  margin: var(--s2) 0;
  font-size: var(--text-md);
  font-weight: 600;
}

p {
  margin: 0;
  color: var(--text-2);
}

ul {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

li {
  display: grid;
  align-content: center;
  padding: var(--s1) 10px;
  border-radius: var(--radius-sm);
  background: var(--wood-3);
  color: var(--text);
}

strong {
  font-weight: 600;
  line-height: 1.3;
}

li span {
  color: var(--text-2);
  font-size: var(--text-xs);
}

@container mechanic (min-width: 640px) {
  .slots {
    grid-template-columns: repeat(9, minmax(0, 1fr));
  }

  button {
    font-size: var(--text-xs);
  }

  .lanes {
    grid-template-columns: minmax(0, 65fr) minmax(0, 35fr);
  }

  .magic ul {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
