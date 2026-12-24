<script setup lang="ts">
// "What do I do with this Wombgift?": pick the kind and what you want from it, and see if this
// one is worth growing, which passives to take and what the results are worth today.
import { computed } from "vue";
import Group from "../../ui/Group.vue";
import MechanicArt from "../MechanicArt.vue";
import { useItemPrices } from "../itemPrices.ts";
import Segments from "../trials/Segments.vue";
import { picked } from "./state.ts";
import { byPrice, LEVELS, verdict, WOMBS } from "./wombs.ts";

const womb = computed(() => WOMBS.find((one) => one.id === picked.value.womb)!);
const goal = computed(() => womb.value.goals.find((one) => one.id === picked.value.goal) ?? womb.value.goals[0]);
const answer = computed(() => verdict(goal.value, picked.value.level));
const { prices, state, load, show } = useItemPrices([/breach/i, /^currency /i]);
const makes = computed(() => byPrice(goal.value, prices.value));
const many = computed(() => makes.value.length > 8);

function choose(id: string) {
  picked.value = { ...picked.value, womb: id, goal: WOMBS.find((one) => one.id === id)!.goals[0].id };
}
</script>

<template>
  <Group id="womb-picker" title="What do I do with this Wombgift?">
    <div class="branch" role="group" aria-label="Which Wombgift?">
      <button v-for="one in WOMBS" :key="one.id" type="button" :aria-pressed="one === womb" @click="choose(one.id)">
        <MechanicArt :name="one.glyph" :size="30" />
        <strong>{{ one.name }}</strong>
        <span>{{ one.grows }}</span>
      </button>
    </div>

    <div v-if="womb.goals.length > 1" class="asks">
      <div>
        <h3 id="womb-goal">What do you want from it?</h3>
        <div class="chips" role="group" aria-labelledby="womb-goal">
          <button v-for="one in womb.goals" :key="one.id" type="button" :aria-pressed="one === goal" @click="picked.goal = one.id">
            {{ one.name }}
          </button>
        </div>
      </div>
      <div v-if="goal.level">
        <h3>Its level?</h3>
        <Segments v-model="picked.level" :options="LEVELS" label="Level of the Wombgift" />
      </div>
    </div>

    <p class="verdict" :class="{ low: !answer.grow }" aria-live="polite">
      <i aria-hidden="true" />
      <span><strong>{{ answer.title }}</strong>{{ answer.text }}</span>
    </p>

    <div class="answer">
      <section v-if="goal.passives.length">
        <h3>Take on the tree</h3>
        <ul class="passives">
          <li v-for="one in goal.passives" :key="one.name">
            <b>{{ one.strength }}</b>
            <span><strong>{{ one.name }}</strong>{{ one.does }}</span>
          </li>
        </ul>
      </section>
      <section>
        <h3>{{ womb.id === "revelatory" ? "Worth today" : "What can grow" }}</h3>
        <p v-if="goal.result" class="result">{{ goal.result }}</p>
        <ul v-else class="makes" :class="{ many }">
          <li v-for="(one, i) in makes" :key="one.item" :class="{ top: i < 3 && one.price != null }">
            <span>{{ many ? one.item.replace(" Catalyst", "") : one.item }}<small v-if="one.use">{{ one.use }}</small></span>
            <span v-if="state !== 'failed'">{{ show(one.price) || (state === "loading" ? "…" : "No price") }}</span>
          </li>
        </ul>
        <p v-if="!goal.result && state === 'failed'" class="muted">
          No prices right now. <button type="button" class="inline-link" @click="load">Try again</button>
        </p>
      </section>
    </div>
    <p v-if="womb.id !== 'revelatory'" class="foot">Every Wombgift also opens 3 to 5 passives on its own tree. Moving points is free.</p>
  </Group>
</template>

<style scoped>
/* The branch the five Wombgifts hang from. */
.branch {
  position: relative;
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: var(--s2);
  padding-top: 18px;
}

.branch::before {
  position: absolute;
  top: 4px;
  /* From the middle of the first Wombgift to the middle of the last. */
  right: calc(10% - 5px);
  left: calc(10% - 5px);
  height: 3px;
  border-radius: 2px;
  background: var(--mechanic);
  content: "";
}

.branch button {
  position: relative;
  display: grid;
  justify-items: center;
  gap: 2px;
  padding: var(--s2) 2px 10px;
  border: 1px solid var(--grain-strong);
  border-radius: var(--radius-lg);
  background: var(--wood-3);
  color: var(--text);
  font: inherit;
  cursor: pointer;
}

.branch button::before {
  position: absolute;
  bottom: 100%;
  width: 3px;
  height: 14px;
  background: var(--mechanic);
  content: "";
}

.branch .art {
  color: var(--mechanic);
}

.branch span {
  color: var(--text-2);
  font-size: var(--text-xs);
}

strong {
  font-weight: 600;
}

button:hover {
  border-color: var(--text-3);
  background: var(--wood-4);
}

.branch button[aria-pressed="true"],
.chips button[aria-pressed="true"] {
  border-color: var(--label-edge);
  background: var(--label);
  color: var(--ink);
}

.branch button[aria-pressed="true"] :is(.art, span) {
  color: var(--ink-2);
}

.asks,
.answer {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr));
  gap: var(--s4) var(--s5);
  margin-top: var(--s4);
}

h3 {
  margin: 0 0 var(--s2);
  font-size: var(--text-md);
  font-weight: 600;
}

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

.chips button[aria-pressed="true"] {
  font-weight: 600;
}

.verdict {
  display: flex;
  align-items: center;
  gap: var(--s3);
  margin: var(--s4) 0 0;
  padding: 10px var(--s3);
  border: 1px solid var(--ok);
  border-radius: var(--radius);
  background: var(--wood-1);
}

.verdict i {
  flex: none;
  width: 18px;
  height: 18px;
  border: 2px solid var(--ok);
  border-radius: 50%;
  background: var(--ok);
}

.verdict span {
  display: grid;
  color: var(--text-2);
  font-size: var(--text-sm);
}

.verdict strong {
  color: var(--ok);
  font-size: var(--text-lg);
}

.verdict.low {
  border-color: var(--warn);
}

.verdict.low i {
  border-color: var(--warn);
  background: none;
}

.verdict.low strong {
  color: var(--warn);
}

ul {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.passives li {
  display: grid;
  grid-template-columns: 64px 1fr;
  align-items: center;
  gap: var(--s3);
  padding: 5px var(--s2);
  border-radius: var(--radius-sm);
  background: var(--wood-3);
}

.passives b {
  font-size: var(--text-lg);
  font-weight: 600;
  text-align: center;
}

.passives span {
  display: grid;
  color: var(--text-2);
  font-size: var(--text-xs);
}

.passives strong {
  color: var(--text);
  font-size: var(--text-md);
}

.makes li {
  display: flex;
  justify-content: space-between;
  gap: var(--s2);
  font-size: var(--text-sm);
}

.makes.many {
  display: block;
  column-gap: var(--s4);
  columns: 2;
}

.makes.many li {
  padding-bottom: 6px;
  break-inside: avoid;
}

.makes small {
  margin-left: 6px;
  color: var(--text-2);
  font-size: var(--text-xs);
  font-weight: 400;
}

.top {
  font-weight: 600;
}

.result {
  margin: 0;
  color: var(--text-2);
}

.foot {
  margin: var(--s4) 0 var(--s2);
  color: var(--text-3);
  font-size: var(--text-xs);
}

@container mechanic (max-width: 639px) {
  .branch {
    gap: var(--s1);
  }

  .branch button {
    padding-inline: 0;
  }

  .branch :is(strong, span) {
    font-size: 0.6875rem;
  }
}
</style>
