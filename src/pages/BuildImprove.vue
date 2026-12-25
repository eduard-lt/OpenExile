<script setup lang="ts">
// Suggestions where they belong: supports on the main skill, passives under the tree. Path
// of Building tries the changes; taking one saves it as a step, so it can be undone.
import { invoke } from "@tauri-apps/api/core";
import { computed, ref, watch } from "vue";
import { exclusive } from "../lab/engine-queue.ts";
import { brokenText, gainText, GOALS, makeGoal, pathText, planNote, respecNote, swapNote, type PassivePick, type RemovedPick, type SupportSwap } from "../lab/explore.ts";
import type { Version } from "../lab/history.ts";
import type { EngineReply } from "../lab/numbers.ts";
import Select from "../ui/Select.vue";

type Result = EngineReply & { xml: string };
type PlanKind = "passives" | "ascendancy" | "respec";
interface PassiveReply { start: number; finish?: number; removed?: RemovedPick[]; pointsFreed?: number; improved?: boolean; plan: PassivePick[]; pointsSpent: number; tried: number; timedOut: boolean; result?: Result }
interface SupportReply { start: number; swaps: SupportSwap[]; tried: number; timedOut: boolean }

const props = defineProps<{ kind: "supports" | "passives"; buildId: string; step: Version; busy: boolean; engine: boolean }>();
const emit = defineEmits<{ take: [reply: Result, note: string, from: string] }>();

const goalStat = ref("FightDamage");
const keepResists = ref(true);
const keepLife = ref(true);
const points = ref(5);
const working = ref("");
const error = ref("");
const plan = ref<PassiveReply & { kind: PlanKind }>();
const swaps = ref<SupportReply>();
const goalLabel = computed(() => GOALS.find((g) => g.stat === goalStat.value)?.label ?? goalStat.value);
const blocked = computed(() => props.busy || !props.engine || !!working.value);
const better = computed(() => swaps.value?.swaps.filter((s) => s.gain > 0).slice(0, 8) ?? []);
const gain = computed(() => {
  const r = plan.value;
  return !r ? 0 : r.kind === "respec" ? (r.finish ?? r.start) - r.start : r.plan.reduce((n, p) => n + p.gain, 0);
});
const count = (n: number) => `${n} point${n === 1 ? "" : "s"}`;

watch(() => props.step.id, () => {
  plan.value = undefined;
  swaps.value = undefined;
  error.value = "";
});

/** Opens the step on screen and asks about it, with nothing else using the engine between. */
async function ask<T>(what: string, task: (stats: Record<string, number>) => Promise<T>): Promise<T | undefined> {
  const { id } = props.step;
  working.value = what;
  error.value = "";
  try {
    const answer = await exclusive(async () => {
      const xml = await invoke<string>("lab_read_xml", { id: props.buildId, version: id });
      return task((await invoke<EngineReply>("pob_load_xml", { xml })).stats);
    });
    return props.step.id === id ? answer : undefined;
  } catch (reason) {
    error.value = String(reason instanceof Error ? reason.message : reason);
  } finally {
    working.value = "";
  }
}
const goal = (stats: Record<string, number>) => makeGoal(goalStat.value, { keepResists: keepResists.value, keepLife: keepLife.value }, stats);

async function findSupports() {
  swaps.value = await ask("Trying every support that fits…", (stats) => invoke<SupportReply>("pob_explore", { kind: "supports", goal: goal(stats) }));
}
async function findPassives(kind: PlanKind) {
  const spend = Math.max(1, Math.min(kind === "respec" ? 30 : 40, Math.round(points.value) || 1));
  const reply = await ask(kind === "respec" ? "Moving points, up to a minute…" : "Trying passives, up to a minute…", (stats) =>
    invoke<PassiveReply>("pob_explore", { kind, goal: goal(stats), points: kind === "ascendancy" ? null : spend, depth: 3 }));
  plan.value = reply && { ...reply, kind };
}
async function takeSwap(swap: SupportSwap) {
  const from = props.step.id, start = swaps.value?.start ?? 0;
  const reply = await ask("Changing the support…", () => invoke<Result>("pob_apply_support", { group: swap.group, slot: swap.slot, gemId: swap.gemId }));
  if (reply) emit("take", reply, swapNote(swap, start), from);
}
function takePlan() {
  const r = plan.value;
  if (!r?.result) return;
  const note = r.kind === "respec" ? respecNote(goalLabel.value, r.removed ?? [], r.plan, r.start, r.finish ?? r.start) : planNote(goalLabel.value, r.plan, r.start, r.kind === "ascendancy");
  emit("take", r.result, note, props.step.id);
}
</script>

<template>
  <div class="improve">
    <template v-if="kind === 'supports'">
      <button v-if="!swaps" type="button" class="btn" :disabled="blocked" @click="findSupports">Find a better support</button>
      <template v-else>
        <strong>{{ better.length ? "Better supports" : "No support that fits is better than what you have." }}</strong>
        <ul>
          <li v-for="s in better" :key="s.slot + s.gemId">
            <span>
              {{ s.to }} instead of {{ s.from }} <span class="good">{{ gainText(s.gain, swaps.start) }}</span>
              <small v-if="s.lineage">Lineage gem, rare</small>
              <small v-if="s.broken.length" class="bad">{{ brokenText(s.broken) }}</small>
            </span>
            <button type="button" class="btn btn-sm" :disabled="blocked" @click="takeSwap(s)">Try it</button>
          </li>
        </ul>
        <button type="button" class="btn btn-sm btn-quiet" @click="swaps = undefined">Close</button>
      </template>
    </template>

    <template v-else>
      <h2>Find better passives</h2>
      <div class="form">
        <label>Improve
          <Select :value="goalStat" @change="goalStat = ($event.target as HTMLSelectElement).value"><option v-for="g in GOALS" :key="g.stat" :value="g.stat">{{ g.label }}</option></Select>
        </label>
        <label>Points <input v-model.number="points" class="input num" type="number" min="1" max="40" /></label>
        <label><input v-model="keepResists" type="checkbox" /> Keep resistances</label>
        <label><input v-model="keepLife" type="checkbox" /> Keep life</label>
      </div>
      <div class="acts">
        <button type="button" class="btn" :disabled="blocked" @click="findPassives('passives')">Spend new points</button>
        <button type="button" class="btn" :disabled="blocked" @click="findPassives('respec')">Move spent points</button>
        <button v-if="step.ascendancy" type="button" class="btn" :disabled="blocked" @click="findPassives('ascendancy')">Spend ascendancy points</button>
      </div>
      <template v-if="plan">
        <p v-if="!plan.plan.length || (plan.kind === 'respec' && !plan.improved)">Nothing within reach is better without breaking what you want to keep.</p>
        <template v-else>
          <strong>{{ plan.kind === "respec" ? `Move ${count(plan.pointsFreed ?? 0)}` : `Spend ${count(plan.pointsSpent)}` }}: {{ goalLabel.toLowerCase() }} <span class="good">{{ gainText(gain, plan.start) }}</span></strong>
          <template v-if="plan.removed?.length">
            <h3>Take back</h3>
            <ul><li v-for="r in plan.removed" :key="r.id"><span>{{ r.passives.join(", ") }} <small>{{ count(r.cost) }}</small></span><span>{{ gainText(-r.loss, plan.start) }}</span></li></ul>
            <h3>Take instead</h3>
          </template>
          <ul><li v-for="p in plan.plan" :key="p.id"><span>{{ p.name }} <small>{{ count(p.cost) }}{{ p.cost > 1 ? `: ${pathText(p.path)}` : "" }}</small></span><span class="good">{{ gainText(p.gain, plan.start) }}</span></li></ul>
          <div class="acts"><button type="button" class="btn btn-primary" :disabled="blocked || !plan.result" @click="takePlan">Try it</button><button type="button" class="btn btn-quiet" @click="plan = undefined">Close</button></div>
        </template>
      </template>
    </template>
    <p v-if="working" class="muted" role="status">{{ working }}</p>
    <p v-if="error" class="bad">{{ error }}</p>
  </div>
</template>

<style scoped>
.improve { display: grid; gap: var(--s2); justify-items: start; font-size: var(--text-sm); }
h2 { margin: 0; font-size: var(--text-lg); }
h3 { margin: 0; color: var(--text-2); font-size: var(--text-sm); }
p { margin: 0; }
ul { display: grid; gap: var(--s1); width: 100%; margin: 0; padding: 0; list-style: none; }
li { display: flex; align-items: center; justify-content: space-between; gap: var(--s3); padding: var(--s1) 0; border-top: 1px solid var(--grain); }
small { display: block; color: var(--text-2); }
.form, .acts { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2) var(--s4); }
.acts { gap: var(--s2); }
.form label { display: flex; align-items: center; gap: var(--s2); color: var(--text-2); }
.num { width: 64px; }
.good { color: var(--ok); }
.bad, small.bad { color: var(--avoid); }
</style>
