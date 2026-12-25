<script lang="ts">
// The build that was open, so coming back to the page returns to it.
let lastOpen = "";
// Path of Building is checked for a newer version once, the first time the page opens.
let checkedForUpdate = false;
</script>

<script setup lang="ts">
// My builds and the build page. There is no edit mode: every change goes through the engine
// and is saved as a step (src/lab/steps.ts), so it can be undone, compared or branched from.
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { computed, onMounted, onUnmounted, ref, shallowRef, watch } from "vue";
import { parseBuild } from "../build/build-file.ts";
import { loadLibrary, STORE } from "../build/tracker.ts";
import { character, type Catalog, type Character } from "../lab/character.ts";
import { exclusive, refreshVersion, storedBuilds, updateBuild } from "../lab/engine-queue.ts";
import { branchFrom, changeText, commit, compare, deleteBranch, dropVersions, formatStat, history, MAIN, merge, newId, startBuild, switchBranch, unreachable, writeBuild, type LabBuild, type Snapshot, type Version, type VersionSource } from "../lab/history.ts";
import { plannerRequest } from "../lab/import.ts";
import { LAB_CHANGED } from "../lab/mcp-tools.ts";
import { carryNumbers, lacksStats, snapshotOf, spiritCheck, type EngineReply, type Numbers } from "../lab/numbers.ts";
import { branchLabel, comparedWith, nextBranchName, pointCheck, record, renameBranch, select, stepBack, stepForward, togglePin, viewed } from "../lab/steps.ts";
import type { ClassInfo, PobStatus } from "../planner/engine.ts";
import type { Settings } from "../settings.ts";
import ConfirmButton from "../ui/ConfirmButton.vue";
import Icon from "../ui/Icon.vue";
import Notice from "../ui/Notice.vue";
import BuildGear from "./BuildGear.vue";
import BuildHistory from "./BuildHistory.vue";
import BuildHome from "./BuildHome.vue";
import BuildImprove from "./BuildImprove.vue";
import BuildSkills from "./BuildSkills.vue";
import BuildStats from "./BuildStats.vue";
import CharacterTree from "./CharacterTree.vue";
import ClassArt from "./ClassArt.vue";
import EngineGroup from "./EngineGroup.vue";

defineProps<{ settings: Settings }>();
const emit = defineEmits<{ navigate: [page: string]; savePlanner: [planner: Settings["planner"]] }>();

interface ImportReply extends EngineReply {
  missingPassives?: string[];
  missingGems?: string[];
  unreachedPassives?: string[];
}

const TABS = ["Gear and skills", "Passive tree", "All stats"] as const;
const tab = ref<(typeof TABS)[number]>("Gear and skills");
const pob = ref<PobStatus>();
const classes = ref<ClassInfo[]>([]);
const guides = loadLibrary(localStorage.getItem(STORE)).builds;
const builds = shallowRef<LabBuild[]>([]);
const openId = ref("");
const error = ref("");
const notes = ref<string[]>([]);
const working = ref("");
const copied = ref("");
const engine = computed(() => !!pob.value?.installed && !!pob.value?.runtimeReady);

const build = computed(() => builds.value.find((b) => b.id === openId.value));
const step = computed(() => build.value && viewed(build.value));
const compared = computed(() => (build.value && comparedWith(build.value)) ?? step.value);
const first = computed(() => build.value && history(build.value).at(-1));
const back = computed(() => build.value && stepBack(build.value));
const forward = computed(() => build.value && stepForward(build.value));

// ---- Saving ----

const reason = (e: unknown) => String(e instanceof Error ? e.message : e);

async function run(what: string, task: () => Promise<void>) {
  if (working.value) return;
  working.value = what;
  error.value = "";
  notes.value = [];
  try {
    // One at a time with the background numbers and the AI connection.
    await exclusive(task);
  } catch (e) {
    error.value = reason(e);
  } finally {
    working.value = "";
  }
}

function put(next: LabBuild) {
  builds.value = [next, ...builds.value.filter((b) => b.id !== next.id)].sort((a, b) => b.updated - a.updated);
}
async function save(next: LabBuild) {
  await invoke("lab_write", { id: next.id, json: writeBuild(next) });
  put(next);
}
async function saveXml(id: string, xml: string): Promise<string> {
  const version = newId();
  await invoke("lab_write_xml", { id, version, xml });
  return version;
}
async function load() {
  builds.value = (await storedBuilds()).sort((a, b) => b.updated - a.updated);
  if (!build.value) openId.value = "";
}

/** Changes the open build's history. This does not wait for the engine. */
async function arrange(change: (b: LabBuild) => LabBuild | undefined) {
  if (working.value) return;
  error.value = "";
  try {
    const next = await updateBuild(openId.value, change);
    if (next) put(next);
  } catch (e) {
    error.value = reason(e);
    void load();
  }
}

/** Saves what the engine made of a step as the next step. */
async function keep(id: string, from: string, reply: EngineReply & { xml: string }, note: string, source: VersionSource, topic?: string) {
  const version = await saveXml(id, reply.xml);
  const next = await updateBuild(id, (b) => record(b, snapshotOf(reply), version, Date.now(), note, source, topic, from));
  if (next) put(next);
  return version;
}

// ---- The open character ----

// What the engine said about the last few steps, so going back to one is immediate.
const characters = shallowRef(new Map<string, Character>());
const catalog = shallowRef<Catalog>();
const live = computed(() => (step.value ? characters.value.get(step.value.id) : undefined));
// While another step opens, the tree stays with the last one instead of jumping away.
const shownTree = shallowRef<Character>();
watch(live, (now) => now && (shownTree.value = now));
function remember(id: string, reply: Character) {
  characters.value = new Map([...characters.value, [id, reply] as const].slice(-20));
}

async function openCharacter() {
  const id = openId.value, at = step.value?.id;
  if (!engine.value || !at || characters.value.has(at)) return;
  try {
    await exclusive(async () => {
      if (openId.value !== id || step.value?.id !== at || characters.value.has(at)) return;
      const xml = await invoke<string>("lab_read_xml", { id, version: at });
      const { catalog: found, ...reply } = await character<Character & { catalog: Catalog }>("open", xml);
      catalog.value = found;
      remember(at, { ...reply, xml });
    });
  } catch (e) {
    error.value = `Could not open this step in Path of Building: ${reason(e)}`;
  }
}

function edit(op: string, args: Record<string, unknown>, note: string, topic: string) {
  const id = openId.value, from = step.value;
  if (!from) return;
  void run("Calculating…", async () => {
    const xml = characters.value.get(from.id)?.xml ?? (await invoke<string>("lab_read_xml", { id, version: from.id }));
    const reply = await character(op, xml, args);
    // Gear says what went on and came off, since a pasted or copied item has no name before.
    const gear = op === "equip" ? compare(from, { ...from, stats: reply.stats, summary: reply.summary }).itemsChanged.find((i) => i.to) : undefined;
    const said = note || (gear ? `Equipped ${gear.to}` : "Changed an item");
    remember(await keep(id, from.id, reply, said, "edit", topic || (gear && `gear:${gear.slot}`)), reply);
  });
}

function take(reply: EngineReply & { xml: string }, note: string, from: string) {
  const id = openId.value;
  void run("Saving…", async () => void (await keep(id, from, reply, note.replace(/^Explorer: /, ""), "explorer")));
}

// ---- Numbers of every skill, a few seconds behind the change ----

let known: { build: string; numbers: Numbers; summary: Version["summary"] } | undefined;
const settled = computed(() => !!step.value?.numbers);
const numbers = computed<Numbers>(() => {
  const at = step.value;
  if (!at) return { skills: [], slots: [], inventory: [], assumptions: [] };
  if (at.numbers) known = { build: openId.value, numbers: at.numbers, summary: at.summary };
  return at.numbers ?? carryNumbers(known?.build === openId.value ? known : undefined, at.summary);
});
const gear = computed(() => live.value ?? numbers.value);

const failed = new Set<string>();
let refreshing = false;
let alive = true;
let timer: number | undefined;

async function refreshNumbers() {
  if (refreshing) return;
  refreshing = true;
  try {
    while (alive && engine.value && !working.value) {
      const b = build.value, at = step.value;
      if (!b || !at) break;
      const full = (!at.numbers || lacksStats(at)) && !failed.has(at.id);
      const target = full ? at : b.versions.find((v) => lacksStats(v) && !failed.has(v.id));
      if (!target) break;
      try {
        await exclusive(async () => {
          // The player went on while this waited for its turn.
          if (full && step.value?.id !== target.id) return;
          const next = await refreshVersion(b.id, target.id, full, true);
          if (next === "later") return;
          if (next) put(next);
          const done = next?.versions.find((v) => v.id === target.id);
          if (!done || lacksStats(done)) failed.add(target.id);
        });
      } catch (e) {
        failed.add(target.id);
        error.value = `Could not work out the numbers of "${target.note}": ${reason(e)}`;
      }
    }
  } finally {
    refreshing = false;
  }
}

watch(
  () => [openId.value, step.value?.id, engine.value, working.value],
  () => {
    lastOpen = openId.value;
    clearTimeout(timer);
    if (working.value) return;
    void openCharacter();
    // Waits a moment, so several changes in a row do not each wait for every skill.
    timer = window.setTimeout(() => void refreshNumbers(), step.value?.stats.MainDamage === undefined ? 0 : 1500);
  },
);

// ---- Number bar ----

const bar = computed(() => {
  const now = step.value, before = compared.value;
  if (!now || !before) return [];
  const changes = compare(before, now).stats;
  const main = numbers.value.skills.find((s) => s.main)?.name;
  const tile = (key: string, label: string) => {
    const change = changes.find((c) => c.key === key);
    const text = now.id === before.id ? "" : !change ? "counted another way" : changeText(change).replace(/^same$/, "no change");
    return { label, value: formatStat(key, now.stats[key]), change: text, tone: change?.better === undefined ? "" : change.better ? "good" : "bad" };
  };
  const tiles = [
    now.stats.FightDamage && (now.stats.ImpaleDamage || now.stats.WhispersDamage || !now.stats.MainPerUse || numbers.value.fight?.second)
      ? tile("FightDamage", numbers.value.fight?.second ? "Damage, both skills" : main ? `${main}, all damage` : "All damage")
      : tile("MainDamage", `${main ? `${main} damage` : "Damage"}${now.stats.MainPerUse ? " per use" : ""}`),
    tile("TotalEHP", "Effective life"),
    tile("Life", "Life"),
    tile("EnergyShield", "Energy shield"),
  ];
  const spirit = spiritCheck(now);
  if (spirit) tiles.push({ label: "Spirit needed", value: `${Math.round(spirit.needed)} of ${Math.round(spirit.have)}`, change: spirit.short ? `${Math.round(spirit.short)} too much` : "fits", tone: spirit.short ? "warn" : "good" });
  return tiles;
});
const points = computed(() => step.value && pointCheck(step.value, first.value));
const lostRewards = computed(() => {
  const free = (v?: Version) => v?.summary.passives.filter((p) => p.free).length ?? 0;
  return Math.max(0, free(first.value) - free(step.value));
});

// ---- Build actions ----

function rename(event: Event) {
  const field = event.target as HTMLInputElement;
  const name = field.value.trim();
  if (name && name !== build.value?.name) arrange((b) => ({ ...b, name, updated: Date.now() }));
  else field.value = build.value?.name ?? "";
}
function setLevel(event: Event) {
  const level = (event.target as HTMLInputElement).valueAsNumber;
  if (level >= 1 && level <= 100 && level !== step.value?.level) edit("set_level", { level }, `Level ${level}`, "level");
}
async function copyCode(v: Version) {
  const id = openId.value;
  await run("Copying…", async () => {
    const xml = await invoke<string>("lab_read_xml", { id, version: v.id });
    await navigator.clipboard.writeText(await invoke<string>("lab_code", { xml }));
    copied.value = v.id;
    setTimeout(() => (copied.value = ""), 2000);
  });
}
function promote() {
  const id = openId.value;
  const from = build.value?.current ?? MAIN, head = build.value?.branches[from];
  if (from === MAIN || !head) return;
  void run("Saving…", async () => {
    const version = await saveXml(id, await invoke<string>("lab_read_xml", { id, version: head }));
    const next = await updateBuild(id, (b) => merge(b, from, MAIN, version, Date.now(), `Took over ${from}`));
    if (next) put(next);
  });
}
function removeBranch() {
  const id = openId.value, name = build.value?.current ?? MAIN;
  if (name === MAIN) return;
  void run("Deleting…", async () => {
    let gone: string[] = [];
    // The history first: a leftover file does no harm, a step without its file would.
    const next = await updateBuild(id, (b) => {
      const rest = deleteBranch(b, name);
      gone = unreachable(rest);
      return dropVersions(rest, gone);
    });
    if (next) put(next);
    if (gone.length) await invoke("lab_delete_xml", { id, versions: gone });
  });
}
function removeBuild() {
  const id = openId.value;
  void run("Deleting…", async () => {
    await invoke("lab_delete", { id });
    builds.value = builds.value.filter((b) => b.id !== id);
    openId.value = "";
  });
}
function duplicate() {
  const b = build.value, at = step.value;
  if (!b || !at) return;
  void run("Copying…", async () => {
    const xml = await invoke<string>("lab_read_xml", { id: b.id, version: at.id });
    const { className, ascendancy, level, pobVersion, stats, summary } = at;
    const copy: Snapshot = { className, ascendancy, level, pobVersion, stats, summary, numbers: at.numbers };
    await create(`${b.name} copy`, copy, xml, at.source, `Copied from ${b.name}: ${at.note}`);
  });
}

async function create(name: string, snapshot: Snapshot, xml: string, source: VersionSource, note: string) {
  const id = newId();
  const version = await saveXml(id, xml);
  await save(startBuild(id, name, Date.now(), snapshot, version, source, note));
  open(id);
  return version;
}
function open(id: string) {
  // Passives differ by class, so another build needs its own list.
  if (id !== openId.value) {
    characters.value = new Map();
    shownTree.value = undefined;
  }
  openId.value = id;
  tab.value = "Gear and skills";
}
function defaultName(reply: EngineReply): string {
  const who = reply.ascendancy ?? reply.class ?? "Build";
  const main = reply.summary?.skills.find((s) => s.main)?.gems.find((g) => !g.support)?.name;
  return main ? `${who} ${main}` : who;
}
async function openText(text: string) {
  const { xml, site } = await invoke<{ xml: string; site: string | null }>("lab_resolve", { text });
  return { xml, site, reply: await invoke<ImportReply>("pob_load_xml", { xml }) };
}
function importCode(text: string) {
  void run("Importing…", async () => {
    const { xml, site, reply } = await openText(text);
    await create(defaultName(reply), snapshotOf(reply), xml, site ? "link" : "code", site ? `Imported from ${site}` : "Imported from a Path of Building code");
  });
}
function pasteStep(text: string, note: string) {
  const id = openId.value, from = step.value?.id;
  if (!from) return;
  void run("Reading the code…", async () => {
    const { xml, site, reply } = await openText(text);
    await keep(id, from, { ...reply, xml }, note.trim() || "Changed in Path of Building", site ? "link" : "paste");
  });
}
function createBlank(className: string, ascendancy: string) {
  void run("Creating…", async () => {
    const { catalog: found, ...reply } = await character<Character & { catalog: Catalog }>("open", undefined, { class: className, ascendancy: ascendancy || undefined });
    catalog.value = found;
    remember(await create(defaultName(reply), snapshotOf(reply), reply.xml, "blank", "New character"), reply);
  });
}
function importGuide(guideId: string, levels: (number | undefined)[]) {
  const entry = guides.find((g) => g.id === guideId);
  if (!entry) return;
  void run("Placing the guide's passives and gems…", async () => {
    const guide = parseBuild(entry.file);
    const id = newId();
    const problems = new Set<string>();
    let next: LabBuild | undefined;
    for (const level of levels) {
      const reply = await invoke<ImportReply>("pob_from_planner", { request: plannerRequest(guide, level as number) });
      const version = await saveXml(id, await invoke<string>("pob_save_xml"));
      const note = `Guide at level ${level}`;
      next = next ? commit(next, snapshotOf(reply), version, Date.now(), note, "guide") : startBuild(id, guide.name || defaultName(reply), Date.now(), snapshotOf(reply), version, "guide", note);
      if (reply.missingPassives?.length) problems.add(`${reply.missingPassives.length} passives in the file are not on Path of Building's tree.`);
      if (reply.unreachedPassives?.length) problems.add(`Some passives do not connect to the rest of the tree, so they were left out: ${reply.unreachedPassives.slice(0, 5).join(", ")}.`);
      if (reply.missingGems?.length) problems.add(`Path of Building does not know these gems: ${reply.missingGems.join(", ")}.`);
    }
    if (!next) return;
    await save(next);
    open(id);
    notes.value = [...problems, "Guide files hold no rare gear, so damage and defences are without items until you add them."];
  });
}

const move = (next?: LabBuild) => next && arrange((b) => ({ ...b, current: next.current, at: next.at }));
function keys(e: KeyboardEvent) {
  if (!build.value || !(e.ctrlKey || e.metaKey) || (e.target as HTMLElement).closest("input, textarea, select")) return;
  const key = e.key.toLowerCase();
  const redo = key === "y" || (key === "z" && e.shiftKey);
  if (!redo && key !== "z") return;
  e.preventDefault();
  move(redo ? forward.value : back.value);
}

async function openEngine() {
  pob.value = await invoke<PobStatus>("pob_status");
  if (!engine.value) return;
  classes.value = (await exclusive(() => invoke<{ classes: ClassInfo[] }>("pob_classes"))).classes;
  if (checkedForUpdate) return;
  checkedForUpdate = true;
  // Downloads a newer copy in the background, if the player left that on. Offline is fine.
  void invoke("pob_auto_update").catch(() => undefined);
}

// An AI saved a step through the AI connection.
const reload = () => void load().catch((e) => (error.value = reason(e)));

let unlisten: UnlistenFn | undefined;
onUnmounted(() => {
  alive = false;
  unlisten?.();
  clearTimeout(timer);
  window.removeEventListener(LAB_CHANGED, reload);
  window.removeEventListener("keydown", keys);
});
onMounted(async () => {
  window.addEventListener(LAB_CHANGED, reload);
  window.addEventListener("keydown", keys);
  unlisten = await listen<boolean>("pob://updated", ({ payload: ok }) => {
    // The newer copy may know other passives and numbers, so nothing is kept from the old one.
    if (ok) characters.value = new Map();
    void openEngine();
    void openCharacter();
  });
  try {
    openId.value = lastOpen;
    await load();
    await openEngine();
  } catch (e) {
    error.value = reason(e);
  }
});
</script>

<template>
  <div class="notices">
    <EngineGroup v-if="pob && !engine" :settings="settings" @save="emit('savePlanner', $event)" @installed="openEngine" />
    <Notice v-if="error" tone="error">{{ error }}</Notice>
    <Notice v-for="n in notes" :key="n" tone="warn">{{ n }}</Notice>
  </div>

  <template v-if="!build || !step || !compared">
    <BuildHome :builds="builds" :guides="guides" :classes="classes" :busy="!!working" :engine="engine" @open="open" @code="importCode" @guide="importGuide" @blank="createBlank" @navigate="emit('navigate', $event)" />
    <p v-if="working" class="muted" role="status">{{ working }}</p>
  </template>

  <div v-else class="page">
    <button type="button" class="btn btn-quiet btn-sm" @click="openId = ''"><Icon name="left" /> My builds</button>
    <header>
      <ClassArt :name="step.ascendancy" :fallback="step.className" />
      <div class="name">
        <h1><input :value="build.name" maxlength="80" aria-label="Name of the build" spellcheck="false" @change="rename" @keydown.enter="($event.target as HTMLInputElement).blur()" /></h1>
        <p>
          {{ step.ascendancy ?? step.className ?? "No class" }}, level
          <input class="input level" type="number" min="1" max="100" aria-label="Level" :value="step.level" :disabled="!!working || !live" @change="setLevel" />
          on <strong>{{ branchLabel(build.current) }}</strong>
        </p>
      </div>
      <span class="status" role="status">{{ working || (live || !engine ? "" : "Opening…") }}</span>
      <div class="acts">
        <button type="button" class="btn" title="Ctrl+Z" :disabled="!!working || !back" @click="move(back)">Undo</button>
        <button type="button" class="btn" title="Ctrl+Y" :disabled="!!working || !forward" @click="move(forward)">Redo</button>
        <ConfirmButton what="this build and its whole history" label="Delete build" @confirm="removeBuild" />
      </div>
    </header>

    <dl class="bar">
      <div v-for="t in bar" :key="t.label"><dt>{{ t.label }}</dt><dd>{{ t.value }}</dd><small :class="t.tone">{{ t.change || "\u00a0" }}</small></div>
    </dl>
    <Notice v-if="points?.over" tone="warn">
      <strong>Not possible in game.</strong> This step spends {{ points.spent }} passive points and this character has {{ points.limit }}, so its numbers are off.
    </Notice>
    <Notice v-if="lostRewards" tone="warn">{{ lostRewards }} campaign reward{{ lostRewards === 1 ? " that your first step had is" : "s that your first step had are" }} missing here.</Notice>

    <div class="body">
      <div class="main">
        <nav aria-label="Build pages">
          <button v-for="name in TABS" :key="name" type="button" :aria-current="tab === name ? 'page' : undefined" @click="tab = name">{{ name }}</button>
        </nav>
        <div v-if="tab === 'Gear and skills'" class="two">
          <BuildGear :gear="gear" :live="live" :summary="step.summary" :catalog="catalog" :busy="!!working" :copy-key="settings.hotkeys.copyItem" @edit="edit" />
          <BuildSkills :key="build.id" :step="step" :numbers="numbers" :settled="settled" :live="live" :catalog="catalog" :busy="!!working" @edit="edit">
            <template #main><BuildImprove kind="supports" :build-id="build.id" :step="step" :busy="!!working" :engine="engine" @take="take" /></template>
          </BuildSkills>
        </div>
        <section v-else-if="tab === 'Passive tree'" class="tree">
          <p v-if="points" class="muted">{{ points.spent }} of {{ points.limit }} points spent. Points for weapon sets I and II are spent together.</p>
          <CharacterTree v-if="shownTree && catalog" :key="build.id" :nodes="catalog.nodes" :draft="shownTree" :compared="compared" :same="compared.id === step.id" :limit="points?.limit" :busy="!!working || !live" @edit="(op, args, note) => edit(op, args, note, 'tree')">
            <span class="mini"><span v-if="points" :class="{ warn: points.over }">{{ points.spent }} of {{ points.limit }} points</span><template v-for="t in bar.slice(0, 2)" :key="t.label"> · {{ t.label }} {{ t.value }} <small :class="t.tone">{{ t.change }}</small></template></span>
          </CharacterTree>
          <p v-else class="muted">{{ engine ? "Opening the tree…" : "The tree needs Path of Building." }}</p>
          <BuildImprove kind="passives" :build-id="build.id" :step="step" :busy="!!working" :engine="engine" @take="take" />
        </section>
        <BuildStats v-else :step="step" :compared="compared" :numbers="numbers" />
      </div>
      <BuildHistory
        :build="build" :step="step" :compared="compared" :busy="!!working" :copied="copied" :engine="engine"
        @select="(id) => arrange((b) => select(b, id))"
        @compare="(id) => arrange((b) => ({ ...b, compared: id }))"
        @pin="(id) => arrange((b) => togglePin(b, id))"
        @branch="(name) => arrange((b) => switchBranch(b, name))"
        @rename="(name) => arrange((b) => renameBranch(b, b.current, name))"
        @start="arrange((b) => branchFrom(b, nextBranchName(b), viewed(b)?.id, Date.now()))"
        @copy="copyCode" @promote="promote" @remove="removeBranch" @duplicate="duplicate" @paste="pasteStep"
      />
    </div>
  </div>
</template>

<style scoped>
.notices { display: grid; gap: var(--s2); margin-bottom: var(--s3); }
.notices:empty { display: none; }
.page { container-type: inline-size; display: grid; gap: var(--s3); }
.page > .btn { justify-self: start; }
header { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2) var(--s3); }
.name { flex: 1 1 220px; min-width: 0; }
h1 { margin: 0; }
h1 input { width: 100%; margin-left: -6px; padding: 0 5px; border: 1px solid transparent; border-radius: var(--radius-sm); background: none; color: var(--text); font: 600 var(--text-xl) var(--font-display); text-overflow: ellipsis; }
h1 input:hover, h1 input:focus { border-color: var(--grain-strong); background: var(--wood-2); }
.name p { margin: 0; color: var(--text-2); }
.name strong { color: var(--text); }
.level { width: 60px; height: 26px; padding-inline: 6px; }
.status { color: var(--text-2); font-size: var(--text-sm); }
.acts { display: flex; flex-wrap: wrap; gap: var(--s2); }
.bar { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 1px; margin: 0; border: 1px solid var(--grain); border-radius: var(--radius); background: var(--wood-2); overflow: hidden; }
.bar div { min-width: 0; box-shadow: 0 0 0 1px var(--grain); padding: var(--s2) var(--s3); background: var(--wood-2); }
.bar dt { overflow: hidden; font-size: var(--text-sm); text-overflow: ellipsis; white-space: nowrap; }
.bar dd { margin: 0; font-size: var(--text-xl); font-weight: 600; font-variant-numeric: tabular-nums; }
.bar small { color: var(--text-2); font-size: var(--text-xs); }
.bar .good { color: var(--ok); }
.bar .bad { color: var(--avoid); }
.bar .warn { color: var(--warn); }
.body { display: grid; gap: var(--s3); align-items: start; }
.main { min-width: 0; }
nav { display: flex; flex-wrap: wrap; gap: var(--s1); margin-bottom: var(--s3); }
nav button { padding: var(--s2) var(--s3); border: 1px solid transparent; border-radius: var(--radius-sm); background: none; color: var(--text-2); font: inherit; cursor: pointer; }
nav button:hover { color: var(--text); }
nav button[aria-current] { border-color: var(--grain-strong); background: var(--wood-3); color: var(--text); font-weight: 600; }
.two { display: grid; gap: var(--s3); align-items: start; }
.tree { container-type: inline-size; display: grid; gap: var(--s3); min-width: 0; }
.tree > .muted { margin: 0; }
.mini { padding: 3px 10px; border: 1px solid var(--grain-strong); border-radius: var(--radius-sm); background: var(--wood-1); font-size: var(--text-sm); font-variant-numeric: tabular-nums; }
.mini .warn { color: var(--warn); }
.mini .good { color: var(--ok); }
.mini .bad { color: var(--avoid); }
@container (min-width: 620px) { .body { grid-template-columns: minmax(0, 1fr) 210px; } }
@container (min-width: 880px) { .two { grid-template-columns: minmax(0, 1fr) minmax(0, 1.05fr); } .body { grid-template-columns: minmax(0, 1fr) 230px; } }
</style>
