<script setup lang="ts">
// "Use, sell or corrupt?": where the Essence is and how good it is give one answer.
import { ref } from "vue";
import Group from "../../ui/Group.vue";
import Icon from "../../ui/Icon.vue";
import Segments from "../trials/Segments.vue";
import { ADVICE, FOUND, PLACES, VAAL, type Found, type Place } from "./essences.ts";
import ExtraArt from "./ExtraArt.vue";

const place = ref<Place>("crystal");
const found = ref<Found>("low");
</script>

<template>
  <Group id="essence-advice" title="Use, sell or corrupt?">
    <Segments v-model="place" :options="PLACES" label="Where is the Essence?" />
    <h3 id="essence-found">{{ place === "crystal" ? "What does the crystal show?" : "Which one do you have?" }}</h3>
    <div class="ask">
      <div class="found" role="group" aria-labelledby="essence-found">
        <button
          v-for="option in FOUND"
          :key="option.id"
          type="button"
          :aria-pressed="found === option.id"
          :title="option.detail"
          @click="found = option.id"
        >
          <ExtraArt :name="option.art" :size="36" />{{ option.name }}
        </button>
      </div>
      <div class="answer" aria-live="polite">
        <ExtraArt :name="ADVICE[place][found].art" :size="48" />
        <div>
          <strong>{{ ADVICE[place][found].title }}</strong>
          <p>{{ ADVICE[place][found].why }}</p>
          <p v-if="ADVICE[place][found].item" class="change">
            <span :class="ADVICE[place][found].item">{{ ADVICE[place][found].item === "magic" ? "Magic item" : "Rare item" }}</span>
            <Icon name="right" />
            <span class="rare">{{ ADVICE[place][found].item === "magic" ? "Rare, +1 modifier" : "One modifier swapped" }}</span>
          </p>
        </div>
      </div>
    </div>

    <template v-if="place === 'crystal'">
      <h3>What a Vaal Orb does to the monster</h3>
      <div class="bar" aria-hidden="true">
        <span v-for="way in VAAL" :key="way.name" :class="way.tone" :style="{ flexGrow: way.share }">{{ way.share > 9 ? `${way.share}%` : "" }}</span>
      </div>
      <ul>
        <li v-for="way in VAAL" :key="way.name"><ExtraArt :name="way.art" :size="20" :class="way.tone" />{{ way.name }}, {{ way.share }}%</li>
      </ul>
    </template>
  </Group>
</template>

<style scoped>
h3 {
  margin: 14px 0 var(--s2);
  font-size: var(--text-md);
  font-weight: 600;
}

.ask {
  display: grid;
  gap: var(--s3) 20px;
  margin-bottom: var(--s2);
}

.found {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--s2);
}

.found button {
  display: grid;
  gap: 6px;
  align-content: start;
  justify-items: center;
  min-height: 96px;
  padding: 10px var(--s1) var(--s1);
  border: 1px solid var(--grain-strong);
  border-radius: var(--radius);
  background: var(--wood-3);
  color: var(--text);
  font: inherit;
  font-size: var(--text-sm);
  font-weight: 600;
  line-height: 1.35;
  cursor: pointer;
}

.found svg {
  color: var(--mechanic);
}

.found button:hover {
  border-color: var(--text-3);
  background: var(--wood-4);
}

.found button[aria-pressed="true"] {
  border-color: var(--label-edge);
  background: var(--label);
  color: var(--ink);
}

.found button[aria-pressed="true"] svg {
  color: var(--ink);
}

.answer {
  display: flex;
  gap: var(--s4);
  align-items: center;
  min-height: 96px;
  padding: var(--s2) var(--s4);
  border: 1px solid var(--grain);
  border-radius: var(--radius);
  background: var(--wood-1);
}

.answer strong {
  font-size: var(--text-lg);
  font-weight: 600;
}

p {
  margin: 0;
  color: var(--text-2);
  font-size: var(--text-sm);
}

.change {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s1) var(--s2);
  align-items: center;
  margin-top: 6px;
}

.change span {
  padding: 1px 10px;
  border: 1px solid currentColor;
  border-radius: 4px;
  font-size: var(--text-xs);
}

.magic {
  color: var(--rarity-magic);
}

.rare {
  color: var(--rarity-rare);
}

.bar {
  display: flex;
  gap: 2px;
}

.bar span {
  flex: 0 1 3px;
  height: 22px;
  border-radius: 3px;
  background: var(--text-3);
  color: var(--wood-0);
  font-size: var(--text-xs);
  font-weight: 600;
  line-height: 22px;
  text-align: center;
}

.bar .good {
  background: var(--ok);
}

.bar .bad {
  background: var(--avoid);
}

ul {
  display: grid;
  gap: var(--s2);
  margin: 10px 0 var(--s2);
  padding: 0;
  color: var(--text-2);
  font-size: var(--text-sm);
  list-style: none;
}

li {
  display: flex;
  gap: var(--s2);
  align-items: center;
}

li .good {
  color: var(--ok);
}

li .bad {
  color: var(--avoid);
}

@container mechanic (min-width: 640px) {
  .ask {
    grid-template-columns: minmax(0, 44fr) minmax(0, 54fr);
  }

  ul {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
  }
}
</style>
