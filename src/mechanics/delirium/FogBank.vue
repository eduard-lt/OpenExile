<script setup lang="ts">
// How thick the player's fog bank is after each map, and what to do with it now. The player
// types the number; it stays on this PC until they start a new bank.
import { computed, ref, watch } from "vue";
import ConfirmButton from "../../ui/ConfirmButton.vue";
import Group from "../../ui/Group.vue";
import { advice, CAP, clamp, FULL, log, mapsDone, mapsTo, now, restore, START, type Readings } from "./fog.ts";

const store = "openexile.delirium.fog.v1";
function saved() {
  try {
    return localStorage.getItem(store);
  } catch {
    return null;
  }
}
const readings = ref<Readings>(restore(saved()));
watch(readings, (value) => {
  try {
    localStorage.setItem(store, JSON.stringify(value));
  } catch {
    // Storage full or blocked: the tracker still works for this visit.
  }
});

const typed = ref<number | "">("");
const percent = computed(() => now(readings.value));
const say = computed(() => advice(percent.value));
const target = computed(() => (percent.value < FULL ? FULL : CAP));
const left = computed(() => mapsTo(readings.value, target.value));
const count = computed(() => mapsDone(readings.value));
/** A number that isn't higher is a slip. */
const slip = computed(() => typed.value !== "" && clamp(typed.value) <= percent.value);

function done() {
  if (typed.value === "") return;
  const next = log(readings.value, typed.value);
  if (next === readings.value) return;
  readings.value = next;
  typed.value = "";
}
</script>

<template>
  <Group id="fog-bank" title="Your fog bank">
    <div class="marks" aria-hidden="true"><span>0</span><span>100%: a Simulacrum opens</span><span>200%</span></div>
    <div class="bank" role="img" :aria-label="`${percent}% of ${CAP}%`">
      <span class="thick" :style="{ width: `${percent / 2}%` }" />
      <i class="full" />
      <i v-for="(reading, i) in readings.slice(1)" :key="i" class="map" :style="{ left: `${reading / 2}%` }" />
    </div>

    <div class="columns">
      <form @submit.prevent="done">
        <label for="fog-percent">What does it say after this map?</label>
        <div class="entry">
          <span class="number">
            <input id="fog-percent" v-model.number="typed" class="input" type="number" min="0" :max="CAP" :disabled="percent >= CAP" :aria-invalid="slip" aria-describedby="fog-help" />%
          </span>
          <button type="submit" class="btn btn-primary" :disabled="typed === '' || slip">Map done</button>
          <button type="button" class="btn" :disabled="!count" @click="readings = readings.slice(0, -1)">Undo</button>
          <ConfirmButton v-if="count" label="New bank" confirm="Start again?" what="this fog bank" @confirm="readings = [START]" />
        </div>
        <p id="fog-help" class="faint">
          <template v-if="slip">It was {{ percent }}% already, and fog only gets thicker.</template>
          <template v-else>{{ count }} {{ count === 1 ? "map" : "maps" }} so far. A new bank starts near {{ START }}%.</template>
        </p>
      </form>
      <div class="now" aria-live="polite">
        <p>
          <strong>{{ percent }}%</strong>
          <span v-if="left">about {{ left }} more {{ left === 1 ? "map" : "maps" }} to {{ target }}%</span>
        </p>
        <p><b>{{ say.title }}</b><span>{{ say.text }}</span></p>
      </div>
    </div>
  </Group>
</template>

<style scoped>
.marks {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  color: var(--text-2);
  font-size: var(--text-xs);
}

.marks span:last-child {
  text-align: right;
}

.bank {
  position: relative;
  height: 28px;
  margin-top: var(--s1);
  border: 1px solid var(--grain-strong);
  border-radius: 6px;
  background: var(--wood-0);
}

.thick {
  display: block;
  height: 100%;
  border-radius: 5px;
  background: linear-gradient(90deg, color-mix(in srgb, var(--mechanic) 25%, transparent), color-mix(in srgb, var(--mechanic) 75%, transparent));
  transition: width 200ms var(--ease);
}

.full {
  position: absolute;
  top: -4px;
  bottom: -4px;
  left: 50%;
  width: 2px;
  margin-left: -1px;
  background: var(--text);
}

.map {
  position: absolute;
  top: 50%;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--label);
  box-shadow: 0 0 0 2px var(--wood-0);
  transform: translate(-50%, -50%);
}

.columns {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 360px), 1fr));
  gap: var(--s4) var(--s5);
  margin: var(--s4) 0 var(--s2);
}

label {
  font-weight: 600;
}

.entry {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s2);
  margin: var(--s2) 0;
}

.number {
  display: flex;
  align-items: center;
  gap: var(--s1);
  color: var(--text-2);
}

.input {
  width: 72px;
}

form p {
  margin: 0;
}

.now {
  display: grid;
  grid-template-columns: 96px 1fr;
  gap: var(--s3);
  align-items: center;
  padding: var(--s3) var(--s4);
  border: 1px solid var(--grain);
  border-radius: var(--radius);
  background: var(--wood-1);
}

.now p {
  display: grid;
  gap: 2px;
  margin: 0;
}

.now strong {
  font-size: 1.5rem;
  font-weight: 600;
  line-height: 1.2;
}

.now b {
  font-weight: 600;
}

.now span {
  color: var(--text-2);
  font-size: var(--text-xs);
}

.now p:last-child span {
  font-size: var(--text-sm);
}
</style>
