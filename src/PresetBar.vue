<script setup lang="ts">
import { computed, ref } from "vue";
import { deletePreset, knownChoices, savePreset, type Preset } from "./regex/presets.ts";

const props = defineProps<{
  /** All saved presets; undefined while the settings are not loaded. */
  presets?: Preset[];
  /** Which builder this is, such as "waystones". */
  item: string;
  /** What the builder would save now; undefined when nothing is chosen. */
  current?: Omit<Preset, "name" | "item">;
  /** Choice ids the builder still knows, to spot ones gone after a game update. */
  knownIds: string[];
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
  <div v-if="presets" class="presets">
    <form class="save" @submit.prevent="save">
      <input v-model="name" aria-label="Preset name" placeholder="Preset name" maxlength="40" />
      <button type="submit" class="small" :disabled="!name.trim() || !current">Save preset</button>
    </form>
    <p v-if="note" class="muted" role="status">{{ note }}</p>
    <ul v-if="own.length" class="saved">
      <li v-for="preset in own" :key="preset.name">
        <div>
          <div>{{ preset.name }}</div>
          <div class="muted mono">{{ preset.search }}</div>
        </div>
        <div class="buttons">
          <button type="button" class="small" @click="load(preset)">Load</button>
          <button type="button" class="small" :aria-label="`Delete ${preset.name}`" @click="remove(preset)">
            Delete
          </button>
        </div>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.presets {
  margin-top: 8px;
}

.save {
  display: flex;
  gap: 8px;
}

.save input {
  flex: 1;
  padding: 4px 10px;
  border: 1px solid #3a4150;
  border-radius: 6px;
  background: #0d0f14;
  color: inherit;
  font: inherit;
}

.saved li {
  padding: 6px 0;
}

.mono {
  font-family: Consolas, monospace;
  word-break: break-all;
}

.buttons {
  display: flex;
  gap: 6px;
}

button.small {
  min-width: 64px;
  padding: 4px 10px;
}

button:disabled {
  cursor: default;
  opacity: 0.5;
}
</style>
