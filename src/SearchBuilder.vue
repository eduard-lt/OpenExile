<script setup lang="ts">
import { computed, ref } from "vue";
import type { ItemMod, SearchItem } from "./regex/items.ts";
import {
  deletePreset,
  knownChoices,
  savePreset,
  type Choice,
  type Preset,
} from "./regex/presets.ts";
import { buildSearch, MAX_LENGTH } from "./regex/search.ts";

const props = defineProps<{
  item: SearchItem;
  /** All saved presets; undefined while the settings are not loaded. */
  presets?: Preset[];
}>();
const emit = defineEmits<{ "update:presets": [presets: Preset[]] }>();

const choices = ref<Record<string, Choice | undefined>>({});
const wantAll = ref(false);
const copied = ref(false);
const presetName = ref("");
const presetNote = ref("");

const ownPresets = computed(() =>
  (props.presets ?? []).filter((preset) => preset.item === props.item.id),
);

/** Sections in the order the data file lists them, prefixes before suffixes. */
const sections = computed(() => {
  const names = [...new Set(props.item.mods.map((mod) => mod.section))];
  const rank = (name: string) => (name.startsWith("Prefix") ? 0 : name.startsWith("Suffix") ? 1 : 2);
  return names
    .sort((a, b) => rank(a) - rank(b))
    .map((name) => ({ name, mods: props.item.mods.filter((mod) => mod.section === name) }));
});

const picked = (choice: Choice) =>
  props.item.mods.filter((mod) => choices.value[mod.id] === choice).map((mod) => mod.token);

const search = computed(() =>
  buildSearch({ avoid: picked("avoid"), want: picked("want"), wantAll: wantAll.value }),
);
const tooLong = computed(() => search.value.length > MAX_LENGTH);

function choose(mod: ItemMod, choice: Choice) {
  choices.value[mod.id] = choices.value[mod.id] === choice ? undefined : choice;
  copied.value = false;
}

function clear() {
  choices.value = {};
  copied.value = false;
  presetName.value = "";
  presetNote.value = "";
}

function save() {
  const name = presetName.value.trim();
  if (!name || !search.value || !props.presets) return;
  const chosen = Object.entries(choices.value).filter(
    (entry): entry is [string, Choice] => entry[1] !== undefined,
  );
  const preset: Preset = {
    name,
    item: props.item.id,
    choices: Object.fromEntries(chosen),
    wantAll: wantAll.value,
    search: search.value,
  };
  emit("update:presets", savePreset(props.presets, preset));
  presetNote.value = `Saved "${name}".`;
}

function load(preset: Preset) {
  const known = knownChoices(
    preset,
    props.item.mods.map((mod) => mod.id),
  );
  choices.value = known.choices;
  wantAll.value = preset.wantAll;
  presetName.value = preset.name;
  copied.value = false;
  presetNote.value = known.dropped
    ? `${known.dropped} modifier(s) in "${preset.name}" no longer exist after a game update.`
    : "";
}

function remove(preset: Preset) {
  if (!props.presets) return;
  emit("update:presets", deletePreset(props.presets, preset));
  presetNote.value = `Deleted "${preset.name}".`;
}

async function copy() {
  await navigator.clipboard.writeText(search.value);
  copied.value = true;
}

/** "Monsters deal #% of Damage as Extra Fire" reads better as "Monsters deal X% …". */
const show = (line: string) => line.replace(/#/g, "X");
</script>

<template>
  <section>
    <h2>{{ item.title }} search</h2>
    <p class="muted">
      Mark modifiers you want or want to avoid, then paste the text into the stash or vendor
      search box. Values are ignored: a modifier matches at any tier.
    </p>

    <div class="output">
      <input :value="search" readonly aria-label="Search text" placeholder="Nothing chosen yet" />
      <button type="button" :disabled="!search" @click="copy">
        {{ copied ? "Copied" : "Copy" }}
      </button>
    </div>
    <p class="muted" :class="{ warn: tooLong }">
      {{ search.length }} / {{ MAX_LENGTH }} characters<template v-if="tooLong">
        — too long for the game, remove some modifiers</template
      >
    </p>

    <div class="options">
      <label>
        <input v-model="wantAll" type="checkbox" @change="copied = false" />
        Wanted modifiers: need all of them (off: any one is enough)
      </label>
      <button type="button" class="small" @click="clear">Clear</button>
    </div>

    <div v-if="presets" class="presets">
      <form class="save" @submit.prevent="save">
        <input v-model="presetName" aria-label="Preset name" placeholder="Preset name" maxlength="40" />
        <button type="submit" class="small" :disabled="!presetName.trim() || !search">
          Save preset
        </button>
      </form>
      <p v-if="presetNote" class="muted" role="status">{{ presetNote }}</p>
      <ul v-if="ownPresets.length" class="saved">
        <li v-for="preset in ownPresets" :key="preset.name">
          <div>
            <div>{{ preset.name }}</div>
            <div class="muted mono">{{ preset.search }}</div>
          </div>
          <div class="choice">
            <button type="button" class="small" @click="load(preset)">Load</button>
            <button
              type="button"
              class="small"
              :aria-label="`Delete ${preset.name}`"
              @click="remove(preset)"
            >
              Delete
            </button>
          </div>
        </li>
      </ul>
    </div>

    <template v-for="section in sections" :key="section.name">
      <h3>{{ section.name }}</h3>
      <ul>
        <li v-for="mod in section.mods" :key="mod.id">
          <div>
            <div v-for="line in mod.effects" :key="line">{{ show(line) }}</div>
            <div class="muted">
              <template v-if="mod.names.length">{{ mod.names.join(", ") }} · </template>searches
              "{{ mod.token }}"
            </div>
            <div v-if="mod.alsoMatches.length" class="muted warn">
              Also finds: {{ mod.alsoMatches.map(show).join("; ") }}
            </div>
          </div>
          <div class="choice" role="group" :aria-label="show(mod.effects[0])">
            <button
              type="button"
              class="small"
              :class="{ want: choices[mod.id] === 'want' }"
              :aria-pressed="choices[mod.id] === 'want'"
              @click="choose(mod, 'want')"
            >
              Want
            </button>
            <button
              type="button"
              class="small"
              :class="{ avoid: choices[mod.id] === 'avoid' }"
              :aria-pressed="choices[mod.id] === 'avoid'"
              @click="choose(mod, 'avoid')"
            >
              Avoid
            </button>
          </div>
        </li>
      </ul>
    </template>

    <p class="muted credit">{{ item.notice }} Data: {{ item.source }}</p>
  </section>
</template>

<style scoped>
h3 {
  margin: 16px 0 0;
  font-size: 13px;
  color: #9aa3ad;
}

.output {
  display: flex;
  gap: 8px;
  margin-top: 10px;
}

.output input {
  flex: 1;
  padding: 6px 10px;
  border: 1px solid #3a4150;
  border-radius: 6px;
  background: #0d0f14;
  color: inherit;
  font: 13px Consolas, monospace;
}

.output button {
  min-width: 90px;
}

.warn {
  color: #f0b45a;
}

.options {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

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

.choice {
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

button.want {
  border-color: #3fd0c9;
  background: #173a3a;
}

button.avoid {
  border-color: #e0625a;
  background: #3a1c1c;
}

.credit {
  margin-top: 16px;
}
</style>
