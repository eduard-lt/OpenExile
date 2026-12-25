<script setup lang="ts">
// Skill tree planner, step 1 (docs/PLAN.md, "Skill tree planner"): sets up the Path of
// Building engine, keeps it up to date, and lets the player try it with a blank build or a
// pasted PoB code. The tree view itself is the next step.
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { computed, onMounted, onUnmounted, ref } from "vue";
import {
  buildLine,
  progressShare,
  progressText,
  statRows,
  type BuildInfo,
  type ClassInfo,
  type PobProgress,
  type PobStatus,
} from "../planner/engine.ts";
import type { Settings } from "../settings.ts";
import Group from "../ui/Group.vue";
import Notice from "../ui/Notice.vue";
import PageHeader from "../ui/PageHeader.vue";
import Row from "../ui/Row.vue";
import Select from "../ui/Select.vue";
import Toggle from "../ui/Toggle.vue";

const props = defineProps<{ settings: Settings }>();
const emit = defineEmits<{ save: [planner: Settings["planner"]] }>();

const status = ref<PobStatus>();
const progress = ref<PobProgress | null>(null);
const error = ref("");
const checking = ref(false);

const classes = ref<ClassInfo[]>([]);
const chosenClass = ref("");
const build = ref<BuildInfo>();
const working = ref(false);
const engineError = ref("");
const code = ref("");
const copied = ref(false);

const share = computed(() => progressShare(progress.value));
const busy = computed(() => status.value?.busy ?? false);
const installed = computed(() => status.value?.installed ?? null);
const stats = computed(() => (build.value ? statRows(build.value.stats) : []));

let unlisten: UnlistenFn[] = [];

async function refresh() {
  try {
    status.value = await invoke<PobStatus>("pob_status");
  } catch (reason) {
    error.value = String(reason);
  }
}

async function check() {
  checking.value = true;
  error.value = "";
  try {
    status.value = await invoke<PobStatus>("pob_check");
  } catch (reason) {
    error.value = `Could not check for a newer Path of Building: ${reason}`;
  } finally {
    checking.value = false;
  }
}

async function install() {
  error.value = "";
  progress.value = { stage: "manifest", done: 0, total: 0, bytes: 0 };
  try {
    await refresh();
    status.value = await invoke<PobStatus>("pob_install");
    build.value = undefined;
    await loadClasses();
  } catch (reason) {
    error.value = String(reason);
  } finally {
    progress.value = null;
    await refresh();
  }
}

async function rollBack() {
  error.value = "";
  try {
    status.value = await invoke<PobStatus>("pob_roll_back");
    build.value = undefined;
  } catch (reason) {
    error.value = String(reason);
  }
}

function setAutoUpdate(on: boolean) {
  emit("save", { ...props.settings.planner, autoUpdate: on });
}

async function loadClasses() {
  if (!installed.value || !status.value?.runtimeReady) return;
  try {
    const reply = await invoke<{ classes: ClassInfo[] }>("pob_classes");
    classes.value = reply.classes;
    if (!chosenClass.value && classes.value.length) chosenClass.value = classes.value[0].name;
  } catch (reason) {
    engineError.value = String(reason);
  }
}

async function engineRun(run: () => Promise<BuildInfo>) {
  working.value = true;
  engineError.value = "";
  try {
    build.value = await run();
    if (!classes.value.length) await loadClasses();
  } catch (reason) {
    engineError.value = String(reason);
  } finally {
    working.value = false;
  }
}

function blankBuild() {
  void engineRun(() => invoke<BuildInfo>("pob_engine_check", { class: chosenClass.value || null }));
}

function loadCode() {
  void engineRun(() => invoke<BuildInfo>("pob_load_code", { code: code.value }));
}

async function copyCode() {
  engineError.value = "";
  try {
    const text = await invoke<string>("pob_export_code");
    await navigator.clipboard.writeText(text);
    copied.value = true;
    setTimeout(() => (copied.value = false), 2000);
  } catch (reason) {
    engineError.value = String(reason);
  }
}

onMounted(async () => {
  unlisten.push(await listen<PobProgress>("pob://progress", (event) => (progress.value = event.payload)));
  unlisten.push(
    await listen<boolean>("pob://updated", async () => {
      progress.value = null;
      build.value = undefined;
      await refresh();
    }),
  );
  await refresh();
  try {
    // Checks GitHub and, with auto-update on, updates an installed copy in the background.
    status.value = await invoke<PobStatus>("pob_auto_update");
  } catch {
    // Offline is fine: the installed copy keeps working.
  }
  await loadClasses();
});

onUnmounted(() => unlisten.forEach((stop) => stop()));
</script>

<template>
  <PageHeader title="Skill tree">
    Plan your passive tree with the calculations of Path of Building. This first part sets up
    the engine; the tree you can click on comes next.
  </PageHeader>

  <div class="notices">
    <Notice v-if="status && !status.runtimeReady" tone="warn">
      This copy of OpenExile was built without its Lua runtime, so Path of Building cannot run.
      Installers from GitHub include it. For your own build, run
      <code>scripts/build-luajit.ps1</code> and build again.
    </Notice>
    <Notice v-if="error" tone="error">{{ error }}</Notice>
    <Notice v-if="status?.lastError" tone="warn">
      The last automatic update did not finish, so the app kept the copy it had. {{ status.lastError }}
    </Notice>
  </div>

  <Group id="pob-engine" title="Path of Building">
    <template #help>
      Calculations by
      <strong>Path of Building Community</strong> (PoE2 version, MIT licence). OpenExile downloads
      it from Path of Building's GitHub and runs it hidden in the background. Its own app is not
      needed.
    </template>

    <Row label="Installed">
      <template #help>
        <template v-if="installed">Version {{ installed }}, in {{ status?.folder }}</template>
        <template v-else>Not downloaded yet. The first download is about 90 MB.</template>
      </template>
      <button
        v-if="!installed"
        type="button"
        class="btn btn-primary"
        :disabled="busy || !status?.runtimeReady"
        @click="install"
      >
        Download Path of Building
      </button>
      <button
        v-else-if="status?.updateAvailable"
        type="button"
        class="btn btn-primary"
        :disabled="busy"
        @click="install"
      >
        Update to {{ status.latest }}
      </button>
      <button v-else type="button" class="btn" :disabled="checking || busy" @click="check">
        {{ checking ? "Checking…" : "Check for updates" }}
      </button>
    </Row>

    <div v-if="busy || progress" class="progress" role="status">
      <div class="bar" :class="{ unknown: share == null }">
        <div class="fill" :style="{ width: `${Math.round((share ?? 0.3) * 100)}%` }"></div>
      </div>
      <p class="muted">{{ progressText(progress) || "Working…" }}</p>
    </div>

    <Row label="Update by itself">
      <template #help>
        When this page opens, a newer Path of Building is downloaded and tested before it is used.
        If the test fails, the copy you have stays.
      </template>
      <Toggle
        :checked="settings.planner?.autoUpdate ?? true"
        label="Update by itself"
        @change="setAutoUpdate"
      />
    </Row>

    <Row v-if="installed" label="Something wrong after an update?">
      <template #help>Go back to the copy you had before the last update.</template>
      <button type="button" class="btn btn-quiet" :disabled="busy" @click="rollBack">Use the previous copy</button>
    </Row>
  </Group>

  <Group v-if="installed && status?.runtimeReady" id="pob-try" title="Try the engine">
    <template #help>
      Opens a build in the hidden Path of Building and shows what it calculates. The first time
      takes a few seconds while it loads.
    </template>

    <Row label="Blank build" for="pob-class">
      <Select id="pob-class" :value="chosenClass" :disabled="working || !classes.length" @change="chosenClass = ($event.target as HTMLSelectElement).value">
        <option v-if="!classes.length" value="">Any class</option>
        <option v-for="c in classes" :key="c.name" :value="c.name">{{ c.name }}</option>
      </Select>
      <button type="button" class="btn" :disabled="working" @click="blankBuild">Open</button>
    </Row>

    <Row label="Path of Building code" for="pob-code">
      <template #help>Paste a build code from Path of Building, Mobalytics or Maxroll.</template>
    </Row>
    <div class="code">
      <textarea
        id="pob-code"
        v-model="code"
        class="textarea"
        rows="3"
        spellcheck="false"
        placeholder="eNrtfXtz2zay…"
      ></textarea>
      <button type="button" class="btn" :disabled="working || !code.trim()" @click="loadCode">Open code</button>
    </div>

    <p v-if="working" class="muted">Calculating…</p>
    <Notice v-if="engineError" tone="error">{{ engineError }}</Notice>

    <div v-if="build && !working" class="result">
      <p class="line">
        <strong>{{ buildLine(build) }}</strong>
        <span class="muted"> · Path of Building {{ build.version }}<template v-if="build.ms != null">, {{ build.ms }} ms</template></span>
      </p>
      <dl class="stats">
        <template v-for="row in stats" :key="row.label">
          <dt>{{ row.label }}</dt>
          <dd>{{ row.value }}</dd>
        </template>
      </dl>
      <button type="button" class="btn btn-sm" @click="copyCode">{{ copied ? "Copied" : "Copy as Path of Building code" }}</button>
    </div>
  </Group>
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

.progress {
  padding: 0 var(--s4) var(--s3);
}

.bar {
  height: 6px;
  border-radius: 3px;
  background: var(--wood-3);
  overflow: hidden;
}

.fill {
  height: 100%;
  background: var(--label);
  transition: width 0.2s ease;
}

.bar.unknown .fill {
  animation: slide 1.2s ease-in-out infinite;
}

@keyframes slide {
  from {
    transform: translateX(-100%);
  }
  to {
    transform: translateX(340%);
  }
}

@media (prefers-reduced-motion: reduce) {
  .bar.unknown .fill {
    animation: none;
  }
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

.result {
  padding: var(--s3) var(--s4) var(--s4);
}

.line {
  margin: 0 0 var(--s3);
}

.stats {
  display: grid;
  grid-template-columns: max-content max-content;
  gap: var(--s1) var(--s5);
  margin: 0 0 var(--s3);
}

.stats dt {
  color: var(--text-2);
}

.stats dd {
  margin: 0;
  font-variant-numeric: tabular-nums;
  text-align: right;
}

.muted {
  color: var(--text-2);
}
</style>
