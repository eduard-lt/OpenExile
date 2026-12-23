<script setup lang="ts">
// Build tracker. The player downloads a guide's Build Planner file from Mobalytics or
// Maxroll ("Download Build File") and adds it here; the page shows what the guide wants at
// the character's level and lets the player tick off what is done. The app never fetches
// guide pages: both sites forbid bots in their terms, and the file is the format the game
// itself reads.
import { computed, ref, watch } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { ascendancyName, MAX_LEVEL, parseBuild, type Build } from "../build/build-file.ts";
import {
  addBuild,
  checkGuideLink,
  clampLevel,
  guideSite,
  levelText,
  loadLibrary,
  progress,
  removeBuild,
  STORE,
  toggleDone,
  updateBuild,
  viewAt,
  type Library,
  type SavedBuild,
} from "../build/tracker.ts";
import BuildText from "../build/BuildText.vue";
import ConfirmButton from "../ui/ConfirmButton.vue";
import EmptyState from "../ui/EmptyState.vue";
import Group from "../ui/Group.vue";
import Icon from "../ui/Icon.vue";
import Notice from "../ui/Notice.vue";
import PageHeader from "../ui/PageHeader.vue";

interface PlannerFile {
  name: string;
  text: string;
}

const library = ref<Library>(loadLibrary(localStorage.getItem(STORE)));
watch(library, (next) => localStorage.setItem(STORE, JSON.stringify(next)), { deep: true });

const error = ref("");
const message = ref("");
const pasted = ref("");
const pasteOpen = ref(false);
const folderFiles = ref<PlannerFile[] | null>(null);
const picker = ref<HTMLInputElement>();

const entry = computed<SavedBuild | undefined>(() => library.value.builds.find((b) => b.id === library.value.current));
const build = computed<Build | null>(() => {
  try {
    return entry.value ? parseBuild(entry.value.file) : null;
  } catch {
    return null;
  }
});
const view = computed(() => (build.value && entry.value ? viewAt(build.value, entry.value.level) : null));
const ticked = computed(() => new Set(entry.value?.done ?? []));
const counts = computed(() => (view.value && entry.value ? progress(view.value, entry.value.done) : null));
const passiveNotes = computed(() => view.value?.passives.filter((p) => p.note) ?? []);

const guideInput = ref("");
watch(entry, (now) => (guideInput.value = now?.guide ?? ""), { immediate: true });
const guideCheck = computed(() => checkGuideLink(guideInput.value));

function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function nameOf(saved: SavedBuild): string {
  try {
    return parseBuild(saved.file).name;
  } catch {
    return saved.fileName || "Build";
  }
}

function add(text: string, fileName: string): boolean {
  try {
    library.value = addBuild(library.value, text, fileName, Date.now(), newId());
    return true;
  } catch (reason) {
    error.value = fileName ? `${fileName}: ${(reason as Error).message}` : (reason as Error).message;
    return false;
  }
}

async function addFiles(event: Event) {
  const input = event.target as HTMLInputElement;
  error.value = "";
  message.value = "";
  for (const file of Array.from(input.files ?? [])) {
    add(await file.text(), file.name);
  }
  input.value = "";
}

function addPasted() {
  error.value = "";
  message.value = "";
  if (add(pasted.value, "")) {
    pasted.value = "";
    pasteOpen.value = false;
  }
}

async function lookInGame() {
  error.value = "";
  message.value = "";
  try {
    folderFiles.value = await invoke<PlannerFile[]>("build_planner_files");
  } catch (reason) {
    error.value = String(reason);
  }
}

function folderName(file: PlannerFile): string {
  try {
    return parseBuild(file.text).name;
  } catch {
    return "";
  }
}

function addFromFolder(file: PlannerFile) {
  error.value = "";
  message.value = "";
  add(file.text, file.name);
}

async function showInGame() {
  if (!entry.value) return;
  error.value = "";
  message.value = "";
  try {
    const name = await invoke<string>("build_planner_install", { text: entry.value.file });
    message.value = `Saved as ${name} in the game's Build Planner folder. In the game, open the passive tree or the gem window to pick it.`;
  } catch (reason) {
    error.value = String(reason);
  }
}

function setLevel(level: unknown) {
  if (!entry.value) return;
  library.value = updateBuild(library.value, entry.value.id, { level: clampLevel(level) });
}

function tick(key: string) {
  if (!entry.value) return;
  library.value = updateBuild(library.value, entry.value.id, { done: toggleDone(entry.value, key) });
}

function saveGuide() {
  if (!entry.value || guideCheck.value.error) return;
  library.value = updateBuild(library.value, entry.value.id, { guide: guideCheck.value.url });
}

async function openGuide() {
  if (!entry.value?.guide) return;
  error.value = "";
  try {
    await invoke("build_open_guide", { url: entry.value.guide });
  } catch (reason) {
    error.value = String(reason);
  }
}

function remove() {
  if (!entry.value) return;
  library.value = removeBuild(library.value, entry.value.id);
}

function resetTicks() {
  if (!entry.value) return;
  library.value = updateBuild(library.value, entry.value.id, { done: [] });
}
</script>

<template>
  <PageHeader title="Guide tracker">
    Follow a build guide from Mobalytics or Maxroll. On the guide, find its Build Planner part and
    use "Download Build File", then add that file here. Set your level to see the skills, supports
    and gear the guide wants now, and tick them off as you go.
    <template #actions>
      <button type="button" class="btn btn-sm btn-primary" @click="picker?.click()">
        <Icon name="plus" /> Add build file
      </button>
      <input ref="picker" type="file" accept=".build,.json" multiple hidden @change="addFiles" />
    </template>
  </PageHeader>

  <Notice v-if="error" tone="error">{{ error }}</Notice>
  <Notice v-if="message">{{ message }}</Notice>

  <Group title="Your builds" id="build-list">
    <template #help>Kept on this PC only. Adding the same file again keeps your level and ticks.</template>
    <template #actions>
      <button type="button" class="btn btn-sm" @click="lookInGame">
        <Icon name="search" /> Look in the game's folder
      </button>
      <button type="button" class="btn btn-sm" :aria-expanded="pasteOpen" @click="pasteOpen = !pasteOpen">
        <Icon name="copy" /> Paste
      </button>
    </template>

    <div v-if="library.builds.length" class="chips" role="tablist" aria-label="Builds">
      <button
        v-for="saved in library.builds"
        :key="saved.id"
        type="button"
        role="tab"
        class="chip"
        :class="{ on: saved.id === library.current }"
        :aria-selected="saved.id === library.current"
        @click="library.current = saved.id"
      >
        {{ nameOf(saved) }}
      </button>
    </div>
    <EmptyState v-else icon="note" title="No builds yet">
      Open a PoE2 build guide on Mobalytics or Maxroll, download its build file, then click "Add
      build file". Build files you already put in the game's Build Planner folder can be added
      with "Look in the game's folder".
    </EmptyState>

    <div v-if="pasteOpen" class="paste">
      <label class="field">
        <span>Paste the build as text (the "Copy" button some sites show next to the download)</span>
        <textarea v-model="pasted" class="textarea mono" rows="5" spellcheck="false" />
      </label>
      <button type="button" class="btn btn-sm btn-primary" :disabled="!pasted.trim()" @click="addPasted">
        <Icon name="plus" /> Add
      </button>
    </div>

    <div v-if="folderFiles" class="folder">
      <p v-if="!folderFiles.length" class="faint small">
        No build files in Documents\My Games\Path of Exile 2\BuildPlanner.
      </p>
      <ul v-else class="folder-list">
        <li v-for="file in folderFiles" :key="file.name">
          <span>
            <strong>{{ folderName(file) || file.name }}</strong>
            <span class="faint small"> {{ file.name }}</span>
          </span>
          <button type="button" class="btn btn-sm" :disabled="!folderName(file)" @click="addFromFolder(file)">
            {{ folderName(file) ? "Add" : "Not readable" }}
          </button>
        </li>
      </ul>
    </div>
  </Group>

  <template v-if="entry && build && view">
    <Group :title="build.name" id="build-info">
      <template #help>
        <span v-if="build.ascendancy">{{ ascendancyName(build.ascendancy) }}</span>
        <span v-if="build.ascendancy && build.author"> · </span>
        <span v-if="build.author">by {{ build.author }}</span>
      </template>
      <template #actions>
        <button type="button" class="btn btn-sm" title="Copy this file into the game's Build Planner folder" @click="showInGame">
          <Icon name="external" /> Show in the game
        </button>
        <ConfirmButton label="Remove" what="this build" small @confirm="remove" />
      </template>

      <p v-if="build.description" class="description"><BuildText :text="build.description" /></p>

      <div class="level-row">
        <label class="field level">
          <span>Your level</span>
          <span class="stepper">
            <button type="button" class="btn btn-sm btn-icon" aria-label="One level lower" :disabled="entry.level <= 1" @click="setLevel(entry.level - 1)">−</button>
            <input
              class="input level-input"
              type="number"
              min="1"
              :max="MAX_LEVEL"
              :value="entry.level"
              @change="setLevel(Number(($event.target as HTMLInputElement).value))"
            />
            <button type="button" class="btn btn-sm btn-icon" aria-label="One level higher" :disabled="entry.level >= MAX_LEVEL" @click="setLevel(entry.level + 1)">+</button>
          </span>
        </label>
        <p v-if="counts && counts.total" class="progress small">
          {{ counts.done }} of {{ counts.total }} ticked for this level
          <button v-if="entry.done.length" type="button" class="btn btn-quiet btn-sm" @click="resetTicks">Clear ticks</button>
        </p>
      </div>

      <div class="guide">
        <label class="field">
          <span>Guide page (Mobalytics, Maxroll or poe.ninja)</span>
          <input
            v-model="guideInput"
            class="input"
            type="url"
            placeholder="https://mobalytics.gg/poe-2/builds/…"
            :aria-invalid="!!guideCheck.error"
            @change="saveGuide"
          />
        </label>
        <button v-if="entry.guide" type="button" class="btn btn-sm" @click="openGuide">
          <Icon name="external" /> Open on {{ guideSite(entry.guide) }}
        </button>
      </div>
      <p v-if="guideCheck.error" class="warn small">{{ guideCheck.error }}</p>
    </Group>

    <Group :title="`Skills at level ${entry.level}`" id="build-skills">
      <template #help>Gem names come from the file's ids; a few may read slightly differently in the game.</template>
      <p v-if="!view.skills.length" class="faint small">The guide lists no skills for this level.</p>
      <ul class="rows">
        <li v-for="row in view.skills" :key="row.key">
          <label class="tick">
            <input type="checkbox" :checked="ticked.has(row.key)" @change="tick(row.key)" />
            <strong>{{ row.skill.name }}</strong>
            <span class="faint small">{{ levelText(row.skill.levels) }}</span>
          </label>
          <p v-if="row.skill.note" class="note small"><BuildText :text="row.skill.note" /></p>
          <ul v-if="row.supports.length || row.laterSupports.length" class="supports">
            <li v-for="s in row.supports" :key="s.key">
              <label class="tick">
                <input type="checkbox" :checked="ticked.has(s.key)" @change="tick(s.key)" />
                {{ s.support.name }}
                <span class="faint small">{{ levelText(s.support.levels) }}</span>
              </label>
              <p v-if="s.support.note" class="note small"><BuildText :text="s.support.note" /></p>
            </li>
            <li v-for="s in row.laterSupports" :key="s.key" class="later small">
              Later: {{ s.support.name }} <span class="faint">{{ levelText(s.support.levels) }}</span>
            </li>
          </ul>
        </li>
      </ul>
      <details v-if="view.laterSkills.length" class="more">
        <summary>Coming later ({{ view.laterSkills.length }})</summary>
        <ul class="plain-list small">
          <li v-for="row in view.laterSkills" :key="row.key">
            {{ row.skill.name }} <span class="faint">{{ levelText(row.skill.levels) }}</span>
          </li>
        </ul>
      </details>
      <details v-if="view.droppedSkills.length" class="more">
        <summary>Swapped out before this level ({{ view.droppedSkills.length }})</summary>
        <ul class="plain-list small">
          <li v-for="row in view.droppedSkills" :key="row.key">
            {{ row.skill.name }} <span class="faint">{{ levelText(row.skill.levels) }}</span>
          </li>
        </ul>
      </details>
    </Group>

    <Group title="Gear" id="build-gear">
      <template #help>Build files name uniques and give notes per slot; they do not hold full items.</template>
      <p v-if="!view.slots.length" class="faint small">The guide gives no gear for this level.</p>
      <ul class="rows">
        <li v-for="row in view.slots" :key="row.key">
          <label class="tick">
            <input type="checkbox" :checked="ticked.has(row.key)" @change="tick(row.key)" />
            <strong>{{ row.slot.name }}<template v-if="row.slot.x || row.slot.y"> {{ row.slot.x + 1 }}</template></strong>
            <span v-if="row.slot.unique" class="unique">{{ row.slot.unique }}</span>
            <span class="faint small">{{ levelText(row.slot.levels) }}</span>
          </label>
          <p v-if="row.slot.note" class="note small"><BuildText :text="row.slot.note" /></p>
        </li>
      </ul>
      <details v-if="view.laterSlots.length" class="more">
        <summary>Coming later ({{ view.laterSlots.length }})</summary>
        <ul class="plain-list small">
          <li v-for="row in view.laterSlots" :key="row.key">
            {{ row.slot.name }}<template v-if="row.slot.unique">: {{ row.slot.unique }}</template>
            <span class="faint"> {{ levelText(row.slot.levels) }}</span>
          </li>
        </ul>
      </details>
    </Group>

    <Group title="Passive tree" id="build-passives">
      <template #help>
        The in-game Build Planner highlights these points on the tree: click "Show in the game".
      </template>
      <p class="small">
        <strong>{{ view.passives.length }}</strong> passive points marked for level {{ entry.level }}<template
          v-if="view.weaponSetPassives"
          >, {{ view.weaponSetPassives }} of them for one weapon set only</template
        >.
      </p>
      <p v-if="view.nextPassives.length" class="faint small">
        Next: {{ view.nextPassives.map((n) => `${n.count} at level ${n.level}`).join(", ") }}.
      </p>
      <ul v-if="passiveNotes.length" class="plain-list small">
        <li v-for="p in passiveNotes" :key="p.id"><BuildText :text="p.note" /></li>
      </ul>
    </Group>
  </template>
  <Notice v-else-if="entry" tone="error">This saved build can no longer be read. Remove it and add the file again.</Notice>

  <p class="faint small credit">
    Build files come from the guide sites; their authors own the guides. OpenExile only reads the
    file you give it.
  </p>
</template>

<style scoped>
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s1);
}
.chip {
  padding: 3px var(--s2);
  border: 1px solid var(--grain-strong);
  border-radius: var(--radius-sm);
  background: var(--wood-3);
  color: var(--text);
  font-size: var(--text-sm);
  cursor: pointer;
}
.chip:hover {
  background: var(--wood-4);
}
.chip.on {
  background: var(--label);
  border-color: var(--label-edge);
  color: var(--ink);
}
.paste,
.folder {
  margin-top: var(--s3);
}
.folder-list {
  margin: 0;
  padding: 0;
  list-style: none;
}
.folder-list li {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--s3);
  padding: var(--s1) 0;
}
.field {
  display: grid;
  justify-items: start;
  gap: var(--s1);
  margin-bottom: var(--s2);
  font-size: var(--text-sm);
  color: var(--text-2);
}
.field .textarea,
.guide .input {
  width: 100%;
}
.description {
  margin: 0 0 var(--s3);
  color: var(--text-2);
}
.level-row {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: var(--s4);
}
.stepper {
  display: inline-flex;
  align-items: center;
  gap: var(--s1);
}
.level-input {
  width: 5em;
  text-align: center;
  font-variant-numeric: tabular-nums;
}
.progress {
  margin: 0 0 var(--s2);
  color: var(--text-2);
}
.guide {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: var(--s2);
}
.guide .field {
  flex: 1 1 320px;
}
.guide .btn {
  margin-bottom: var(--s2);
}
.rows,
.supports {
  margin: 0;
  padding: 0;
  list-style: none;
}
.rows > li + li {
  margin-top: var(--s3);
}
.supports {
  margin-top: var(--s1);
  padding-left: var(--s5);
}
.supports > li + li {
  margin-top: var(--s1);
}
.tick {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--s2);
  cursor: pointer;
}
.tick input {
  accent-color: var(--brass);
}
.note {
  margin: 2px 0 0 var(--s5);
  color: var(--text-2);
}
.later {
  color: var(--text-3, var(--text-2));
  opacity: 0.7;
}
.unique {
  color: #c8874a;
}
.more {
  margin-top: var(--s3);
}
.more summary {
  cursor: pointer;
  color: var(--text-2);
  font-size: var(--text-sm);
}
.plain-list {
  margin: var(--s1) 0 0;
  padding-left: var(--s4);
  color: var(--text-2);
}
.warn {
  color: var(--warn);
  margin: 0;
}
.small {
  font-size: var(--text-sm);
}
.credit {
  margin-top: var(--s4);
}
</style>
