<script setup lang="ts">
// Which rune to pass on: tick what the build relies on, and the runes that hurt it move to
// "Keep out". The ticks last while the app is open.
import { computed } from "vue";
import Group from "../../ui/Group.vue";
import { build } from "./build.ts";
import { sortRunes, TRAITS, type BuildTrait } from "./runes.ts";

const lanes = computed(() => sortRunes(build.value));

function toggle(trait: BuildTrait) {
  build.value = build.value.includes(trait) ? build.value.filter((id) => id !== trait) : [...build.value, trait];
}
</script>

<template>
  <Group id="expedition-runes" title="Which rune to pass on">
    <template #help>Tick what fits your build. Runes that hurt it move to Keep out.</template>

    <div class="chips" role="group" aria-label="Your build">
      <button v-for="trait in TRAITS" :key="trait.id" type="button" :aria-pressed="build.includes(trait.id)" @click="toggle(trait.id)">
        {{ trait.label }}
      </button>
    </div>

    <div class="lanes">
      <section class="early" aria-labelledby="runes-early">
        <h3 id="runes-early">Blast it early</h3>
        <ul class="full">
          <li v-for="rune in lanes.early" :key="rune.name"><strong>{{ rune.name }}</strong><span>{{ rune.effect }}</span></li>
        </ul>
      </section>
      <section class="fine" aria-labelledby="runes-fine">
        <h3 id="runes-fine">Fine either way</h3>
        <ul class="short">
          <li v-for="rune in lanes.fine" :key="rune.name" :title="rune.effect">
            {{ rune.name }}<span class="visually-hidden">: {{ rune.effect }}</span>
          </li>
        </ul>
      </section>
      <section class="out" aria-labelledby="runes-out">
        <h3 id="runes-out">Keep out, or last</h3>
        <ul class="full">
          <li v-for="rune in lanes.out" :key="rune.name"><strong>{{ rune.name }}</strong><span>{{ rune.effect }}</span></li>
        </ul>
      </section>
    </div>
    <p class="careful">Dying a lot? Leave out Power and Soul first.</p>
  </Group>
</template>

<style scoped>
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s2);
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

.lanes {
  display: grid;
  gap: var(--s4) var(--s3);
  margin-top: var(--s4);
}

@container (min-width: 760px) {
  .lanes {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

section {
  border-top: 3px solid var(--text-2);
}

.early {
  border-color: var(--ok);
}

.out {
  border-color: var(--avoid);
}

h3 {
  margin: var(--s2) 0;
  color: var(--text-2);
  font-size: var(--text-md);
  font-weight: 600;
}

.early h3 {
  color: var(--ok);
}

.out h3 {
  color: var(--avoid);
}

ul {
  margin: 0;
  padding: 0;
  list-style: none;
}

li {
  border-radius: var(--radius-sm);
  background: var(--wood-3);
}

.full {
  display: grid;
  gap: 6px;
}

.full li {
  display: grid;
  grid-template-columns: 92px 1fr;
  gap: var(--s2);
  align-items: baseline;
  padding: 7px 10px;
}

.full strong {
  font-weight: 600;
}

.full span {
  color: var(--text-2);
  font-size: var(--text-xs);
}

.short {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.short li {
  padding: 4px 9px;
  font-size: var(--text-xs);
}

.careful {
  margin: var(--s4) 0 var(--s2);
  color: var(--warn);
  font-size: var(--text-sm);
}
</style>
