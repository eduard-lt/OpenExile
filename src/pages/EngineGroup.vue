<script setup lang="ts">
// Path of Building, the engine behind My builds: the first download, updates and going back.
// On Settings, and on My builds while there is no copy yet.
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { computed, onMounted, onUnmounted, ref } from "vue";
import { progressShare, progressText, type PobProgress, type PobStatus } from "../planner/engine.ts";
import type { Settings } from "../settings.ts";
import Group from "../ui/Group.vue";
import Notice from "../ui/Notice.vue";
import Row from "../ui/Row.vue";
import Toggle from "../ui/Toggle.vue";

const props = defineProps<{ settings: Settings }>();
const emit = defineEmits<{ save: [planner: Settings["planner"]]; installed: [] }>();

const status = ref<PobStatus>();
const progress = ref<PobProgress | null>(null);
const error = ref("");
const checking = ref(false);

const share = computed(() => progressShare(progress.value));
const busy = computed(() => status.value?.busy ?? false);
const installed = computed(() => status.value?.installed ?? null);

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
    emit("installed");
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
  } catch (reason) {
    error.value = String(reason);
  }
}

function setAutoUpdate(on: boolean) {
  emit("save", { ...props.settings.planner, autoUpdate: on });
}

onMounted(async () => {
  unlisten.push(await listen<PobProgress>("pob://progress", (event) => (progress.value = event.payload)));
  unlisten.push(
    await listen<boolean>("pob://updated", async () => {
      progress.value = null;
      await refresh();
    }),
  );
  await refresh();
});

onUnmounted(() => unlisten.forEach((stop) => stop()));
</script>

<template>
  <Group id="pob-engine" title="Path of Building">
    <template #help>
      Calculations by
      <strong>Path of Building Community</strong> (PoE2 version, MIT licence). OpenExile downloads
      it from Path of Building's GitHub and runs it hidden in the background. Its own app is not
      needed.
    </template>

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
        When you open My builds, a newer Path of Building is downloaded and tested before it is used.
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
</template>

<style scoped>
.notices:empty {
  display: none;
}

.notices {
  display: grid;
  gap: var(--s2);
  padding: 0 var(--s4) var(--s3);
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

.muted {
  color: var(--text-2);
}
</style>
