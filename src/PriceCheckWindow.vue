<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import PriceList from "./PriceList.vue";
import Keys from "./ui/Keys.vue";
import OverlayPanel from "./ui/OverlayPanel.vue";
import { reportTone } from "./ui/report-tone.ts";
import {
  itemNumberFilters,
  kindTag,
  LISTED_CHOICES,
  LISTING_CHOICES,
  readNumber,
  searchable,
  searchLabel,
  showNumber,
  turnOn,
  type Checked,
  type NumberFilter,
  type Opened,
  type PriceCheck,
  type Search,
  type StatFilter,
} from "./price-check.ts";

// The price check you can click (src-tauri/src/price_window.rs), opened with the
// keep-open key. The player turns modifiers on and off, changes their min and max and the
// item filters, and searches again. Each Search is one search and one fetch, like a key
// press. Open on trade site sends nothing itself: the search goes in a link.

const opened = ref<Opened>();
const search = ref<Search>();
const message = ref("");
const prices = ref<PriceCheck | null>(null);
const busy = ref(false);
const frame = ref<InstanceType<typeof OverlayPanel>>();
const recent = ref<Opened[]>([]);

const tone = computed(() => reportTone(message.value));
const numbers = computed(() => (search.value ? itemNumberFilters(search.value.info) : []));
const canPickBase = computed(() => !!search.value?.info.category && !search.value?.name);

async function loadRecent() {
  recent.value = await invoke<Opened[]>("price_check_history");
}

/** Recent: shows an earlier price check again; nothing is sent to the trade site. */
function showRecent(event: Event) {
  const index = Number((event.target as HTMLSelectElement).value);
  const earlier = recent.value[index];
  if (earlier) show(earlier, false);
  (event.target as HTMLSelectElement).value = "";
}

async function openPage(site: "wiki" | "poe2db") {
  if (!search.value) return;
  try {
    await invoke("price_check_open_page", { site, name: search.value.name ?? search.value.base });
  } catch (reason) {
    message.value = String(reason);
  }
}

function show(next: Opened, fresh = true) {
  if (fresh) void loadRecent();
  opened.value = next;
  // A copy, so the player's changes never touch what the Rust side sent.
  search.value = structuredClone(next.search);
  message.value = next.message;
  prices.value = next.prices;
  busy.value = false;
}

function toggle(index: number) {
  const stats = search.value!.stats;
  const stat = stats[index];
  stats[index] = stat.enabled ? { ...stat, enabled: false } : turnOn(stat);
}

function setBound(stat: StatFilter, bound: "min" | "max", text: string) {
  stat[bound] = readNumber(text);
  // Typing a limit means the player wants the modifier.
  if (stat[bound] !== null) stat.enabled = true;
}

function toggleNumber(key: NumberFilter, value: number) {
  const filters = search.value!.filters;
  filters[key] = filters[key] === null ? value : null;
}

function setNumber(key: NumberFilter, text: string) {
  search.value!.filters[key] = readNumber(text);
}

function setCorrupted(value: string) {
  search.value!.filters.corrupted = value === "any" ? null : value === "yes";
}

const corruptedValue = computed(() => {
  const value = search.value?.filters.corrupted;
  return value === null || value === undefined ? "any" : value ? "yes" : "no";
});

async function runSearch() {
  if (!search.value || busy.value) return;
  busy.value = true;
  message.value = opened.value?.api ? "Searching…" : "Opening the trade site…";
  try {
    const checked = await invoke<Checked>("price_check_search", { search: search.value });
    message.value = checked.message;
    prices.value = checked.prices;
  } catch (reason) {
    message.value = `Price check failed: ${reason}`;
  } finally {
    busy.value = false;
  }
}

async function openSite() {
  if (!search.value) return;
  try {
    await invoke("price_check_open_site", { search: search.value });
  } catch (reason) {
    message.value = String(reason);
  }
}

function onKey(event: KeyboardEvent) {
  if (event.key === "Escape") {
    event.preventDefault();
    void invoke("price_check_close");
  } else if (event.key === "Enter" && (event.target as HTMLElement).tagName === "INPUT") {
    event.preventDefault();
    void runSearch();
  }
}

onMounted(async () => {
  window.addEventListener("keydown", onKey);
  await listen<Opened>("price-check://opened", (event) => show(event.payload));
  const first = await invoke<Opened | null>("price_check_current");
  if (first && !opened.value) show(first);
});
</script>

<template>
  <OverlayPanel ref="frame" size-command="price_check_size" :width="460">
    <template #head>
      <h1 :title="opened?.title">{{ opened?.title ?? "Price check" }}</h1>
      <span class="close"><Keys keys="Esc" size="sm" /> closes</span>
    </template>

    <template v-if="search">
      <p class="message" :class="tone" role="status">{{ message }}</p>
      <div class="tools">
        <button type="button" class="btn btn-quiet btn-sm" @click="openPage('wiki')">Wiki</button>
        <button type="button" class="btn btn-quiet btn-sm" @click="openPage('poe2db')">poe2db</button>
        <select v-if="recent.length > 1" class="select recent" aria-label="Recent price checks" value="" @change="showRecent">
          <option value="" disabled>Recent</option>
          <option v-for="(earlier, index) in recent" :key="index" :value="index">{{ earlier.title }}</option>
        </select>
      </div>

      <section v-if="search.stats.length" class="group" aria-label="Modifiers">
        <h2>
          Modifiers
          <span class="note">{{ search.name ? "found by name; turn a modifier on to filter its roll" : "click to turn on or off" }}</span>
        </h2>
        <div class="mods">
          <div
            v-for="(stat, index) in search.stats"
            :key="index"
            class="mod"
            :class="{ on: stat.enabled && searchable(stat), missing: !searchable(stat) }"
          >
            <button
              type="button"
              class="mod-text"
              role="switch"
              :aria-checked="stat.enabled && searchable(stat)"
              :disabled="!searchable(stat)"
              :title="searchable(stat) ? '' : 'The trade site has no stat for this line'"
              @click="toggle(index)"
            >
              <span v-if="kindTag(stat.kind)" class="tag">{{ kindTag(stat.kind) }}</span>
              {{ stat.text }}
              <span v-if="!searchable(stat)" class="tag">no trade stat</span>
            </button>
            <template v-if="searchable(stat) && stat.value !== null">
              <input
                class="input bound"
                inputmode="decimal"
                aria-label="Min"
                placeholder="min"
                :value="showNumber(stat.min)"
                @change="setBound(stat, 'min', ($event.target as HTMLInputElement).value)"
              />
              <input
                class="input bound"
                inputmode="decimal"
                aria-label="Max"
                placeholder="max"
                :value="showNumber(stat.max)"
                @change="setBound(stat, 'max', ($event.target as HTMLInputElement).value)"
              />
            </template>
          </div>
        </div>
      </section>

      <section class="group" aria-label="Item filters">
        <h2>Item</h2>
        <div v-if="canPickBase" class="seg" role="group" aria-label="Base type">
          <button type="button" :aria-pressed="!search.filters.anyBase" :class="{ on: !search.filters.anyBase }" @click="search.filters.anyBase = false">
            {{ search.base }}
          </button>
          <button
            type="button"
            :aria-pressed="search.filters.anyBase"
            :class="{ on: search.filters.anyBase }"
            :title="`Every base of ${search.info.itemClass}`"
            @click="search.filters.anyBase = true"
          >
            Any base type
          </button>
        </div>
        <div class="filters">
          <div v-for="filter in numbers" :key="filter.key" class="filter" :class="{ on: search.filters[filter.key] !== null }">
            <button
              type="button"
              class="filter-name"
              role="switch"
              :aria-checked="search.filters[filter.key] !== null"
              @click="toggleNumber(filter.key, filter.value)"
            >
              {{ filter.label }} <span class="item-value">{{ showNumber(filter.value) }}</span>
            </button>
            <input
              v-if="search.filters[filter.key] !== null"
              class="input bound"
              inputmode="decimal"
              :aria-label="`${filter.label} min`"
              :value="showNumber(search.filters[filter.key])"
              @change="setNumber(filter.key, ($event.target as HTMLInputElement).value)"
            />
          </div>
          <div v-if="search.unique !== null" class="filter">
            <span class="filter-name plain">Corrupted</span>
            <div class="seg small" role="group" aria-label="Corrupted">
              <button
                v-for="choice in [
                  ['any', 'Either'],
                  ['yes', 'Yes'],
                  ['no', 'No'],
                ]"
                :key="choice[0]"
                type="button"
                :class="{ on: corruptedValue === choice[0] }"
                :aria-pressed="corruptedValue === choice[0]"
                @click="setCorrupted(choice[0])"
              >
                {{ choice[1] }}
              </button>
            </div>
          </div>
        </div>
      </section>

      <section v-if="opened?.api" class="group" aria-label="Listings">
        <h2>Listings</h2>
        <div class="seg" role="group" aria-label="Which listings">
          <button
            v-for="choice in LISTING_CHOICES"
            :key="choice.value"
            type="button"
            :class="{ on: search.filters.listing === choice.value }"
            :aria-pressed="search.filters.listing === choice.value"
            :title="choice.long"
            @click="search.filters.listing = choice.value"
          >
            {{ choice.label }}
          </button>
        </div>
        <div class="listing-row">
          <label class="listed">
            Listed in
            <select
              class="select"
              :value="search.filters.listed ?? ''"
              @change="search.filters.listed = ($event.target as HTMLSelectElement).value || null"
            >
              <option v-for="choice in LISTED_CHOICES" :key="choice.label" :value="choice.value ?? ''">{{ choice.label }}</option>
            </select>
          </label>
          <div class="filter" :class="{ on: search.filters.onePerSeller }">
            <button
              type="button"
              class="filter-name"
              role="switch"
              :aria-checked="search.filters.onePerSeller"
              @click="search.filters.onePerSeller = !search.filters.onePerSeller"
            >
              One per seller
            </button>
          </div>
        </div>
      </section>

      <div class="actions">
        <button type="button" class="btn btn-primary" :disabled="busy" @click="runSearch">
          {{ opened?.api ? searchLabel(search) : "Open search on trade site" }}
        </button>
        <button v-if="opened?.api" type="button" class="btn btn-quiet" @click="openSite">Open on trade site</button>
      </div>

      <PriceList v-if="prices" :check="prices" sellers class="prices" />
    </template>
    <p v-else class="message">Press the price check key over an item.</p>

    <template #foot>
      Each Search sends one search to the trade site, like one key press.
    </template>
  </OverlayPanel>
</template>

<style>
/* This window is not see-through: it takes the focus, so it is drawn solid. */
html,
body,
#app {
  background: var(--wood-0);
}

body {
  overflow-y: auto;
  user-select: text;
}
</style>

<style scoped>
.ov-panel {
  border-radius: 0;
  background: var(--wood-0);
}

h1 {
  overflow: hidden;
  margin: 0;
  font-size: var(--text-lg);
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.close {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: var(--s1);
  margin-left: auto;
  color: var(--text-3);
  font-size: var(--text-xs);
}

.message {
  margin: 0;
  color: var(--text-2);
  font-size: var(--text-sm);
}

.message.ok {
  color: var(--ok);
}

.message.warn {
  color: var(--warn);
}

.message.error {
  color: var(--avoid);
}

.group {
  margin-top: var(--s3);
}

.tools {
  display: flex;
  align-items: center;
  gap: var(--s1);
  margin-top: var(--s2);
}

.recent {
  width: auto;
  max-width: 220px;
  height: 28px;
  margin-left: auto;
  font-size: var(--text-sm);
}

h2 {
  margin: 0 0 var(--s1);
  color: var(--text-3);
  font-size: var(--text-xs);
  font-weight: 600;
}

.note {
  margin-left: var(--s1);
  font-weight: 400;
}

.mods,
.filters {
  display: grid;
  gap: 3px;
}

.mod,
.filter {
  display: flex;
  align-items: center;
  gap: var(--s1);
}

/* A modifier is a pressable line: off it reads as plain text, on it becomes an ivory
   label with dark ink (chosen). */
.mod-text,
.filter-name {
  flex: 1;
  min-height: 28px;
  padding: 3px var(--s2);
  border: 1px solid var(--grain);
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--text-2);
  font: inherit;
  font-size: var(--text-sm);
  text-align: left;
  cursor: pointer;
}

.mod-text:hover:not(:disabled),
.filter-name:hover {
  background: var(--wood-3);
  color: var(--text);
}

.mod-text:focus-visible,
.filter-name:focus-visible,
.seg button:focus-visible {
  outline: 2px solid var(--brass);
  outline-offset: 1px;
}

.on > .mod-text,
.on > .filter-name {
  border-color: var(--label-edge);
  background: var(--label);
  color: var(--ink);
}

.missing .mod-text {
  border-style: dashed;
  color: var(--text-3);
  cursor: default;
}

.filter-name.plain {
  flex: none;
  min-width: 120px;
  border-color: transparent;
  cursor: default;
}

.tag {
  margin-right: var(--s1);
  padding: 0 4px;
  border: 1px solid currentColor;
  border-radius: 3px;
  font-size: 0.6875rem;
  opacity: 0.8;
}

.item-value {
  margin-left: var(--s1);
  color: var(--text-3);
}

.on .item-value {
  color: var(--ink-2);
}

/* A limit of a modifier that is off is kept but not searched. */
.mod:not(.on) .bound {
  opacity: 0.45;
}

.bound {
  flex: none;
  width: 58px;
  height: 28px;
  padding: 0 var(--s1);
  text-align: right;
}

.seg {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 2px;
  margin-bottom: var(--s2);
  padding: 2px;
  border: 1px solid var(--grain-strong);
  border-radius: var(--radius-sm);
}

.seg.small {
  margin-bottom: 0;
}

.seg button {
  min-height: 26px;
  padding: 0 var(--s3);
  border: 1px solid transparent;
  border-radius: 4px;
  background: transparent;
  color: var(--text-2);
  font: inherit;
  font-size: var(--text-sm);
  cursor: pointer;
}

.seg button:hover {
  background: var(--wood-3);
  color: var(--text);
}

.seg button.on {
  border-color: var(--label-edge);
  background: var(--label);
  color: var(--ink);
}

.listing-row {
  display: flex;
  align-items: center;
  gap: var(--s3);
}

.listed {
  display: inline-flex;
  align-items: center;
  gap: var(--s2);
  color: var(--text-2);
  font-size: var(--text-sm);
}

.listed .select {
  height: 28px;
  font-size: var(--text-sm);
}

.listing-row .filter-name {
  flex: none;
}

.actions {
  display: flex;
  gap: var(--s2);
  margin-top: var(--s3);
}

.prices {
  margin-top: var(--s3);
  padding-top: var(--s3);
  border-top: 1px solid var(--grain);
}
</style>
