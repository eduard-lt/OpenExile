<script setup lang="ts">
// The saved steps of a build, always beside it. Every change adds one.
import { computed, ref } from "vue";
import { MAIN, type LabBuild, type Version, type VersionSource } from "../lab/history.ts";
import { branchLabel, historyRows, type HistoryRow } from "../lab/steps.ts";
import ConfirmButton from "../ui/ConfirmButton.vue";
import Icon from "../ui/Icon.vue";
import Select from "../ui/Select.vue";

const props = defineProps<{ build: LabBuild; step: Version; compared?: Version; busy: boolean; copied: string; engine: boolean }>();
const emit = defineEmits<{
  select: [id: string]; compare: [id: string]; pin: [id: string]; copy: [step: Version];
  branch: [name: string]; rename: [name: string]; start: []; promote: []; remove: []; duplicate: []; paste: [text: string, note: string];
}>();

const unfolded = ref(new Set<string>());
const rows = computed(() => historyRows(props.build, unfolded.value));
const pasted = ref("");
const note = ref("");

const SOURCES: Partial<Record<VersionSource, string>> = { ai: "By an AI", explorer: "Suggestion", merge: "Taken over" };
function about(row: HistoryRow): string {
  const { step } = row;
  const place = row.newestOn.length
    ? `Newest on ${row.newestOn.map(branchLabel).join(" and ")}${row.startedFrom ? `, started from ${branchLabel(row.startedFrom)}` : ""}`
    : branchLabel(step.branch);
  const saved = new Date(step.created);
  const today = saved.toDateString() === new Date().toDateString();
  const when = saved.toLocaleString(undefined, today ? { timeStyle: "short" } : { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  return [place, SOURCES[step.source], when].filter(Boolean).join(" · ");
}
function unfold(id: string) {
  unfolded.value = new Set([...unfolded.value, id]);
}
function paste() {
  emit("paste", pasted.value, note.value);
  pasted.value = note.value = "";
}
</script>

<template>
  <section class="history" aria-labelledby="history-title">
    <h2 id="history-title">History</h2>
    <label v-if="Object.keys(build.branches).length > 1" class="field">
      <span>Branch</span>
      <Select :value="build.current" :disabled="busy" @change="emit('branch', ($event.target as HTMLSelectElement).value)">
        <option v-for="(_, name) in build.branches" :key="name" :value="name">{{ branchLabel(String(name)) }}</option>
      </Select>
    </label>
    <ol>
      <li v-for="row in rows" :key="row.step.id" :style="{ marginLeft: `${row.lane * 12}px` }">
        <button type="button" class="step" :aria-current="row.step.id === step.id ? 'step' : undefined" :disabled="busy" @click="emit('select', row.step.id)">
          <span class="dot" :class="{ filled: row.step.pinned }" />
          <span>
            <strong>{{ row.step.note }}</strong>
            <small>{{ about(row) }}</small>
            <small v-if="row.step.pinned || row.step.id === compared?.id">{{ [row.step.pinned && "Pinned", row.step.id === compared?.id && "Compared with this"].filter(Boolean).join(" · ") }}</small>
          </span>
        </button>
        <button v-if="row.folded.length" type="button" class="fold" @click="unfold(row.step.id)">
          and {{ row.folded.length }} small step{{ row.folded.length === 1 ? "" : "s" }} before it
        </button>
      </li>
    </ol>

    <div class="acts">
      <button type="button" class="btn btn-sm" :disabled="busy" @click="emit('pin', step.id)">{{ step.pinned ? "Unpin step" : "Pin step" }}</button>
      <button type="button" class="btn btn-sm" :disabled="busy || step.id === compared?.id" @click="emit('compare', step.id)">Compare with this</button>
    </div>

    <label v-if="build.current !== MAIN" class="field">
      <span>Branch name</span>
      <input class="input" maxlength="40" :value="build.current" :disabled="busy" @change="emit('rename', ($event.target as HTMLInputElement).value)" />
    </label>

    <details>
      <summary>More</summary>
      <div class="more">
        <button type="button" class="btn btn-sm" :disabled="busy" @click="emit('start')"><Icon name="plus" :size="14" /> Start a branch here</button>
        <button type="button" class="btn btn-sm" :disabled="busy" @click="emit('duplicate')">Copy this step to a new build</button>
        <button type="button" class="btn btn-sm" :disabled="busy" @click="emit('copy', step)">{{ copied === step.id ? "Copied" : "Copy its code" }}</button>
        <template v-if="build.current !== MAIN">
          <button type="button" class="btn btn-sm" :disabled="busy" @click="emit('promote')">Use this branch as Main</button>
          <ConfirmButton :what="`the branch ${build.current}`" label="Delete branch" small @confirm="emit('remove')" />
        </template>
        <label class="field">
          <span>Changed it in Path of Building?</span>
          <textarea v-model="pasted" class="textarea" rows="2" spellcheck="false" placeholder="Paste its code or link" />
        </label>
        <template v-if="pasted.trim()">
          <input v-model="note" class="input" maxlength="200" placeholder="What changed (optional)" aria-label="What changed" />
          <button type="button" class="btn btn-sm btn-primary" :disabled="busy || !engine" @click="paste">Add as a step</button>
        </template>
      </div>
    </details>
  </section>
</template>

<style scoped>
.history { display: grid; gap: var(--s3); align-content: start; min-width: 0; padding: var(--s3); border: 1px solid var(--grain); border-radius: var(--radius); background: var(--wood-2); }
h2 { margin: 0; font-size: var(--text-lg); font-weight: 600; }
ol { display: grid; gap: 2px; max-height: 56vh; margin: 0; padding: 0; overflow: auto; list-style: none; scrollbar-width: thin; }
.step { display: grid; grid-template-columns: 10px minmax(0, 1fr); gap: var(--s2); width: 100%; padding: var(--s2); border: 0; border-radius: var(--radius-sm); background: none; color: var(--text); font: inherit; text-align: left; cursor: pointer; }
.step:hover { background: var(--wood-3); }
.step[aria-current] { background: var(--label); color: var(--ink); }
.step strong { display: block; font-size: var(--text-sm); font-weight: 600; overflow-wrap: anywhere; }
.step small { display: block; color: var(--text-2); font-size: var(--text-xs); }
.step[aria-current] small { color: var(--ink-2); }
.dot { width: 8px; height: 8px; margin-top: 5px; border: 2px solid currentColor; border-radius: 50%; }
.dot.filled { background: currentColor; }
.fold { padding: 2px var(--s2) var(--s1) 26px; border: 0; background: none; color: var(--text-2); font: inherit; font-size: var(--text-xs); text-decoration: underline; cursor: pointer; }
.fold:hover { color: var(--text); }
.acts, .more { display: flex; flex-wrap: wrap; gap: var(--s2); }
.more { padding-top: var(--s2); }
.field { display: grid; gap: var(--s1); width: 100%; min-width: 0; color: var(--text-2); font-size: var(--text-sm); }
.field > *, .field :deep(select), .more .input { width: 100%; min-width: 0; }
summary { color: var(--text-2); font-size: var(--text-sm); cursor: pointer; }
</style>
