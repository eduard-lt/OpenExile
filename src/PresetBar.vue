<script setup lang="ts">
import { computed, ref } from "vue";
import { deletePreset, knownChoices, savePreset, type Preset } from "./regex/presets.ts";
import ConfirmButton from "./ui/ConfirmButton.vue";

const props = defineProps<{
  /** All saved presets; undefined while the settings are not loaded. */
  presets?: Preset[];
  /** Which builder this is, such as "waystones". */
  item: string;
  /** What the builder would save now; undefined when nothing is chosen. */
  current?: Omit<Preset, "name" | "item">;
  /** Choice ids the builder still knows, to spot ones gone after a game update. */
  knownIds: string[];
  /** The saved searches hotkey, to say where presets show up in game. */
  listKey?: string;
}>();
const emit = defineEmits<{
  "update:presets": [presets: Preset[]];
  load: [preset: Preset];
}>();

const name = ref("");
const note = ref("");

const own = computed(() => (props.presets ?? []).filter((preset) => preset.item === props.item));

function save() {
  const trimmed = name.value.trim();
  if (!trimmed || !props.current || !props.presets) return;
  emit("update:presets", savePreset(props.presets, { ...props.current, name: trimmed, item: props.item }));
  note.value = `Saved "${trimmed}".`;
}

function load(preset: Preset) {
  const { dropped } = knownChoices(preset, props.knownIds);
  name.value = preset.name;
  note.value = dropped
    ? `${dropped} choice(s) in "${preset.name}" no longer exist after a game update.`
    : "";
  emit("load", preset);
}

function remove(preset: Preset) {
  if (!props.presets) return;
  emit("update:presets", deletePreset(props.presets, preset));
  note.value = `Deleted "${preset.name}".`;
}

/** For the builder's Clear button. */
function reset() {
  name.value = "";
  note.value = "";
}
defineExpose({ reset });
</script>

<template>
  <section v-if="presets" class="presets" aria-labelledby="presets-title">
    <h2 id="presets-title">Presets</h2>
    <p class="muted">
      Saved searches show up in game on
      <template v-if="listKey">{{ listKey }}</template
      ><template v-else>the saved searches key</template>.
    </p>
    <form class="save" @submit.prevent="save">
      <input
        v-model="name"
        class="input"
        aria-label="Preset name"
        placeholder="Name this search"
        maxlength="40"
      />
      <button type="submit" class="btn" :disabled="!name.trim() || !current">Save</button>
    </form>
    <p v-if="note" class="muted note" role="status">{{ note }}</p>
    <ul v-if="own.length" class="saved">
      <li v-for="preset in own" :key="preset.name">
        <button type="button" class="load" :title="`Load ${preset.name}`" @click="load(preset)">
          <span class="name">{{ preset.name }}</span>
          <span class="search">{{ preset.search }}</span>
        </button>
        <ConfirmButton :what="preset.name" small @confirm="remove(preset)" />
      </li>
    </ul>
  </section>
</template>

<style scoped>
.presets {
  padding: var(--s3) var(--s4) var(--s4);
  border: 1px solid var(--grain);
  border-radius: var(--radius);
  background: var(--wood-2);
}

h2 {
  margin: 0;
  font-size: var(--text-md);
  font-weight: 600;
}

.presets > .muted {
  margin: 2px 0 var(--s3);
}

.save {
  display: flex;
  gap: var(--s2);
}

.save .input {
  flex: 1;
  min-width: 0;
}

.note {
  margin: var(--s2) 0 0;
}

.saved {
  display: grid;
  gap: var(--s1);
  margin: var(--s3) 0 0;
  padding: 0;
  list-style: none;
}

li {
  display: flex;
  align-items: center;
  gap: var(--s1);
}

.load {
  display: grid;
  flex: 1;
  min-width: 0;
  padding: var(--s1) var(--s2);
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--text);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.load:hover {
  border-color: var(--grain-strong);
  background: var(--wood-3);
}

.name {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.search {
  overflow: hidden;
  color: var(--text-3);
  font-family: var(--font-mono);
  font-size: var(--text-xs);
  white-space: nowrap;
  text-overflow: ellipsis;
}

li :deep(.btn span) {
  display: none;
}

li :deep(.btn-danger span) {
  display: inline;
}
</style>
