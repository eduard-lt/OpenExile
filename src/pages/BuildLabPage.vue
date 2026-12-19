<script setup lang="ts">
// Build lab, step 1 (docs/PLAN.md, "Build lab"): builds with a history like git. Import a
// Path of Building code, a share link or a guide from the Build tracker; save new versions
// with a note; try ideas on branches; compare any two versions with Path of Building's
// numbers. Scores per version and the explorer come in the next steps.
import { invoke } from "@tauri-apps/api/core";
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { parseBuild } from "../build/build-file.ts";
import { loadLibrary, STORE } from "../build/tracker.ts";
import {
  branchFrom,
  changeText,
  checkBranchName,
  commit,
  compare,
  deleteBranch,
  dropVersions,
  findVersion,
  headVersion,
  history,
  MAIN,
  merge,
  modelWarnings,
  newId,
  readBuild,
  startBuild,
  switchBranch,
  unreachable,
  writeBuild,
  type LabBuild,
  type Snapshot,
  type Summary,
  type Version,
  type VersionSource,
} from "../lab/history.ts";
import { inputKind, parseLevels, plannerRequest } from "../lab/import.ts";
import {
  brokenText,
  freeBranchName,
  gainText,
  GOALS,
  makeGoal,
  pathText,
  planNote,
  respecNote,
  swapNote,
  type RemovedPick,
  type PassiveCandidate,
  type PassivePick,
  type SupportSwap,
} from "../lab/explore.ts";
import { LAB_CHANGED, setLabEditing } from "../lab/mcp-tools.ts";
import type { PobStatus } from "../planner/engine.ts";
import type { Settings } from "../settings.ts";
import LabAiGroup from "./LabAiGroup.vue";
import ConfirmButton from "../ui/ConfirmButton.vue";
import EmptyState from "../ui/EmptyState.vue";
import Group from "../ui/Group.vue";
import Notice from "../ui/Notice.vue";
import PageHeader from "../ui/PageHeader.vue";
import Row from "../ui/Row.vue";
import Select from "../ui/Select.vue";
import Toggle from "../ui/Toggle.vue";

defineProps<{ settings: Settings }>();
const emit = defineEmits<{ navigate: [page: string]; saveAi: [ai: Settings["ai"]] }>();

/** What the engine replies to load_xml and from_planner. */
interface EngineReply {
  version?: string;
  class?: string;
  ascendancy?: string;
  level?: number;
  stats: Record<string, number>;
  summary: Summary;
  missingPassives?: string[];
  missingGems?: string[];
  unreachedPassives?: string[];
}

const pob = ref<PobStatus>();
const builds = ref<LabBuild[]>([]);
const selectedId = ref("");
const folder = ref("");
const error = ref("");
const notes = ref<string[]>([]);
const working = ref("");

// New build
const importText = ref("");
const importName = ref("");
const guides = loadLibrary(localStorage.getItem(STORE)).builds;
const guideId = ref(guides[0]?.id ?? "");
const guideLevels = ref("");
const levelCheck = computed(() => parseLevels(guideLevels.value));

// Selected build
const build = computed(() => builds.value.find((b) => b.id === selectedId.value));
const versions = computed(() => (build.value ? history(build.value) : []));
const head = computed(() => (build.value ? headVersion(build.value) : undefined));
const newText = ref("");
const newNote = ref("");
const branchName = ref("");
const branchProblem = computed(() => (build.value && branchName.value ? checkBranchName(build.value, branchName.value) : ""));
const compareFrom = ref("");
const compareTo = ref("");
const copiedId = ref("");

const engineReady = computed(() => !!pob.value?.installed && !!pob.value?.runtimeReady);

const comparison = computed(() => {
  const b = build.value;
  if (!b) return undefined;
  const from = findVersion(b, compareFrom.value);
  const to = findVersion(b, compareTo.value);
  return from && to && from.id !== to.id ? { from, to, result: compare(from, to) } : undefined;
});
const warnings = computed(() => (comparison.value ? modelWarnings(comparison.value.to) : head.value ? modelWarnings(head.value) : []));

watch(
  () => [selectedId.value, build.value?.current, head.value?.id],
  () => {
    const v = head.value;
    compareTo.value = v?.id ?? "";
    compareFrom.value = v?.parent ?? v?.id ?? "";
  },
);

function snapshot(reply: EngineReply): Snapshot {
  return {
    className: reply.class,
    ascendancy: reply.ascendancy,
    level: reply.level,
    pobVersion: reply.version,
    stats: reply.stats ?? {},
    summary: reply.summary ?? { passives: [], skills: [], items: [] },
  };
}

async function run(what: string, task: () => Promise<void>) {
  working.value = what;
  error.value = "";
  notes.value = [];
  try {
    await task();
  } catch (reason) {
    error.value = String(reason instanceof Error ? reason.message : reason);
  } finally {
    working.value = "";
  }
}

async function load() {
  const texts = await invoke<string[]>("lab_list");
  const list: LabBuild[] = [];
  for (const text of texts) {
    try {
      list.push(readBuild(text));
    } catch {
      // A damaged or newer file stays on disk untouched.
    }
  }
  builds.value = list.sort((a, b) => b.updated - a.updated);
  if (!builds.value.some((b) => b.id === selectedId.value)) selectedId.value = builds.value[0]?.id ?? "";
}

async function save(next: LabBuild) {
  await invoke("lab_write", { id: next.id, json: writeBuild(next) });
  builds.value = [next, ...builds.value.filter((b) => b.id !== next.id)];
  selectedId.value = next.id;
}

/** A pasted code or link, opened in the engine: its XML and what the engine says about it. */
async function openText(text: string): Promise<{ xml: string; reply: EngineReply; source: VersionSource; site: string | null }> {
  const resolved = await invoke<{ xml: string; site: string | null }>("lab_resolve", { text });
  const reply = await invoke<EngineReply>("pob_load_xml", { xml: resolved.xml });
  return { xml: resolved.xml, reply, source: resolved.site ? "link" : "code", site: resolved.site };
}

function defaultName(reply: EngineReply): string {
  const who = reply.ascendancy ?? reply.class ?? "Build";
  const main = reply.summary?.skills.find((s) => s.main)?.gems.find((g) => !g.support)?.name;
  return main ? `${who} ${main}` : who;
}

function importCode() {
  void run("Importing…", async () => {
    const { xml, reply, source, site } = await openText(importText.value);
    const id = newId();
    const vid = newId();
    await invoke("lab_write_xml", { id, version: vid, xml });
    const note = site ? `Imported from ${site}` : "Imported from a Path of Building code";
    await save(startBuild(id, importName.value || defaultName(reply), Date.now(), snapshot(reply), vid, source, note));
    importText.value = "";
    importName.value = "";
  });
}

function importGuide() {
  const entry = guides.find((g) => g.id === guideId.value);
  if (!entry || levelCheck.value.error) return;
  void run("Placing the guide's passives and gems…", async () => {
    const guide = parseBuild(entry.file);
    let next: LabBuild | undefined;
    const id = newId();
    const problems = new Set<string>();
    for (const level of levelCheck.value.levels) {
      const reply = await invoke<EngineReply>("pob_from_planner", { request: plannerRequest(guide, level) });
      const xml = await invoke<string>("pob_save_xml");
      const vid = newId();
      await invoke("lab_write_xml", { id, version: vid, xml });
      const note = `Guide at level ${level}`;
      next = next
        ? commit(next, snapshot(reply), vid, Date.now(), note, "guide")
        : startBuild(id, importName.value || guide.name || defaultName(reply), Date.now(), snapshot(reply), vid, "guide", note);
      if (reply.missingPassives?.length) problems.add(`${reply.missingPassives.length} passives in the file are not on Path of Building's tree.`);
      if (reply.unreachedPassives?.length) problems.add(`Some passives do not connect to the rest of the tree, so they were left out: ${reply.unreachedPassives.slice(0, 5).join(", ")}.`);
      if (reply.missingGems?.length) problems.add(`Path of Building does not know these gems: ${reply.missingGems.join(", ")}.`);
    }
    if (next) await save(next);
    notes.value = [...problems, "Guide files hold no rare gear, so damage and defences are without items until you add them in Path of Building."];
    importName.value = "";
  });
}

function addVersion() {
  const b = build.value;
  if (!b) return;
  void run("Saving the version…", async () => {
    const { xml, reply, source } = await openText(newText.value);
    const vid = newId();
    await invoke("lab_write_xml", { id: b.id, version: vid, xml });
    await save(commit(b, snapshot(reply), vid, Date.now(), newNote.value, source === "link" ? "link" : "paste"));
    newText.value = "";
    newNote.value = "";
  });
}

function makeBranch(from?: string) {
  const b = build.value;
  if (!b || branchProblem.value || !branchName.value.trim()) return;
  void run("", async () => {
    await save(branchFrom(b, branchName.value, from, Date.now()));
    branchName.value = "";
  });
}

function pickBranch(name: string) {
  const b = build.value;
  if (b) void run("", () => save(switchBranch(b, name)));
}

function mergeIntoMain() {
  const b = build.value;
  if (!b || b.current === MAIN) return;
  void run("", async () => {
    const vid = newId();
    const from = b.branches[b.current];
    const xml = await invoke<string>("lab_read_xml", { id: b.id, version: from });
    await invoke("lab_write_xml", { id: b.id, version: vid, xml });
    await save(merge(b, b.current, MAIN, vid, Date.now(), ""));
  });
}

function removeBranch() {
  const b = build.value;
  if (!b || b.current === MAIN) return;
  void run("", async () => {
    let next = deleteBranch(b, b.current);
    const gone = unreachable(next);
    if (gone.length) {
      await invoke("lab_delete_xml", { id: b.id, versions: gone });
      next = dropVersions(next, gone);
    }
    await save(next);
  });
}

function removeBuild() {
  const b = build.value;
  if (!b) return;
  void run("", async () => {
    await invoke("lab_delete", { id: b.id });
    builds.value = builds.value.filter((x) => x.id !== b.id);
    selectedId.value = builds.value[0]?.id ?? "";
  });
}

function rename(event: Event) {
  const b = build.value;
  const name = (event.target as HTMLInputElement).value.trim();
  if (b && name && name !== b.name) void run("", () => save({ ...b, name, updated: Date.now() }));
}

async function copyCode(v: Version) {
  const b = build.value;
  if (!b) return;
  await run("", async () => {
    const xml = await invoke<string>("lab_read_xml", { id: b.id, version: v.id });
    await navigator.clipboard.writeText(await invoke<string>("lab_code", { xml }));
    copiedId.value = v.id;
    setTimeout(() => (copiedId.value = ""), 2000);
  });
}

function when(ms: number): string {
  return new Date(ms).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function who(v: Version | undefined): string {
  if (!v) return "";
  const parts = [v.ascendancy ?? v.className ?? "No class"];
  if (v.level) parts.push(`level ${v.level}`);
  parts.push(`${v.summary.passives.length} passives`);
  return parts.join(", ");
}

function stat(v: Version, key: string): string {
  const value = v.stats[key];
  if (value === undefined) return "–";
  if (key.endsWith("Resist")) return `${Math.round(value)}%`;
  return Math.abs(value) >= 1000 ? Math.round(value).toLocaleString("en") : value.toFixed(Math.abs(value) < 10 ? 1 : 0);
}

function versionLabel(v: Version): string {
  return `${v.note} (${when(v.created)})`;
}

const SOURCE_TEXT: Record<VersionSource, string> = {
  code: "code",
  link: "link",
  guide: "guide",
  blank: "blank",
  paste: "pasted",
  merge: "merged",
  explorer: "explorer",
  edit: "edited here",
  ai: "proposed by an AI",
};

// ---- Explorer ----

type PlanKind = "passives" | "ascendancy" | "respec";

interface PassiveReply {
  kind: PlanKind;
  start: number;
  finish?: number;
  removed?: RemovedPick[];
  pointsFreed?: number;
  improved?: boolean;
  ascendancy?: string;
  plan: PassivePick[];
  firstRound: PassiveCandidate[];
  pointsSpent: number;
  tried: number;
  timedOut: boolean;
  result?: EngineReply & { xml: string };
}

interface SupportReply {
  start: number;
  skill?: string;
  swaps: SupportSwap[];
  tried: number;
  timedOut: boolean;
}

const goalStat = ref("CombinedDPS");
const keepResists = ref(true);
const keepLife = ref(true);
const points = ref(5);
const movePoints = ref(5);
const depth = ref(3);
const passiveResult = ref<PassiveReply & { versionId: string }>();
const supportResult = ref<SupportReply & { versionId: string }>();
const goalLabel = computed(() => GOALS.find((g) => g.stat === goalStat.value)?.label ?? goalStat.value);

watch(selectedId, () => {
  passiveResult.value = undefined;
  supportResult.value = undefined;
});

/** Opens the newest version of the current branch in the engine. */
async function openHead(): Promise<Version> {
  const b = build.value;
  const v = head.value;
  if (!b || !v) throw new Error("Pick a build first.");
  const xml = await invoke<string>("lab_read_xml", { id: b.id, version: v.id });
  await invoke("pob_load_xml", { xml });
  return v;
}

function currentGoal(v: Version) {
  return makeGoal(goalStat.value, { keepResists: keepResists.value, keepLife: keepLife.value }, v.stats);
}

const PLAN_WAIT: Record<PlanKind, string> = {
  passives: "Trying passives in Path of Building… (up to a minute)",
  ascendancy: "Trying ascendancy passives…",
  respec: "Taking back weak passives and spending the points again… (up to a minute)",
};

function explorePlan(kind: PlanKind) {
  editing.value = undefined;
  void run(PLAN_WAIT[kind], async () => {
    const v = await openHead();
    const count = kind === "respec" ? movePoints.value : points.value;
    const reply = await invoke<Omit<PassiveReply, "kind">>("pob_explore", {
      kind,
      goal: currentGoal(v),
      points: kind === "ascendancy" ? null : Math.max(1, Math.min(40, Math.round(count))),
      depth: Math.max(1, Math.min(6, Math.round(depth.value))),
    });
    passiveResult.value = { ...reply, kind, versionId: v.id };
  });
}

function planGain(r: PassiveReply): number {
  return r.kind === "respec" ? (r.finish ?? r.start) - r.start : r.plan.reduce((n, p) => n + p.gain, 0);
}

function exploreSupports() {
  editing.value = undefined;
  void run("Trying support gems in Path of Building…", async () => {
    const v = await openHead();
    const reply = await invoke<SupportReply>("pob_explore", { kind: "supports", goal: currentGoal(v) });
    supportResult.value = { ...reply, versionId: v.id };
  });
}

/** Saves an explorer result on the current branch, or on a new "explorer" branch. */
async function saveResult(reply: EngineReply & { xml: string }, note: string, onBranch: boolean) {
  let b = build.value;
  if (!b) return;
  if (onBranch) b = branchFrom(b, freeBranchName(Object.keys(b.branches)), undefined, Date.now());
  const vid = newId();
  await invoke("lab_write_xml", { id: b.id, version: vid, xml: reply.xml });
  await save(commit(b, snapshot(reply), vid, Date.now(), note, "explorer"));
}

function savePlan(onBranch: boolean) {
  const r = passiveResult.value;
  if (!r?.result) return;
  void run("Saving…", async () => {
    const note =
      r.kind === "respec"
        ? respecNote(goalLabel.value, r.removed ?? [], r.plan, r.start, r.finish ?? r.start)
        : planNote(goalLabel.value, r.plan, r.start, r.kind === "ascendancy");
    await saveResult(r.result!, note, onBranch);
    passiveResult.value = undefined;
  });
}

function useSwap(swap: SupportSwap, onBranch: boolean) {
  const r = supportResult.value;
  if (!r) return;
  editing.value = undefined;
  void run("Saving…", async () => {
    await openHead();
    const reply = await invoke<EngineReply & { xml: string }>("pob_apply_support", { group: swap.group, slot: swap.slot, gemId: swap.gemId });
    await saveResult(reply, swapNote(swap, r.start), onBranch);
    supportResult.value = undefined;
  });
}

// ---- Editing (step 2): changes made in the engine, saved as one version ----

interface PassiveHit {
  id: number;
  name: string;
  kind: string;
  allocated: boolean;
  cost?: number;
  stats?: string[];
}

const editing = ref<{ versionId: string; base: Version; reply: EngineReply; changes: string[] }>();
const editLevel = ref(1);
const supportLists = ref<Record<number, { id: string; name: string; lineage?: boolean }[]>>({});
const supportPick = ref<Record<number, string>>({});
const passiveSearch = ref("");
const passiveHits = ref<PassiveHit[]>([]);
const editNote = ref("");

watch(selectedId, () => (editing.value = undefined));
// The AI connection waits while the player edits, so it does not swap the build under them.
watch(editing, (e) => setLabEditing(!!e), { immediate: true });

function startEditing() {
  passiveResult.value = undefined;
  supportResult.value = undefined;
  void run("Opening the version in Path of Building…", async () => {
    const v = head.value;
    const b = build.value;
    if (!v || !b) return;
    const xml = await invoke<string>("lab_read_xml", { id: b.id, version: v.id });
    const reply = await invoke<EngineReply>("pob_load_xml", { xml });
    editing.value = { versionId: v.id, base: v, reply, changes: [] };
    editLevel.value = reply.level ?? v.level ?? 1;
    supportLists.value = {};
    supportPick.value = {};
    passiveHits.value = [];
    editNote.value = "";
  });
}

async function edit(action: string, args: Record<string, unknown>, change: string) {
  const e = editing.value;
  if (!e) return;
  await run("Calculating…", async () => {
    const reply = await invoke<EngineReply>("pob_edit", { action, args });
    editing.value = { ...e, reply, changes: [...e.changes, change] };
    supportLists.value = {};
    if (passiveSearch.value.trim().length >= 2) await searchPassives();
  });
}

function setLevel() {
  const level = Math.max(1, Math.min(100, Math.round(editLevel.value)));
  void edit("set_level", { level }, `level ${level}`);
}

function setMainSkill(group: number, name: string) {
  void edit("set_main", { group }, `main skill ${name}`);
}

function removeGem(group: number, slot: number, name: string) {
  void edit("remove_gem", { group, slot }, `removed ${name}`);
}

async function loadSupports(group: number) {
  await run("", async () => {
    const reply = await invoke<{ supports: { id: string; name: string; lineage?: boolean }[] }>("pob_edit", { action: "list_supports", args: { group } });
    supportLists.value = { ...supportLists.value, [group]: reply.supports };
    supportPick.value = { ...supportPick.value, [group]: reply.supports[0]?.id ?? "" };
  });
}

function addSupport(group: number) {
  const id = supportPick.value[group];
  const gem = supportLists.value[group]?.find((g) => g.id === id);
  if (gem) void edit("add_support", { group, gemId: gem.id }, `added ${gem.name}`);
}

async function searchPassives() {
  const text = passiveSearch.value.trim();
  if (text.length < 2) {
    passiveHits.value = [];
    return;
  }
  const reply = await invoke<{ passives: PassiveHit[] }>("pob_edit", { action: "search_passives", args: { text } });
  passiveHits.value = reply.passives;
}

function takePassive(hit: PassiveHit) {
  void edit("alloc", { node: hit.id }, `took ${hit.name}`);
}

function dropPassive(hit: PassiveHit) {
  void edit("dealloc", { node: hit.id }, `removed ${hit.name}`);
}

function saveEdits(onBranch: boolean) {
  const e = editing.value;
  let b = build.value;
  if (!e || !b || !e.changes.length) return;
  void run("Saving…", async () => {
    const xml = await invoke<string>("pob_save_xml");
    if (onBranch) b = branchFrom(b!, freeBranchName(Object.keys(b!.branches), "edit"), undefined, Date.now());
    const vid = newId();
    await invoke("lab_write_xml", { id: b!.id, version: vid, xml });
    const note = editNote.value.trim() || `Edited: ${e.changes.join(", ")}`.slice(0, 200);
    await save(commit(b!, snapshot(e.reply), vid, Date.now(), note, "edit"));
    editing.value = undefined;
  });
}

const editStats = computed(() => {
  const e = editing.value;
  if (!e) return [];
  const now = { ...e.base, stats: e.reply.stats, summary: e.reply.summary } as Version;
  return compare(e.base, now).stats.filter((s) => ["CombinedDPS", "FullDPS", "TotalEHP", "Life"].includes(s.key));
});

const staleResult = computed(
  () =>
    (passiveResult.value && passiveResult.value.versionId !== head.value?.id) ||
    (supportResult.value && supportResult.value.versionId !== head.value?.id),
);

// An AI saved a version through the AI connection.
const reload = () => void load().catch((reason) => (error.value = String(reason)));

onUnmounted(() => {
  window.removeEventListener(LAB_CHANGED, reload);
  setLabEditing(false);
});

onMounted(async () => {
  window.addEventListener(LAB_CHANGED, reload);
  try {
    pob.value = await invoke<PobStatus>("pob_status");
    folder.value = await invoke<string>("lab_folder");
    await load();
  } catch (reason) {
    error.value = String(reason);
  }
});
</script>

<template>
  <PageHeader title="Build lab">
    Keep every version of a build with a note, try ideas on branches, and compare any two
    versions with Path of Building's numbers. Like git, for builds.
  </PageHeader>

  <div class="notices">
    <Notice v-if="pob && !engineReady" tone="warn">
      The build lab uses Path of Building to read builds.
      <button type="button" class="inline-link" @click="emit('navigate', 'skilltree')">Download it on the Skill tree page</button>
      first.
    </Notice>
    <Notice v-if="error" tone="error">{{ error }}</Notice>
    <Notice v-for="n in notes" :key="n" tone="warn">{{ n }}</Notice>
    <p v-if="working" class="muted" role="status">{{ working }}</p>
  </div>

  <Group id="lab-new" title="Add a build">
    <template #help>From Path of Building, a share link, or a guide you added to the Build tracker.</template>

    <Row label="Name" for="lab-name">
      <template #help>Optional. Without one, the build is named after its class and main skill.</template>
      <input id="lab-name" v-model="importName" class="input" maxlength="80" placeholder="Assassin poison" />
    </Row>

    <Row label="Path of Building code or share link" for="lab-import">
      <template #help>
        A code from Path of Building's Import/Export tab, or a link from pobb.in, pob.codes,
        poe2db or Maxroll's Path of Building links.
      </template>
    </Row>
    <div class="code">
      <textarea
        id="lab-import"
        v-model="importText"
        class="textarea"
        rows="3"
        spellcheck="false"
        placeholder="eNrtfXtz2zay… or https://pobb.in/…"
      ></textarea>
      <button type="button" class="btn btn-primary" :disabled="!!working || !engineReady || inputKind(importText) === 'empty'" @click="importCode">
        {{ inputKind(importText) === "link" ? "Download and add" : "Add" }}
      </button>
    </div>

    <Row label="Guide from the Build tracker" for="lab-guide">
      <template #help>
        <template v-if="guides.length">
          Places the guide's passives and gems at each level you list (for example 30, 60, 90);
          each level becomes a version. Empty means the endgame tree.
        </template>
        <template v-else>
          Add a Mobalytics or Maxroll build file on the
          <button type="button" class="inline-link" @click="emit('navigate', 'build')">Build tracker</button>
          page first.
        </template>
      </template>
      <template v-if="guides.length">
        <Select id="lab-guide" :value="guideId" @change="guideId = ($event.target as HTMLSelectElement).value">
          <option v-for="g in guides" :key="g.id" :value="g.id">{{ g.fileName }}</option>
        </Select>
        <input
          v-model="guideLevels"
          class="input levels"
          placeholder="Levels: 30, 60, 90"
          aria-label="Levels"
          :aria-invalid="!!levelCheck.error"
        />
        <button type="button" class="btn" :disabled="!!working || !engineReady || !!levelCheck.error" @click="importGuide">Add</button>
      </template>
    </Row>
    <p v-if="levelCheck.error" class="field-error">{{ levelCheck.error }}</p>
  </Group>

  <Group id="lab-builds" title="Your builds">
    <template #help>Saved in {{ folder }}, one folder per build.</template>
    <EmptyState v-if="!builds.length" icon="note" title="No builds yet">
      Add one above. Every change you save later becomes a version you can go back to.
    </EmptyState>
    <ul v-else class="build-list">
      <li v-for="b in builds" :key="b.id">
        <button type="button" class="build-pick" :class="{ on: b.id === selectedId }" :aria-pressed="b.id === selectedId" @click="selectedId = b.id">
          <strong>{{ b.name }}</strong>
          <span class="muted">{{ who(headVersion(b)) }} · {{ b.versions.length }} version{{ b.versions.length === 1 ? "" : "s" }} · {{ Object.keys(b.branches).length }} branch{{ Object.keys(b.branches).length === 1 ? "" : "es" }}</span>
        </button>
      </li>
    </ul>
  </Group>

  <template v-if="build">
    <Group id="lab-build" :title="build.name">
      <template #help>{{ who(head) }}</template>
      <template #actions>
        <ConfirmButton what="this build" small @confirm="removeBuild" />
      </template>

      <Row label="Name" for="lab-rename">
        <input id="lab-rename" class="input" :value="build.name" maxlength="80" @change="rename" />
      </Row>

      <Row label="Branch" for="lab-branch">
        <template #help>
          A branch is a variant you can try without touching the others. "main" is the build you
          play.
        </template>
        <Select id="lab-branch" :value="build.current" @change="pickBranch(($event.target as HTMLSelectElement).value)">
          <option v-for="(_, name) in build.branches" :key="name" :value="name">{{ name }}</option>
        </Select>
        <button v-if="build.current !== MAIN" type="button" class="btn" :disabled="!!working" @click="mergeIntoMain">
          Make this the main build
        </button>
        <ConfirmButton v-if="build.current !== MAIN" what="this branch" small @confirm="removeBranch" />
      </Row>

      <Row label="New branch" for="lab-new-branch">
        <template #help>Starts from the newest version of "{{ build.current }}".</template>
        <input id="lab-new-branch" v-model="branchName" class="input" maxlength="40" placeholder="sandstorm" :aria-invalid="!!branchProblem" @keydown.enter="makeBranch()" />
        <button type="button" class="btn" :disabled="!!working || !branchName.trim() || !!branchProblem" @click="makeBranch()">Create</button>
      </Row>
      <p v-if="branchProblem" class="field-error">{{ branchProblem }}</p>

      <Row label="Save a new version" for="lab-version">
        <template #help>
          Change the build in Path of Building, then paste its code here with a note on what you
          changed. It goes on top of "{{ build.current }}".
        </template>
      </Row>
      <div class="code">
        <textarea id="lab-version" v-model="newText" class="textarea" rows="2" spellcheck="false" placeholder="Path of Building code or share link"></textarea>
        <div class="stack">
          <input v-model="newNote" class="input" maxlength="200" placeholder="What changed" aria-label="What changed" />
          <button type="button" class="btn btn-primary" :disabled="!!working || !engineReady || inputKind(newText) === 'empty'" @click="addVersion">Save version</button>
        </div>
      </div>
    </Group>

    <Group id="lab-history" :title="`History of ${build.current}`">
      <template #help>Newest first. Damage is for the main skill, as Path of Building calculates it.</template>
      <ol class="history">
        <li v-for="v in versions" :key="v.id" :class="{ head: v.id === head?.id }">
          <div class="what">
            <strong>{{ v.note }}</strong>
            <span class="muted">
              {{ when(v.created) }} · {{ SOURCE_TEXT[v.source] }}<template v-if="v.branch !== build.current"> · from {{ v.branch }}</template>
            </span>
          </div>
          <dl class="mini">
            <dt>DPS</dt>
            <dd>{{ stat(v, "CombinedDPS") }}</dd>
            <dt>Life</dt>
            <dd>{{ stat(v, "Life") }}</dd>
            <dt>Passives</dt>
            <dd>{{ v.summary.passives.length }}</dd>
          </dl>
          <div class="acts">
            <button type="button" class="btn btn-sm btn-quiet" @click="compareTo = v.id; compareFrom = v.parent ?? v.id">Compare</button>
            <button type="button" class="btn btn-sm btn-quiet" @click="copyCode(v)">{{ copiedId === v.id ? "Copied" : "Copy code" }}</button>
          </div>
        </li>
      </ol>
    </Group>

    <Group id="lab-edit" title="Edit">
      <template #help>
        Change the newest version of "{{ build.current }}" here and see the numbers move, then save
        the changes as one version. For items, use Path of Building and paste the code above.
      </template>
      <Row v-if="!editing" label="Start">
        <template #help>Opens the version in Path of Building's engine.</template>
        <button type="button" class="btn btn-primary" :disabled="!!working || !engineReady" @click="startEditing">Edit this version</button>
      </Row>
      <template v-else>
        <div class="pad live">
          <span v-for="s in editStats" :key="s.key">
            {{ s.label }} <strong>{{ s.to === undefined ? "–" : stat({ ...editing.base, stats: editing.reply.stats } as Version, s.key) }}</strong>
            <span :class="{ good: s.better === true, bad: s.better === false }">{{ changeText(s) }}</span>
          </span>
        </div>

        <Row label="Character level" for="lab-level">
          <input id="lab-level" v-model.number="editLevel" class="input num" type="number" min="1" max="100" />
          <button type="button" class="btn" :disabled="!!working" @click="setLevel">Set</button>
        </Row>

        <div class="pad skills">
          <div v-for="(g, gi) in editing.reply.summary.skills" :key="gi" class="skill">
            <div class="skill-head">
              <strong>{{ g.label || g.gems.find((x) => !x.support)?.name || `Skill ${gi + 1}` }}</strong>
              <span v-if="g.main" class="muted"> · main skill</span>
              <button v-else type="button" class="btn btn-sm btn-quiet" :disabled="!!working" @click="setMainSkill(gi + 1, g.gems.find((x) => !x.support)?.name ?? `skill ${gi + 1}`)">Make main</button>
            </div>
            <ul>
              <li v-for="(gem, si) in g.gems" :key="si">
                <span :class="{ muted: gem.support }">{{ gem.name }}</span>
                <button type="button" class="btn btn-sm btn-quiet" :aria-label="`Remove ${gem.name}`" :disabled="!!working" @click="removeGem(gi + 1, si + 1, gem.name)">Remove</button>
              </li>
            </ul>
            <div class="add-support">
              <button v-if="!supportLists[gi + 1]" type="button" class="btn btn-sm" :disabled="!!working" @click="loadSupports(gi + 1)">Add a support…</button>
              <template v-else-if="supportLists[gi + 1].length">
                <Select :value="supportPick[gi + 1]" :aria-label="`Support for skill ${gi + 1}`" @change="supportPick = { ...supportPick, [gi + 1]: ($event.target as HTMLSelectElement).value }">
                  <option v-for="sup in supportLists[gi + 1]" :key="sup.id" :value="sup.id">{{ sup.name }}{{ sup.lineage ? " (lineage)" : "" }}</option>
                </Select>
                <button type="button" class="btn btn-sm" :disabled="!!working" @click="addSupport(gi + 1)">Add</button>
              </template>
              <span v-else class="muted">No support fits this skill.</span>
            </div>
          </div>
        </div>

        <Row label="Passives" for="lab-passive-search">
          <template #help>Find a passive by name to take it (with the points on the way) or remove it.</template>
          <input id="lab-passive-search" v-model="passiveSearch" class="input" placeholder="Lightning, Raw Power…" @input="searchPassives" />
        </Row>
        <ul v-if="passiveHits.length" class="pad hits">
          <li v-for="h in passiveHits" :key="h.id">
            <span>
              <strong>{{ h.name }}</strong>
              <span class="muted"> · {{ h.kind === "Normal" ? "small" : h.kind.toLowerCase() }}<template v-if="h.cost"> · {{ h.cost }} point{{ h.cost === 1 ? "" : "s" }}</template></span>
              <span v-if="h.stats?.length" class="muted small"><br />{{ h.stats.join(" · ") }}</span>
            </span>
            <button v-if="h.allocated" type="button" class="btn btn-sm btn-quiet" :disabled="!!working" @click="dropPassive(h)">Remove</button>
            <button v-else-if="h.cost" type="button" class="btn btn-sm" :disabled="!!working" @click="takePassive(h)">Take</button>
            <span v-else class="muted small">out of reach</span>
          </li>
        </ul>

        <Row label="Save" for="lab-edit-note">
          <template #help>
            <template v-if="editing.changes.length">Changes: {{ editing.changes.join(", ") }}.</template>
            <template v-else>No changes yet.</template>
          </template>
          <input id="lab-edit-note" v-model="editNote" class="input" maxlength="200" placeholder="What changed (optional)" />
        </Row>
        <div class="pad acts">
          <button type="button" class="btn btn-primary" :disabled="!!working || !editing.changes.length" @click="saveEdits(false)">Save on {{ build.current }}</button>
          <button type="button" class="btn" :disabled="!!working || !editing.changes.length" @click="saveEdits(true)">Save on a new branch</button>
          <button type="button" class="btn btn-quiet" :disabled="!!working" @click="editing = undefined">Cancel</button>
        </div>
      </template>
    </Group>

    <Group id="lab-explore" title="Explorer">
      <template #help>
        Path of Building tries changes on the newest version of "{{ build.current }}" and ranks them
        by your goal. It only knows what Path of Building models, so check a result in game before
        you spend currency on it.
      </template>

      <Row label="Improve" for="lab-goal">
        <template #help>{{ GOALS.find((g) => g.stat === goalStat)?.help }}</template>
        <Select id="lab-goal" :value="goalStat" @change="goalStat = ($event.target as HTMLSelectElement).value">
          <option v-for="g in GOALS" :key="g.stat" :value="g.stat">{{ g.label }}</option>
        </Select>
      </Row>
      <Row label="Keep resistances">
        <template #help>Fire, cold and lightning stay at 75%, or where they are now if lower.</template>
        <Toggle :checked="keepResists" label="Keep resistances" @change="keepResists = $event" />
      </Row>
      <Row label="Keep life">
        <template #help>Life does not drop below what this version has.</template>
        <Toggle :checked="keepLife" label="Keep life" @change="keepLife = $event" />
      </Row>

      <Row label="Next passive points" for="lab-points">
        <template #help>
          Picks the best passive one at a time, counting the points on the way to it (up to
          {{ depth }} away), until the points are spent.
        </template>
        <input id="lab-points" v-model.number="points" class="input num" type="number" min="1" max="40" aria-label="Points to spend" />
        <button type="button" class="btn btn-primary" :disabled="!!working || !engineReady" @click="explorePlan('passives')">Find passives</button>
      </Row>
      <Row label="Ascendancy points">
        <template #help>Plans the ascendancy points this version has left, best first.</template>
        <button type="button" class="btn" :disabled="!!working || !engineReady" @click="explorePlan('ascendancy')">Find ascendancy</button>
      </Row>
      <Row label="Move spent points" for="lab-move">
        <template #help>
          Takes back the passives that give the least for your goal and spends those points again.
          Shown only if the result is better.
        </template>
        <input id="lab-move" v-model.number="movePoints" class="input num" type="number" min="1" max="30" aria-label="Points to move" />
        <button type="button" class="btn" :disabled="!!working || !engineReady" @click="explorePlan('respec')">Find a better layout</button>
      </Row>
      <Row label="Support gems">
        <template #help>Tries every support that fits the main skill in each support slot.</template>
        <button type="button" class="btn btn-primary" :disabled="!!working || !engineReady" @click="exploreSupports">Find supports</button>
      </Row>

      <div v-if="staleResult" class="pad"><Notice tone="warn">These results are for an older version. Run the explorer again.</Notice></div>

      <div v-if="passiveResult" class="results">
        <h3>
          <template v-if="passiveResult.kind === 'respec'">Moved {{ passiveResult.pointsFreed }} points</template>
          <template v-else-if="passiveResult.kind === 'ascendancy'">{{ passiveResult.ascendancy }}: {{ passiveResult.pointsSpent }} ascendancy point{{ passiveResult.pointsSpent === 1 ? "" : "s" }}</template>
          <template v-else>Passive plan: {{ passiveResult.pointsSpent }} point{{ passiveResult.pointsSpent === 1 ? "" : "s" }}</template>,
          {{ goalLabel.toLowerCase() }} {{ gainText(planGain(passiveResult), passiveResult.start) }}
        </h3>
        <p v-if="passiveResult.kind === 'respec' && !passiveResult.improved" class="muted">
          No better layout found: every passive taken back cost more than the points bought back.
        </p>
        <p v-else-if="!passiveResult.plan.length" class="muted">
          No passive within reach improves this goal<template v-if="keepResists || keepLife"> without breaking a limit</template>.
        </p>
        <template v-else>
          <template v-if="passiveResult.removed?.length">
            <p class="sub">Take back</p>
            <ul class="plan">
              <li v-for="r in passiveResult.removed" :key="r.id" class="remove">
                {{ r.passives.join(", ") }}
                <span class="muted"> · {{ r.cost }} point{{ r.cost === 1 ? "" : "s" }}</span>
                <span class="gain">{{ gainText(-r.loss, passiveResult.start) }}</span>
              </li>
            </ul>
            <p class="sub">Spend on</p>
          </template>
          <ol class="plan">
            <li v-for="p in passiveResult.plan" :key="p.id">
              <strong>{{ p.name }}</strong>
              <span class="muted"> · {{ p.cost }} point{{ p.cost === 1 ? "" : "s" }}<template v-if="p.cost > 1">: {{ pathText(p.path) }}</template></span>
              <span class="good gain">{{ gainText(p.gain, passiveResult.start) }}</span>
            </li>
          </ol>
        </template>
        <p class="muted small">
          {{ passiveResult.tried.toLocaleString("en") }} tries<template v-if="passiveResult.timedOut">, stopped at the time limit</template>.
        </p>
        <div v-if="passiveResult.result" class="acts">
          <button type="button" class="btn" :disabled="!!working" @click="savePlan(false)">Save on {{ build.current }}</button>
          <button type="button" class="btn" :disabled="!!working" @click="savePlan(true)">Save on a new branch</button>
        </div>
      </div>

      <div v-if="supportResult" class="results">
        <h3>Supports for {{ supportResult.skill ?? "the main skill" }}</h3>
        <p v-if="!supportResult.swaps.length" class="muted">No support fits the main skill.</p>
        <ol v-else class="swaps">
          <li v-for="s in supportResult.swaps.slice(0, 10)" :key="s.slot + s.gemId">
            <span>
              <strong>{{ s.to }}</strong> instead of {{ s.from }}
              <span :class="{ good: s.gain > 0, bad: s.gain < 0 }"> {{ gainText(s.gain, supportResult.start) }}</span>
              <span v-if="s.lineage" class="muted"> · lineage gem (rare)</span>
              <span v-if="s.broken.length" class="bad"> · {{ brokenText(s.broken) }}</span>
            </span>
            <span class="acts">
              <button type="button" class="btn btn-sm btn-quiet" :disabled="!!working" @click="useSwap(s, false)">Use</button>
              <button type="button" class="btn btn-sm btn-quiet" :disabled="!!working" @click="useSwap(s, true)">Use on a branch</button>
            </span>
          </li>
        </ol>
        <p class="muted small">
          {{ supportResult.tried.toLocaleString("en") }} tries<template v-if="supportResult.timedOut">, stopped at the time limit</template>.
        </p>
      </div>
    </Group>

    <Group id="lab-compare" title="Compare two versions">
      <template #help>Any two versions, from any branch.</template>
      <Row label="From" for="lab-from">
        <Select id="lab-from" :value="compareFrom" @change="compareFrom = ($event.target as HTMLSelectElement).value">
          <option v-for="v in build.versions" :key="v.id" :value="v.id">{{ v.branch }}: {{ versionLabel(v) }}</option>
        </Select>
      </Row>
      <Row label="To" for="lab-to">
        <Select id="lab-to" :value="compareTo" @change="compareTo = ($event.target as HTMLSelectElement).value">
          <option v-for="v in build.versions" :key="v.id" :value="v.id">{{ v.branch }}: {{ versionLabel(v) }}</option>
        </Select>
      </Row>

      <p v-if="!comparison" class="muted pad">Pick two different versions.</p>
      <div v-else class="diff">
        <table class="stats">
          <thead>
            <tr><th scope="col">Stat</th><th scope="col">From</th><th scope="col">To</th><th scope="col">Change</th></tr>
          </thead>
          <tbody>
            <tr v-for="s in comparison.result.stats" :key="s.key">
              <th scope="row">{{ s.label }}</th>
              <td>{{ s.from === undefined ? "–" : stat(comparison.from, s.key) }}</td>
              <td>{{ s.to === undefined ? "–" : stat(comparison.to, s.key) }}</td>
              <td :class="{ good: s.better === true, bad: s.better === false }">{{ changeText(s) }}</td>
            </tr>
          </tbody>
        </table>

        <p v-if="comparison.result.same" class="muted">Same passives, skills and items.</p>
        <div v-else class="lists">
          <section v-if="comparison.result.passivesAdded.length || comparison.result.passivesRemoved.length">
            <h3>Passives ({{ comparison.result.pointsFrom }} → {{ comparison.result.pointsTo }})</h3>
            <ul>
              <li v-for="p in comparison.result.passivesAdded" :key="'+' + p.name" class="add">+ {{ p.name }}<template v-if="p.count > 1"> ×{{ p.count }}</template></li>
              <li v-for="p in comparison.result.passivesRemoved" :key="'-' + p.name" class="remove">− {{ p.name }}<template v-if="p.count > 1"> ×{{ p.count }}</template></li>
            </ul>
          </section>
          <section v-if="comparison.result.skillsAdded.length || comparison.result.skillsRemoved.length || comparison.result.supportsChanged.length">
            <h3>Skills</h3>
            <ul>
              <li v-for="s in comparison.result.skillsAdded" :key="'+' + s" class="add">+ {{ s }}</li>
              <li v-for="s in comparison.result.skillsRemoved" :key="'-' + s" class="remove">− {{ s }}</li>
              <li v-for="s in comparison.result.supportsChanged" :key="'~' + s.skill">
                {{ s.skill }}:
                <span v-for="a in s.added" :key="'+' + a" class="add sep">+ {{ a }}</span>
                <span v-for="r in s.removed" :key="'-' + r" class="remove sep">− {{ r }}</span>
              </li>
            </ul>
          </section>
          <section v-if="comparison.result.itemsChanged.length">
            <h3>Items</h3>
            <ul>
              <li v-for="i in comparison.result.itemsChanged" :key="i.slot">
                {{ i.slot }}: {{ i.from ?? "empty" }} → {{ i.to ?? "empty" }}
              </li>
            </ul>
          </section>
        </div>
      </div>
      <div v-if="warnings.length" class="pad">
        <Notice tone="warn">
          Path of Building does not count everything in this version, so its numbers are lower or
          higher than in the game:
          <ul class="warn-list">
            <li v-for="w in warnings" :key="w">{{ w }}</li>
          </ul>
        </Notice>
      </div>
    </Group>
  </template>

  <LabAiGroup :settings="settings" @save="emit('saveAi', $event)" />
</template>

<style scoped>
.notices:empty {
  display: none;
}

.notices {
  display: grid;
  gap: var(--s2);
  margin-bottom: var(--s4);
}

.code {
  display: flex;
  gap: var(--s2);
  align-items: flex-start;
  padding: 0 var(--s4) var(--s3);
}

.code .textarea {
  flex: 1;
  font-family: var(--font-mono);
  font-size: var(--text-sm);
}

.stack {
  display: grid;
  gap: var(--s2);
  min-width: 220px;
}

.levels {
  width: 160px;
}

.field-error {
  margin: 0 var(--s4) var(--s3);
  color: var(--avoid);
}

.build-list,
.history {
  list-style: none;
  margin: 0;
  padding: 0 var(--s4) var(--s3);
  display: grid;
  gap: var(--s2);
}

.build-pick {
  display: grid;
  gap: 2px;
  width: 100%;
  text-align: left;
  padding: var(--s2) var(--s3);
  border: 1px solid var(--grain);
  border-radius: var(--radius);
  background: transparent;
  color: var(--text);
  cursor: pointer;
}

.build-pick.on {
  background: var(--label);
  color: var(--ink);
  border-color: var(--label);
}

.build-pick.on .muted {
  color: inherit;
  opacity: 0.75;
}

.history li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--s2) var(--s4);
  padding: var(--s2) 0;
  border-top: 1px solid var(--grain);
}

.history li.head .what strong::after {
  content: " · newest";
  font-weight: 400;
  color: var(--text-2);
}

.what {
  flex: 1 1 240px;
  display: grid;
  gap: 2px;
  min-width: 0;
}

.mini {
  display: grid;
  grid-template-columns: repeat(3, max-content max-content);
  gap: 0 var(--s2);
  margin: 0;
  font-variant-numeric: tabular-nums;
}

.mini dt {
  color: var(--text-2);
}

.mini dd {
  margin: 0 var(--s3) 0 0;
}

.acts {
  display: flex;
  gap: var(--s1);
}

.pad {
  padding: 0 var(--s4) var(--s3);
}

.diff {
  padding: var(--s2) var(--s4) var(--s3);
  display: grid;
  gap: var(--s4);
}

.stats {
  border-collapse: collapse;
  font-variant-numeric: tabular-nums;
}

.stats th,
.stats td {
  padding: var(--s1) var(--s3) var(--s1) 0;
  text-align: right;
}

.stats th[scope="row"],
.stats thead th:first-child {
  text-align: left;
  font-weight: 400;
  color: var(--text-2);
}

.good {
  color: var(--ok);
}

.bad {
  color: var(--avoid);
}

.lists {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: var(--s4);
}

.lists h3 {
  margin: 0 0 var(--s1);
  font-size: var(--text-sm);
  color: var(--text-2);
}

.lists ul {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 2px;
}

.add {
  color: var(--ok);
}

.remove {
  color: var(--avoid);
}

.sep + .sep::before {
  content: ", ";
  color: var(--text-2);
}

.num {
  width: 80px;
}

.results {
  padding: var(--s2) var(--s4) var(--s3);
  border-top: 1px solid var(--grain);
}

.results h3 {
  margin: 0 0 var(--s2);
  font-size: var(--text-md);
}

.plan,
.swaps {
  margin: 0 0 var(--s2);
  padding-left: var(--s4);
  display: grid;
  gap: var(--s1);
}

.swaps li {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: var(--s2);
}

.gain {
  margin-left: var(--s2);
}

.sub {
  margin: var(--s2) 0 var(--s1);
  color: var(--text-2);
  font-size: var(--text-sm);
}

.live {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s2) var(--s5);
  padding-top: var(--s3);
  font-variant-numeric: tabular-nums;
}

.live span span {
  margin-left: var(--s1);
}

.skills {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: var(--s3);
  padding-top: var(--s3);
}

.skill {
  border: 1px solid var(--grain);
  border-radius: var(--radius);
  padding: var(--s2) var(--s3);
}

.skill-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--s2);
}

.skill ul,
.hits {
  list-style: none;
  margin: var(--s1) 0;
  padding: 0;
  display: grid;
  gap: 2px;
}

.skill li,
.hits li {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--s2);
}

.hits {
  padding: 0 var(--s4) var(--s3);
}

.add-support {
  display: flex;
  gap: var(--s2);
  align-items: center;
  margin-top: var(--s1);
}

.small {
  font-size: var(--text-sm);
}

.warn-list {
  margin: var(--s1) 0 0;
  padding-left: var(--s4);
}

.muted {
  color: var(--text-2);
}
</style>
