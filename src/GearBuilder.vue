<script setup lang="ts">
import { computed, ref } from "vue";
import PresetBar from "./PresetBar.vue";
import { GEAR_STATS, gearPattern, gearPieces, gearSource, type GearStat } from "./regex/gear.ts";
import { knownChoices, type Preset } from "./regex/presets.ts";
import { buildSearch, MAX_LENGTH } from "./regex/search.ts";
import BuilderLayout from "./ui/BuilderLayout.vue";
import ChoiceToggle from "./ui/ChoiceToggle.vue";
import FilterField from "./ui/FilterField.vue";
import PageHeader from "./ui/PageHeader.vue";
import SearchLabel from "./ui/SearchLabel.vue";
import Toggle from "./ui/Toggle.vue";

const props = defineProps<{
  /** Campaign: short list for leveling, no minimums. Vendor: every stat. */
  mode: "campaign" | "vendor";
  presets?: Preset[];
  listKey?: string;
}>();
const emit = defineEmits<{ "update:presets": [presets: Preset[]]; navigate: [page: string] }>();

const vendor = computed(() => props.mode === "vendor");
const stats = computed(() => GEAR_STATS.filter((stat) => vendor.value || stat.campaign));
const statIds = computed(() => stats.value.map((stat) => stat.id));

const wanted = ref<Record<string, boolean>>({});
const minimums = ref<Record<string, number | undefined>>({});
const wantAll = ref(false);
const filter = ref("");
const presetBar = ref<InstanceType<typeof PresetBar>>();

const options = [{ value: "want", label: "Want", tone: "want" as const }];

const show = (line: string) => line.replace(/#/g, "X");

const matches = (stat: GearStat) => {
  const words = filter.value.toLowerCase().split(/\s+/).filter(Boolean);
  const text = `${stat.label} ${stat.group}`.toLowerCase();
  return words.every((word) => text.includes(word));
};

const groups = computed(() => {
  const names = [...new Set(stats.value.map((stat) => stat.group))];
  return names
    .map((name) => ({
      name,
      stats: stats.value.filter((stat) => stat.group === name && matches(stat)),
    }))
    .filter((group) => group.stats.length > 0);
});

const minimumOf = (stat: GearStat) => {
  const value = minimums.value[stat.id];
  return vendor.value && stat.minimum && value && value > 0 ? Math.floor(value) : undefined;
};

const chosenCount = computed(() => stats.value.filter((stat) => wanted.value[stat.id]).length);

const search = computed(() =>
  buildSearch({
    avoid: [],
    want: stats.value
      .filter((stat) => wanted.value[stat.id])
      .map((stat) => gearPattern(stat, minimumOf(stat))),
    wantAll: wantAll.value,
  }),
);

function toggle(stat: GearStat) {
  wanted.value[stat.id] = !wanted.value[stat.id];
}

function setMinimum(stat: GearStat, event: Event) {
  const text = (event.target as HTMLInputElement).value;
  minimums.value[stat.id] = text === "" ? undefined : Number(text);
  // Typing a minimum means the stat is wanted.
  if (text !== "") wanted.value[stat.id] = true;
}

function clear() {
  wanted.value = {};
  minimums.value = {};
  presetBar.value?.reset();
}

const current = computed(() => {
  if (!search.value) return undefined;
  const chosen = stats.value.filter((stat) => wanted.value[stat.id]);
  return {
    choices: Object.fromEntries(chosen.map((stat) => [stat.id, "want" as const])),
    minimums: Object.fromEntries(
      chosen.flatMap((stat) => {
        const value = minimumOf(stat);
        return value ? [[stat.id, value]] : [];
      }),
    ),
    wantAll: wantAll.value,
    search: search.value,
  };
});

function load(preset: Preset) {
  const { choices } = knownChoices(preset, statIds.value);
  wanted.value = Object.fromEntries(Object.keys(choices).map((id) => [id, true]));
  minimums.value = { ...(preset.minimums ?? {}) };
  wantAll.value = preset.wantAll;
}
</script>

<template>
  <PageHeader :title="vendor ? 'Vendor search' : 'Campaign search'">
    <template v-if="vendor">
      Pick the stats you want on gear and, if you like, the lowest value you accept. Paste the
      text into a vendor's search box.
    </template>
    <template v-else>
      Quick picks for leveling: choose what you need, then paste the text into a vendor's
      search box. For minimum values, use the
      <button type="button" class="inline-link" @click="emit('navigate', 'vendor')">Vendor page</button>.
    </template>
  </PageHeader>

  <BuilderLayout>
    <template #result>
      <SearchLabel :search="search" :max="MAX_LENGTH" too-long-hint="Remove some stats." />
      <div class="result-options">
        <Toggle :checked="wantAll" label="Need all chosen stats" @change="wantAll = $event" />
        <p class="muted">
          {{ wantAll ? "An item must have every chosen stat." : "Any one chosen stat is enough." }}
        </p>
        <div class="result-tally">
          <span>{{ chosenCount }} chosen</span>
          <button type="button" class="btn btn-quiet btn-sm" :disabled="!chosenCount" @click="clear">
            Clear
          </button>
        </div>
      </div>
      <PresetBar
        ref="presetBar"
        :presets="presets"
        :item="mode"
        :current="current"
        :known-ids="statIds"
        :list-key="listKey"
        @update:presets="emit('update:presets', $event)"
        @load="load"
      />
    </template>

    <FilterField v-model="filter" label="Find a stat" placeholder="Find a stat, such as life or speed" />

    <p v-if="groups.length === 0" class="muted no-match">
      No stat matches "{{ filter }}". Press Esc in the box to see them all.
    </p>
    <section v-for="group in groups" :key="group.name" class="mod-section">
      <h2>{{ group.name }} <span class="faint">{{ group.stats.length }}</span></h2>
      <ul>
        <li
          v-for="stat in group.stats"
          :key="stat.id"
          class="mod-row"
          :class="{ want: wanted[stat.id] }"
        >
          <div class="mod-text">
            <div class="mod-effect">{{ stat.label }}</div>
            <div class="mod-meta">searches <code>{{ gearPattern(stat, minimumOf(stat)) }}</code></div>
            <div v-if="gearPieces[stat.id].alsoMatches.length" class="mod-also">
              Also finds: {{ gearPieces[stat.id].alsoMatches.map(show).join("; ") }}
            </div>
          </div>
          <div class="controls">
            <label v-if="vendor && stat.minimum" class="minimum">
              <span>at least</span>
              <input
                class="input"
                type="number"
                min="1"
                step="1"
                inputmode="numeric"
                placeholder="any"
                :value="minimums[stat.id] ?? ''"
                :aria-label="`Lowest ${stat.label}`"
                @input="setMinimum(stat, $event)"
              />
            </label>
            <ChoiceToggle
              :options="options"
              :value="wanted[stat.id] ? 'want' : undefined"
              :group-label="stat.label"
              @choose="toggle(stat)"
            />
          </div>
        </li>
      </ul>
    </section>

    <p class="faint data-credit">{{ gearSource.notice }} Data: {{ gearSource.source }}</p>
  </BuilderLayout>
</template>

<style scoped>
.controls {
  display: flex;
  align-items: center;
  gap: var(--s3);
}

.minimum {
  display: flex;
  align-items: center;
  gap: var(--s2);
  color: var(--text-3);
  font-size: var(--text-xs);
}

.minimum .input {
  width: 72px;
  min-height: 28px;
  padding: 0 var(--s2);
  font-size: var(--text-sm);
}
</style>
