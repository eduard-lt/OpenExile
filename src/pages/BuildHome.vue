<script setup lang="ts">
// My builds: a card per build, and one place to start a new one.
import { computed, ref } from "vue";
import { itemCell } from "../lab/art.ts";
import { parseLevels, inputKind } from "../lab/import.ts";
import type { LabBuild } from "../lab/history.ts";
import { short } from "../lab/numbers.ts";
import { branchLabel, viewed } from "../lab/steps.ts";
import type { ClassInfo } from "../planner/engine.ts";
import ClassArt from "./ClassArt.vue";
import GameArt from "./GameArt.vue";

const props = defineProps<{ builds: LabBuild[]; guides: { id: string; fileName: string }[]; classes: ClassInfo[]; busy: boolean; engine: boolean }>();
const emit = defineEmits<{ open: [id: string]; code: [text: string]; guide: [id: string, levels: number[]]; blank: [className: string, ascendancy: string]; navigate: [page: string] }>();

const SHOWN = ["Weapon 1", "Weapon 2", "Helmet", "Body Armour", "Gloves", "Boots", "Belt", "Amulet"];
const cards = computed(() =>
  props.builds.map((build) => {
    const step = viewed(build);
    // The newest step may still be waiting for its numbers; its gear is close enough for a card.
    const numbers = step?.numbers ?? [...build.versions].reverse().find((v) => v.numbers)?.numbers;
    const gear = SHOWN.map((name) => numbers?.inventory.find((i) => i.id === numbers.slots.find((s) => s.name === name)?.item)).filter((i) => !!i);
    return { build, step, gear, branches: Object.keys(build.branches).length };
  }),
);
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

type Way = "code" | "guide" | "class";
const way = ref<Way | "">("");
const text = ref("");
const guide = ref(props.guides[0]?.id ?? "");
const levels = ref("");
const check = computed(() => parseLevels(levels.value));
const className = ref("");
const ascendancy = ref("");
const picked = computed(() => props.classes.find((c) => c.name === className.value));
const pick = (next: Way) => (way.value = way.value === next ? "" : next);
</script>

<template>
  <h1>My builds</h1>
  <div class="cards">
    <button v-for="{ build, step, gear, branches } in cards" :key="build.id" type="button" class="card build" :disabled="busy" @click="emit('open', build.id)">
      <span class="top">
        <ClassArt :name="step?.ascendancy" :fallback="step?.className" />
        <span><strong>{{ build.name }}</strong><small>{{ step?.ascendancy ?? step?.className ?? "No class" }}, level {{ step?.level ?? 1 }}</small></span>
      </span>
      <span v-if="gear.length" class="gear"><span v-for="(item, i) in gear" :key="i"><GameArt kind="gear" :cell="itemCell(item)" /></span></span>
      <span v-if="step" class="numbers">
        <span><strong>{{ step.stats.MainDamage === undefined ? "–" : short(step.stats.FightDamage ?? step.stats.MainDamage) }}</strong><small>Damage</small></span>
        <span><strong>{{ short(step.stats.TotalEHP ?? 0) }}</strong><small>Effective life</small></span>
        <span v-if="step.stats.SpiritNeeded !== undefined"><strong :class="{ warn: step.stats.SpiritNeeded > step.stats.Spirit }">{{ Math.round(step.stats.SpiritNeeded) }}/{{ Math.round(step.stats.Spirit) }}</strong><small>Spirit</small></span>
      </span>
      <small class="foot">{{ count(build.versions.length, "saved step", "saved steps") }}, {{ count(branches, "branch", "branches") }}. On {{ branchLabel(build.current) }}.</small>
    </button>

    <section class="card new" aria-labelledby="new-build">
      <h2 id="new-build">New build</h2>
      <button type="button" class="btn way" :aria-expanded="way === 'code'" @click="pick('code')">Paste a code or link</button>
      <form v-if="way === 'code'" @submit.prevent="emit('code', text)">
        <small>A Path of Building code, or a link from pobb.in, pob.codes, poe2db or Maxroll's Path of Building.</small>
        <textarea v-model="text" class="textarea" rows="3" spellcheck="false" aria-label="Code or link" />
        <button type="submit" class="btn btn-primary" :disabled="busy || !engine || inputKind(text) === 'empty'">Add build</button>
      </form>

      <button type="button" class="btn way" :aria-expanded="way === 'guide'" @click="pick('guide')">From a guide</button>
      <template v-if="way === 'guide'">
        <form v-if="guides.length" @submit.prevent="emit('guide', guide, check.levels)">
          <select v-model="guide" class="select" aria-label="Guide"><option v-for="g in guides" :key="g.id" :value="g.id">{{ g.fileName }}</option></select>
          <label><small>Levels to add, each as a step. Empty means the finished tree.</small><input v-model="levels" class="input" placeholder="30, 60, 90" :aria-invalid="!!check.error" /></label>
          <small v-if="check.error" class="bad">{{ check.error }}</small>
          <button type="submit" class="btn btn-primary" :disabled="busy || !engine || !!check.error">Add build</button>
        </form>
        <small v-else>Add a Mobalytics or Maxroll build file on the <button type="button" class="inline-link" @click="emit('navigate', 'build')">Guide tracker</button> first.</small>
      </template>

      <button type="button" class="btn way" :aria-expanded="way === 'class'" @click="pick('class')">Start from a class</button>
      <form v-if="way === 'class'" @submit.prevent="emit('blank', className, ascendancy)">
        <select v-model="className" class="select" aria-label="Class" @change="ascendancy = ''"><option value="" disabled>Choose a class</option><option v-for="c in classes" :key="c.name">{{ c.name }}</option></select>
        <select v-if="picked" v-model="ascendancy" class="select" aria-label="Ascendancy"><option value="">No ascendancy yet</option><option v-for="a in picked.ascendancies" :key="a.id" :value="a.name">{{ a.name }}</option></select>
        <button type="submit" class="btn btn-primary" :disabled="busy || !engine || !className">Create build</button>
      </form>
    </section>
  </div>
</template>

<style scoped>
h1 { margin: 0 0 var(--s4); font-family: var(--font-display); font-size: var(--text-xl); }
.cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr)); gap: var(--s4); align-items: start; }
.card { min-width: 0; border: 1px solid var(--grain); border-radius: var(--radius); background: var(--wood-2); color: var(--text); font: inherit; }
.build { display: grid; padding: 0; overflow: hidden; text-align: left; cursor: pointer; }
.build:hover { border-color: var(--grain-strong); background: var(--wood-3); }
.build > * { padding: var(--s3) var(--s4); }
.top { display: flex; align-items: center; gap: var(--s3); }
.top > span:last-child { min-width: 0; overflow-wrap: anywhere; }
.top strong { font-size: var(--text-lg); }
small { display: block; color: var(--text-2); font-size: var(--text-xs); }
.gear { display: flex; gap: var(--s1); background: var(--wood-0); }
.gear > span { display: grid; flex: 1 1 0; place-items: center; min-width: 0; height: 44px; }
.gear canvas { width: 100%; height: 44px; }
.numbers { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--s2); }
.numbers strong { font-size: var(--text-lg); font-variant-numeric: tabular-nums; }
.foot { border-top: 1px solid var(--grain); }
.warn { color: var(--warn); }
.bad { color: var(--avoid); }
.new { display: grid; gap: var(--s2); padding: var(--s4); }
.new h2 { margin: 0; font-size: var(--text-lg); }
.way { justify-content: flex-start; }
form { display: grid; gap: var(--s2); padding-bottom: var(--s2); }
form > *, label .input { width: 100%; min-width: 0; }
form .btn { width: auto; justify-self: start; }
</style>
