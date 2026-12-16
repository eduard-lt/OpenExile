<script setup lang="ts">
import { computed, ref } from "vue";
import type { ItemMod, SearchItem } from "./regex/items.ts";
import PresetBar from "./PresetBar.vue";
import { knownChoices, type Choice, type Preset } from "./regex/presets.ts";
import { buildSearch, MAX_LENGTH } from "./regex/search.ts";
import BuilderLayout from "./ui/BuilderLayout.vue";
import ChoiceToggle from "./ui/ChoiceToggle.vue";
import FilterField from "./ui/FilterField.vue";
import PageHeader from "./ui/PageHeader.vue";
import SearchLabel from "./ui/SearchLabel.vue";
import Toggle from "./ui/Toggle.vue";

const props = defineProps<{
  item: SearchItem;
  /** All saved presets; undefined while the settings are not loaded. */
  presets?: Preset[];
  listKey?: string;
}>();
const emit = defineEmits<{ "update:presets": [presets: Preset[]] }>();

const choices = ref<Record<string, Choice | undefined>>({});
const wantAll = ref(false);
const filter = ref("");
const presetBar = ref<InstanceType<typeof PresetBar>>();
const modIds = computed(() => props.item.mods.map((mod) => mod.id));

const options = [
  { value: "want", label: "Want", tone: "want" as const },
  { value: "avoid", label: "Avoid", tone: "avoid" as const },
];

/** "Monsters deal #% of Damage as Extra Fire" reads better as "Monsters deal X% …". */
const show = (line: string) => line.replace(/#/g, "X");

const matches = (mod: ItemMod) => {
  const words = filter.value.toLowerCase().split(/\s+/).filter(Boolean);
  const text = [...mod.effects, ...mod.names, mod.token].join(" ").toLowerCase();
  return words.every((word) => text.includes(word));
};

/** Sections in the order the data file lists them, prefixes before suffixes. */
const sections = computed(() => {
  const names = [...new Set(props.item.mods.map((mod) => mod.section))];
  const rank = (name: string) => (name.startsWith("Prefix") ? 0 : name.startsWith("Suffix") ? 1 : 2);
  return names
    .sort((a, b) => rank(a) - rank(b))
    .map((name) => ({
      name,
      mods: props.item.mods.filter((mod) => mod.section === name && matches(mod)),
    }))
    .filter((section) => section.mods.length > 0);
});

const picked = (choice: Choice) =>
  props.item.mods.filter((mod) => choices.value[mod.id] === choice).map((mod) => mod.token);
const counts = computed(() => ({ want: picked("want").length, avoid: picked("avoid").length }));

const search = computed(() =>
  buildSearch({ avoid: picked("avoid"), want: picked("want"), wantAll: wantAll.value }),
);

function choose(mod: ItemMod, choice: string) {
  const next = choice as Choice;
  choices.value[mod.id] = choices.value[mod.id] === next ? undefined : next;
}

function clear() {
  choices.value = {};
  presetBar.value?.reset();
}

/** What a preset saved now would hold. */
const current = computed(() => {
  if (!search.value) return undefined;
  const chosen = Object.entries(choices.value).filter(
    (entry): entry is [string, Choice] => entry[1] !== undefined,
  );
  return { choices: Object.fromEntries(chosen), wantAll: wantAll.value, search: search.value };
});

function load(preset: Preset) {
  choices.value = knownChoices(preset, modIds.value).choices;
  wantAll.value = preset.wantAll;
}
</script>

<template>
  <PageHeader :title="`${item.title} search`">
    Mark modifiers you want or want to avoid, then paste the text into the stash or vendor
    search box. Values are ignored: a modifier matches at any tier.
  </PageHeader>

  <BuilderLayout>
    <template #result>
      <SearchLabel :search="search" :max="MAX_LENGTH" too-long-hint="Remove some modifiers." />
      <div class="result-options">
        <Toggle :checked="wantAll" label="Need all wanted modifiers" @change="wantAll = $event" />
        <p class="muted">
          {{ wantAll ? "An item must have every wanted modifier." : "Any one wanted modifier is enough." }}
        </p>
        <div class="result-tally">
          <span>{{ counts.want }} wanted · {{ counts.avoid }} avoided</span>
          <button
            type="button"
            class="btn btn-quiet btn-sm"
            :disabled="!counts.want && !counts.avoid"
            @click="clear"
          >
            Clear
          </button>
        </div>
      </div>
      <PresetBar
        ref="presetBar"
        :presets="presets"
        :item="item.id"
        :current="current"
        :known-ids="modIds"
        :list-key="listKey"
        @update:presets="emit('update:presets', $event)"
        @load="load"
      />
    </template>

    <FilterField v-model="filter" label="Find a modifier" placeholder="Find a modifier, such as fire or curse" />

    <p v-if="sections.length === 0" class="muted no-match">
      No modifier matches "{{ filter }}". Press Esc in the box to see them all.
    </p>
    <section v-for="section in sections" :key="section.name" class="mod-section">
      <h2>{{ section.name }} <span class="faint">{{ section.mods.length }}</span></h2>
      <ul>
        <li v-for="mod in section.mods" :key="mod.id" class="mod-row" :class="choices[mod.id]">
          <div class="mod-text">
            <div v-for="line in mod.effects" :key="line" class="mod-effect">{{ show(line) }}</div>
            <div class="mod-meta">
              <template v-if="mod.names.length">{{ mod.names.join(", ") }} · </template>searches
              <code>{{ mod.token }}</code>
            </div>
            <div v-if="mod.alsoMatches.length" class="mod-also">
              Also finds: {{ mod.alsoMatches.map(show).join("; ") }}
            </div>
          </div>
          <ChoiceToggle
            :options="options"
            :value="choices[mod.id]"
            :group-label="show(mod.effects[0])"
            @choose="choose(mod, $event)"
          />
        </li>
      </ul>
    </section>

    <p class="faint data-credit">{{ item.notice }} Data: {{ item.source }}</p>
  </BuilderLayout>
</template>


