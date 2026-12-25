<script setup lang="ts">
// Where to stop spending on a Strongbox: orbs on a good one, gold on one that reopens.
import Group from "../../ui/Group.vue";
import { GILDED, reopenCosts, shortGold, VENTOR } from "./boards.ts";
import ExtraArt from "./ExtraArt.vue";

const ORDER = ["1st", "2nd", "3rd", "4th"];
const costs = reopenCosts(VENTOR);
const most = Math.max(...costs);
const gilded = reopenCosts(GILDED).map(shortGold).join(", ");
</script>

<template>
  <Group id="box-spending" title="Where to stop spending">
    <div class="columns">
      <section aria-labelledby="box-orbs">
        <h3 id="box-orbs">Six modifiers on a good box</h3>
        <div class="orbs">
          <div class="four">
            <div class="pips" aria-hidden="true"><i v-for="n in 4" :key="n"><ExtraArt name="star" :size="24" /></i></div>
            <span>Orb of Alchemy: 4 at once</span>
          </div>
          <div class="two">
            <div class="pips" aria-hidden="true"><i v-for="n in 2" :key="n"><ExtraArt name="plus" :size="24" /></i></div>
            <span>2 Exalted Orbs</span>
          </div>
        </div>
        <p>Already magic? Use a Regal Orb first, then Exalted Orbs.</p>
      </section>
      <section aria-labelledby="box-gold">
        <h3 id="box-gold">Ventor's Contraption: gold for each opening</h3>
        <ol>
          <li v-for="(gold, i) in costs" :key="gold" :class="{ stop: i > 1 }">
            <span>{{ ORDER[i] }}</span>
            <span class="track"><i :style="{ width: `${(gold / most) * 100}%` }" /><strong>{{ shortGold(gold) }}</strong></span>
          </li>
        </ol>
        <p>Gilded Contraption is cheaper: {{ gilded }}.</p>
      </section>
    </div>
  </Group>
</template>

<style scoped>
.columns {
  display: grid;
  gap: var(--s5);
  margin-bottom: var(--s2);
}

h3 {
  margin: 0 0 var(--s2);
  font-size: var(--text-md);
  font-weight: 600;
}

.orbs {
  display: flex;
  gap: 22px;
}

.orbs > div {
  flex: 4 1 0;
}

.orbs > .two {
  flex-grow: 2;
}

.pips {
  display: flex;
  gap: var(--s2);
  margin-bottom: var(--s1);
}

.pips i {
  display: grid;
  flex: 1 1 0;
  place-items: center;
  max-width: 50px;
  height: 50px;
  border: 1px solid var(--mechanic);
  border-radius: var(--radius);
  background: color-mix(in srgb, var(--mechanic) 55%, transparent);
}

.two i {
  background: color-mix(in srgb, var(--mechanic) 20%, transparent);
}

p,
.orbs span,
li > span:first-child {
  margin: var(--s2) 0 0;
  color: var(--text-2);
  font-size: var(--text-sm);
}

ol {
  display: grid;
  gap: var(--s2);
  margin: 0;
  padding: 0;
  list-style: none;
}

li {
  display: grid;
  grid-template-columns: 28px minmax(0, 1fr);
  gap: var(--s2);
  align-items: center;
}

li > span:first-child {
  margin: 0;
}

/* Room for the number after the longest bar. */
.track {
  position: relative;
  display: flex;
  gap: var(--s2);
  align-items: center;
}

.track i {
  flex: 0 1 auto;
  min-width: 4px;
  height: 18px;
  border-radius: 3px;
  background: var(--ok);
}

.stop .track i {
  background: var(--avoid);
}

.track strong {
  flex: none;
  font-size: var(--text-sm);
  font-weight: 600;
  line-height: 18px;
}

@container mechanic (min-width: 640px) {
  .columns {
    grid-template-columns: minmax(0, 46fr) minmax(0, 54fr);
  }
}
</style>
