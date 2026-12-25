<script setup lang="ts">
// "Buy, defer or reroll?": type two numbers from the Favours window and get one answer.
// Designed in Penpot (2026-12-24). It sends nothing and never acts in the game; the last
// Favours reading fills the numbers in when there is one.
import { computed, onMounted, onUnmounted, reactive, watch } from "vue";
import { invoke } from "@tauri-apps/api/core";
import type { FavourScan } from "../../ritual.ts";
import Group from "../../ui/Group.vue";
import MechanicArt from "../MechanicArt.vue";
import Segments from "../trials/Segments.vue";
import type { GlyphName } from "../glyphs.ts";
import { purse } from "./state.ts";
import { advise, feeShare, MAX_TABLETS, reach, saveCuts, SCALE, type Act } from "./spend.ts";
import TributeReach from "./TributeReach.vue";

const PICTURES: Record<Act, GlyphName> = {
  buy: "coin", defer: "sekhemas", try: "sekhemas", short: "door", reroll: "cards", king: "crown",
};
const TOP = 999_999;

/** What is in the boxes: digits as the player types them, however the game writes thousands. */
const typed = reactive({ tribute: text(purse.value.tribute), cost: text(purse.value.cost) });
function text(value: number | null): string {
  return value ? value.toLocaleString("en-US") : "";
}
function number(value: string): number {
  return Math.min(TOP, Number(value.replace(/\D/g, "")) || 0);
}
watch(typed, () => {
  purse.value.tribute = number(typed.tribute);
  purse.value.cost = number(typed.cost) || null;
});
watch(() => [purse.value.devotion, purse.value.tablets], () => saveCuts(purse.value));

const want = computed({
  get: () => (purse.value.want ? "yes" : "no"),
  set: (answer: "yes" | "no") => (purse.value.want = answer === "yes"),
});
const share = computed(() => feeShare(purse.value));
/** Whether a bar shows the part guides disagree about. */
const maybe = computed(() => reach(purse.value.tribute - (canReroll.value ? purse.value.rerollCost : 0), share.value).defer < SCALE);
const advice = computed(() => advise(purse.value));
const cost = computed(() => (purse.value.want ? purse.value.cost : null));
const missing = computed(() => (purse.value.tribute ? "Type what the Favour costs" : "Type your Tribute"));
const canReroll = computed(() => purse.value.rerolls > 0 && purse.value.tribute >= purse.value.rerollCost);

// Take over the last Favours reading once, so nothing typed since is lost.
let seen = "";
async function takeReading() {
  try {
    const scan = (await invoke<{ favours: FavourScan | null } | null>("current_report"))?.favours;
    if (!scan?.tribute) return;
    const key = JSON.stringify([scan.tribute, scan.hovered]);
    if (key === seen || key === purse.value.reading) return;
    seen = purse.value.reading = key;
    typed.tribute = text(scan.tribute);
    if (scan.hovered?.cost) typed.cost = text(scan.hovered.cost);
  } catch {
    // No reading: the player types the numbers.
  }
}
onMounted(() => {
  void takeReading();
  window.addEventListener("focus", takeReading);
});
onUnmounted(() => window.removeEventListener("focus", takeReading));
</script>

<template>
  <Group id="ritual-spend" title="Buy, defer or reroll?">
    <div class="ask">
      <div class="fields">
        <label for="ritual-tribute">Your Tribute</label>
        <input id="ritual-tribute" v-model="typed.tribute" class="input" inputmode="numeric" placeholder="4,200" />
        <span>Do you want it?</span>
        <span><Segments v-model="want" label="Do you want it?" :options="[{ id: 'yes', name: 'Yes' }, { id: 'no', name: 'No' }]" /></span>
        <template v-if="purse.want">
          <label for="ritual-cost">It costs</label>
          <input id="ritual-cost" v-model="typed.cost" class="input" inputmode="numeric" placeholder="12,000" />
        </template>
        <span>Rerolls left</span>
        <span class="stepper" role="group" aria-label="Rerolls left">
          <button type="button" class="btn" aria-label="One less" :disabled="purse.rerolls === 0" @click="purse.rerolls--">−</button>
          <output>{{ purse.rerolls }}</output>
          <button type="button" class="btn" aria-label="One more" :disabled="purse.rerolls >= 9" @click="purse.rerolls++">+</button>
        </span>
      </div>

      <p class="answer" :class="{ waiting: !advice }" role="status">
        <template v-if="advice">
          <MechanicArt :name="PICTURES[advice.act]" :size="60" />
          <span><strong>{{ advice.title }}</strong>{{ advice.why }}</span>
        </template>
        <template v-else>{{ missing }}</template>
      </p>
    </div>

    <template v-if="purse.tribute">
      <div class="bars">
        <TributeReach label="Now" :tribute="purse.tribute" :share="share" :cost="cost" />
        <TributeReach v-if="canReroll" label="After a reroll" :tribute="purse.tribute - purse.rerollCost" :share="share" :cost="cost" />
      </div>
      <p class="key">
        <span><i class="buy" /> Buy</span><span><i class="defer" /> Defer</span><span v-if="maybe"><i class="maybe" /> Maybe: guides disagree</span>
        <span v-if="cost"><b /> This Favour</span>
      </p>
    </template>

    <div class="cuts">
      <span id="ritual-cuts">Cheaper deferring?</span>
      <div class="chips" role="group" aria-labelledby="ritual-cuts">
        <button type="button" :aria-pressed="purse.devotion" title="Atlas passive: deferring costs half" @click="purse.devotion = !purse.devotion">
          Patient Devotion
        </button>
        <button
          type="button"
          :aria-pressed="purse.tablets > 0"
          title="Ritual Tablets on this map with cheaper deferring. Click to count up."
          @click="purse.tablets = (purse.tablets + 1) % (MAX_TABLETS + 1)"
        >
          Tablets with it: {{ purse.tablets }}
        </button>
      </div>
    </div>
  </Group>
</template>

<style scoped>
.ask {
  display: grid;
  grid-template-columns: 300px minmax(0, 1fr);
  gap: var(--s5);
}

.fields {
  display: grid;
  grid-template-columns: 1fr 140px;
  gap: 10px var(--s3);
  align-content: start;
  align-items: center;
}

.fields .input {
  width: 100%;
}

.stepper {
  display: grid;
  grid-template-columns: 40px 1fr 40px;
  align-items: center;
  text-align: center;
}

.stepper .btn {
  justify-content: center;
  padding: 0;
}

output {
  font-weight: 600;
}

.answer {
  display: flex;
  align-items: center;
  gap: var(--s5);
  min-height: 158px;
  margin: 0;
  padding: var(--s4) var(--s5);
  border: 1px solid var(--label-edge);
  border-radius: var(--radius);
  background: var(--label);
  color: var(--ink-2);
}

.answer svg {
  flex: none;
  color: var(--ink);
}

.answer strong {
  display: block;
  margin-bottom: var(--s1);
  color: var(--ink);
  font-size: 1.5rem;
  font-weight: 600;
  line-height: 1.2;
}

.waiting {
  justify-content: center;
  border: 1px dashed var(--grain-strong);
  background: none;
  color: var(--text-2);
}

.bars {
  display: grid;
  gap: var(--s3);
  margin-top: var(--s4);
}

.key {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s1) var(--s4);
  margin: var(--s3) 0 0;
  color: var(--text-2);
  font-size: var(--text-xs);
}

.key span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.key i {
  width: 12px;
  height: 12px;
  border-radius: 2px;
}

.key b {
  width: 3px;
  height: 14px;
  background: var(--label);
}

.buy {
  background: var(--mechanic);
}

.defer {
  background: color-mix(in srgb, var(--mechanic) 45%, var(--wood-0));
}

.maybe {
  background: color-mix(in srgb, var(--mechanic) 18%, var(--wood-0));
}

.cuts,
.chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--s2);
}

.cuts {
  margin: var(--s4) 0 var(--s2);
  color: var(--text-2);
  font-size: var(--text-sm);
}

.chips button {
  min-height: 28px;
  padding: 0 var(--s3);
  border: 1px solid var(--grain-strong);
  border-radius: 14px;
  background: var(--wood-3);
  color: var(--text);
  font: inherit;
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

@container mechanic (max-width: 639px) {
  .ask {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--s4);
  }

  .answer {
    min-height: 120px;
    padding: var(--s4);
    gap: var(--s4);
  }
}
</style>
