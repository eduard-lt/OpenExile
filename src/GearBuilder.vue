<script setup lang="ts">
import { computed, ref } from "vue";
import PresetBar from "./PresetBar.vue";
import { GEAR_STATS, gearPattern, gearPieces, gearSource, type GearStat } from "./regex/gear.ts";
import { knownChoices, type Preset } from "./regex/presets.ts";
import { buildSearch, MAX_LENGTH } from "./regex/search.ts";

const props = defineProps<{
  /** Campaign: short list for leveling, no minimums. Vendor: every stat. */
  mode: "campaign" | "vendor";
  presets?: Preset[];
}>();
const emit = defineEmits<{ "update:presets": [presets: Preset[]] }>();

const vendor = computed(() => props.mode === "vendor");
const stats = computed(() => GEAR_STATS.filter((stat) => vendor.value || stat.campaign));
const groups = computed(() => {
  const names = [...new Set(stats.value.map((stat) => stat.group))];
  return names.map((name) => ({ name, stats: stats.value.filter((stat) => stat.group === name) }));
});
const statIds = computed(() => stats.value.map((stat) => stat.id));

const wanted = ref<Record<string, boolean>>({});
const minimums = ref<Record<string, number | undefined>>({});
const wantAll = ref(false);
const copied = ref(false);
const presetBar = ref<InstanceType<typeof PresetBar>>();

const minimumOf = (stat: GearStat) => {
  const value = minimums.value[stat.id];
  return vendor.value && stat.minimum && value && value > 0 ? Math.floor(value) : undefined;
};

const search = computed(() =>
  buildSearch({
    avoid: [],
    want: stats.value
      .filter((stat) => wanted.value[stat.id])
      .map((stat) => gearPattern(stat, minimumOf(stat))),
    wantAll: wantAll.value,
  }),
);
const tooLong = computed(() => search.value.length > MAX_LENGTH);

function toggle(stat: GearStat) {
  wanted.value[stat.id] = !wanted.value[stat.id];
  copied.value = false;
}

function setMinimum(stat: GearStat, event: Event) {
  const text = (event.target as HTMLInputElement).value;
  minimums.value[stat.id] = text === "" ? undefined : Number(text);
  // Typing a minimum means the stat is wanted.
  if (text !== "") wanted.value[stat.id] = true;
  copied.value = false;
}

function clear() {
  wanted.value = {};
  minimums.value = {};
  copied.value = false;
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
  copied.value = false;
}

async function copy() {
  await navigator.clipboard.writeText(search.value);
  copied.value = true;
}

const show = (line: string) => line.replace(/#/g, "X");
</script>

<template>
  <section>
    <h2>{{ vendor ? "Vendor search" : "Campaign search" }}</h2>
    <p v-if="vendor" class="muted">
      Pick the stats you want on gear and, if you like, the lowest value you accept. Paste the
      text into a vendor's search box.
    </p>
    <p v-else class="muted">
      Quick picks for leveling: choose what you need, then paste the text into a vendor's search
      box. For minimum values, use the Vendor page.
    </p>

    <div class="output">
      <input :value="search" readonly aria-label="Search text" placeholder="Nothing chosen yet" />
      <button type="button" :disabled="!search" @click="copy">
        {{ copied ? "Copied" : "Copy" }}
      </button>
    </div>
    <p class="muted" :class="{ warn: tooLong }">
      {{ search.length }} / {{ MAX_LENGTH }} characters<template v-if="tooLong">
        — too long for the game, remove some stats</template
      >
    </p>

    <div class="options">
      <label>
        <input v-model="wantAll" type="checkbox" @change="copied = false" />
        Need all chosen stats on one item (off: any one is enough)
      </label>
      <button type="button" class="small" @click="clear">Clear</button>
    </div>

    <PresetBar
      ref="presetBar"
      :presets="presets"
      :item="mode"
      :current="current"
      :known-ids="statIds"
      @update:presets="emit('update:presets', $event)"
      @load="load"
    />

    <template v-for="group in groups" :key="group.name">
      <h3>{{ group.name }}</h3>
      <ul>
        <li v-for="stat in group.stats" :key="stat.id">
          <div>
            <div>{{ stat.label }}</div>
            <div class="muted">searches "{{ gearPattern(stat, minimumOf(stat)) }}"</div>
            <div v-if="gearPieces[stat.id].alsoMatches.length" class="muted warn">
              Also finds: {{ gearPieces[stat.id].alsoMatches.map(show).join("; ") }}
            </div>
          </div>
          <div class="choice">
            <label v-if="vendor && stat.minimum" class="minimum">
              at least
              <input
                type="number"
                min="1"
                step="1"
                inputmode="numeric"
                :value="minimums[stat.id] ?? ''"
                :aria-label="`Lowest ${stat.label}`"
                @input="setMinimum(stat, $event)"
              />
            </label>
            <button
              type="button"
              class="small"
              :class="{ want: wanted[stat.id] }"
              :aria-pressed="!!wanted[stat.id]"
              :aria-label="`Want ${stat.label}`"
              @click="toggle(stat)"
            >
              Want
            </button>
          </div>
        </li>
      </ul>
    </template>

    <p class="muted credit">{{ gearSource.notice }} Data: {{ gearSource.source }}</p>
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

.choice {
  display: flex;
  align-items: center;
  gap: 8px;
}

.minimum {
  padding: 0;
  color: #9aa3ad;
  font-size: 12px;
}

.minimum input {
  width: 56px;
  padding: 4px 6px;
  border: 1px solid #3a4150;
  border-radius: 6px;
  background: #0d0f14;
  color: inherit;
  font: inherit;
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

.credit {
  margin-top: 16px;
}
</style>
