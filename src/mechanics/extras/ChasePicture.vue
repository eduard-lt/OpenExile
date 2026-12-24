<script setup lang="ts">
// The chase of an Azmeri Spirit: through the packs, then onto a Rare, with the extra loot
// growing under it. The bars show the idea; the game gives no numbers for them.
import { computed, ref } from "vue";
import Group from "../../ui/Group.vue";
import Icon from "../../ui/Icon.vue";
import Segments from "../trials/Segments.vue";
import { CHASES, chaseStops, type Chase } from "./boards.ts";
import ExtraArt from "./ExtraArt.vue";

const VIEWS: { id: Chase; name: string }[] = [
  { id: "good", name: "Good chase" },
  { id: "mistake", name: "Common mistake" },
];
const chase = ref<Chase>("good");
const stops = computed(() => chaseStops(chase.value));
</script>

<template>
  <Group id="azmeri-chase" title="The chase">
    <Segments v-model="chase" :options="VIEWS" label="Which chase" />
    <ol>
      <li v-for="(stop, i) in stops" :key="i" :class="{ missed: stop.missed, joined: stop.joined }">
        <span class="stop">
          <ExtraArt :name="stop.art" :size="40" />
          <Icon v-if="stop.mark === 'killed'" name="check" class="mark" />
          <span v-else-if="stop.mark" class="mark alive" aria-hidden="true">!</span>
        </span>
        <strong>{{ stop.name }}</strong>
        <span class="todo">{{ stop.todo }}</span>
        <span class="loot" aria-hidden="true"><i :style="{ height: `${stop.loot}%` }" /></span>
      </li>
    </ol>
    <div class="words" aria-live="polite">
      <span class="legend">Bars: extra loot</span>
      <strong>{{ CHASES[chase].title }}</strong>
      <p>{{ CHASES[chase].why }}</p>
    </div>
  </Group>
</template>

<style scoped>
ol {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  margin: 14px 0 0;
  padding: 0;
  border-bottom: 1px solid var(--grain-strong);
  list-style: none;
}

li {
  position: relative;
  display: grid;
  justify-items: center;
  text-align: center;
}

/* From the middle of the stop before to the middle of this one, behind both. */
li + li::before {
  position: absolute;
  top: 33px;
  right: calc(50% + 38px);
  width: calc(100% - 76px);
  height: 2px;
  background: var(--grain-strong);
  content: "";
}

li.joined::before {
  background: var(--mechanic);
}

.stop {
  position: relative;
  display: grid;
  place-items: center;
  width: 68px;
  height: 68px;
  margin-bottom: 6px;
  border: 1px solid var(--mechanic);
  border-radius: 50%;
  background: color-mix(in srgb, var(--mechanic) 15%, transparent);
  color: var(--mechanic);
}

.missed .stop {
  border: 1px dashed var(--grain-strong);
  background: none;
  color: var(--text-3);
}

.mark {
  position: absolute;
  top: 0;
  right: -2px;
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  padding: 3px;
  border-radius: 50%;
  background: var(--ok);
  color: var(--wood-0);
}

.alive {
  background: var(--avoid);
  font-size: var(--text-sm);
  font-weight: 700;
}

strong {
  font-weight: 600;
}

.missed strong {
  color: var(--text-3);
}

.todo {
  color: var(--text-2);
  font-size: var(--text-xs);
}

.loot {
  display: flex;
  align-items: flex-end;
  width: 60%;
  height: 88px;
  margin-top: 10px;
}

.loot i {
  width: 100%;
  border-radius: 3px 3px 0 0;
  background: color-mix(in srgb, var(--mechanic) 40%, transparent);
  transition: height var(--medium) var(--ease);
}

li:last-child .loot i {
  background: var(--mechanic);
}

.words {
  position: relative;
  margin: var(--s3) 0 var(--s2);
}

.legend {
  float: right;
  color: var(--text-3);
  font-size: var(--text-xs);
}

p {
  margin: 0;
  color: var(--text-2);
  font-size: var(--text-sm);
}

@container mechanic (max-width: 639px) {
  .stop {
    width: 52px;
    height: 52px;
  }

  .stop :deep(.art) {
    width: 32px;
    height: 32px;
  }

  li + li::before {
    top: 25px;
    right: calc(50% + 29px);
    width: calc(100% - 58px);
  }
}
</style>
