<script setup lang="ts">
// The Ritual tab of Mechanics (roadmap Part 4f): every Omen, An Audience with the King and the most
// valuable uniques with today's poe2scout price, so the player knows the Favours worth
// deferring before the altar. The highlight price set here is the one the Favours key
// frames on the grid. Nothing is read from the game here.
import { computed, onMounted, ref } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { formatAge } from "../economy/format.ts";
import { highlightIn, isWatched, toggleWatched, worth, type RitualWatch, type WatchItem } from "../ritual.ts";
import type { Fetched, Found } from "../economy/types.ts";
import type { Settings } from "../settings.ts";
import Group from "../ui/Group.vue";
import Keys from "../ui/Keys.vue";
import Notice from "../ui/Notice.vue";
import LeadsTo from "../mechanics/LeadsTo.vue";
import AltarPicture from "../mechanics/ritual/AltarPicture.vue";
import SpendHelper from "../mechanics/ritual/SpendHelper.vue";
import MechanicPage from "../mechanics/MechanicPage.vue";
import { mechanic } from "../mechanics/list.ts";

const props = defineProps<{ settings: Settings }>();
const emit = defineEmits<{ save: [ritual: Settings["ritual"]]; navigate: [page: string] }>();

const data = ref<RitualWatch | null>(null);
const error = ref<string | null>(null);
const loading = ref(false);
const now = ref(Date.now() / 1000);

const highlightText = ref(String(props.settings.ritual?.highlightAbove ?? 1));
const highlight = computed(() => {
  const value = Number(highlightText.value.replace(",", "."));
  return Number.isFinite(value) && value >= 0 ? value : null;
});
const floor = computed(() => (data.value && highlight.value != null ? highlightIn(highlight.value, data.value) : Infinity));

const watched = computed(() => props.settings.ritual?.watched ?? []);
const omens = computed(() => data.value?.items.filter((item) => item.kind === "omen" || item.kind === "audience") ?? []);
const uniques = computed(
  () => data.value?.items.filter((item) => item.kind === "unique" && !(item.watched && item.price < floor.value)) ?? [],
);
const worthIt = computed(() => omens.value.filter((item) => item.price >= floor.value).length);
/** The watch list with prices where today's list has them. */
const mine = computed(() =>
  watched.value.map((name) => ({
    name,
    item: data.value?.items.find((item) => item.name.toLowerCase() === name.trim().toLowerCase()) ?? null,
  })),
);

const query = ref("");
const hits = ref<Found[]>([]);
let searchRun = 0;
async function search() {
  const wanted = query.value.trim();
  const run = ++searchRun;
  if (wanted.length < 2) {
    hits.value = [];
    return;
  }
  try {
    const found = await invoke<Fetched<Found[]>>("economy_search", { query: wanted });
    if (run === searchRun) hits.value = found.data.slice(0, 8);
  } catch {
    if (run === searchRun) hits.value = [];
  }
}

function toggle(name: string) {
  emit("save", { highlightAbove: highlight.value ?? props.settings.ritual?.highlightAbove ?? 1, watched: toggleWatched(watched.value, name) });
}

function marked(item: WatchItem): boolean {
  return item.price >= floor.value || isWatched(watched.value, item.name);
}

function kind(item: WatchItem): string {
  return item.kind === "audience" ? "opens the King in the Mists" : "";
}

async function load() {
  loading.value = true;
  error.value = null;
  try {
    data.value = await invoke<RitualWatch>("ritual_watch");
    now.value = Date.now() / 1000;
  } catch (reason) {
    error.value = String(reason);
  } finally {
    loading.value = false;
  }
}

function saveHighlight() {
  if (highlight.value == null) return;
  emit("save", { highlightAbove: highlight.value, watched: watched.value });
}

onMounted(load);
</script>

<template>
  <MechanicPage id="ritual" @navigate="emit('navigate', $event)">
    <template #picture><AltarPicture /></template>

    <template #tool>
      <SpendHelper class="spend" />

      <div class="notices">
        <Notice v-if="error" tone="error">
          {{ error }}
          <button type="button" class="inline-link" :disabled="loading" @click="load">Try again</button>
        </Notice>
        <Notice v-if="data?.note" tone="warn">{{ data.note }}</Notice>
      </div>

      <Group id="ritual-highlight" title="Highlight price">
        <template #help>With the Favours window open in the game, press
          <Keys :keys="settings.hotkeys.favoursHighlight || settings.hotkeys.tradeSearch" size="sm" />
          with the mouse off the items. Favours worth this much or more get a frame. It never buys,
          defers or rerolls for you.<template v-if="settings.hotkeys.favoursHighlight"> Hover a Favour first
          to see whether to buy or defer it, and its value per 1,000 Tribute.</template></template>
        <label class="field">
          <input
            v-model="highlightText"
            class="input amount"
            inputmode="decimal"
            aria-label="Highlight price in Divine Orbs"
            @change="saveHighlight"
          />
          <span>Divine Orbs</span>
        </label>
        <p v-if="highlight == null" class="muted warn">Type a number, such as 1 or 0.5.</p>
      </Group>

      <Group id="ritual-mine" title="Your watch list">
        <template #help>
          Items you always want framed on the grid, whatever their price: an Omen you use, a unique for your build.
          Add with the search, or with ☆ on any line below.
        </template>
        <ul v-if="mine.length" class="rows">
          <li v-for="entry in mine" :key="entry.name" class="valuable">
            <img v-if="entry.item?.icon" :src="entry.item.icon" alt="" class="icon" />
            <span v-else class="icon" aria-hidden="true"></span>
            <span class="name">{{ entry.name }}</span>
            <span class="price">
              {{ data && entry.item ? worth(entry.item.price, data) : "" }}
              <button type="button" class="star" :aria-label="`Take ${entry.name} off your watch list`" title="Take off" @click="toggle(entry.name)">★</button>
            </span>
          </li>
        </ul>
        <p v-else class="muted">Nothing yet.</p>
        <label class="field search">
          <input v-model="query" class="input" placeholder="Add an item: type part of its name" aria-label="Search an item to watch" @input="search" />
        </label>
        <ul v-if="hits.length" class="hits">
          <li v-for="hit in hits" :key="hit.id">
            <button type="button" class="hit" :disabled="isWatched(watched, hit.name)" @click="toggle(hit.name); query = ''; hits = []">
              {{ hit.name }}<span v-if="hit.base" class="kind"> {{ hit.base }}</span>
              <span class="kind">{{ isWatched(watched, hit.name) ? "watched" : "add" }}</span>
            </button>
          </li>
        </ul>
      </Group>
    </template>

    <template #worth>
      <p v-if="loading && !data" class="muted">Loading today's prices…</p>

      <template v-if="data">
        <Group id="ritual-omens" title="Omens and the King">
          <template #help>
            {{ worthIt }} worth {{ highlight ?? "?" }} div or more. Prices from poe2scout, {{ formatAge(now - data.fetchedAt) }}.
          </template>
          <ol class="rows">
            <li v-for="item in omens" :key="item.name" :class="{ valuable: marked(item) }">
              <img v-if="item.icon" :src="item.icon" alt="" class="icon" />
              <span v-else class="icon" aria-hidden="true"></span>
              <span class="name">{{ item.name }} <span class="kind">{{ kind(item) }}</span></span>
              <span class="price">
                {{ worth(item.price, data) }}
                <button
                  type="button"
                  class="star"
                  :aria-label="isWatched(watched, item.name) ? `Take ${item.name} off your watch list` : `Always frame ${item.name}`"
                  :title="isWatched(watched, item.name) ? 'On your watch list' : 'Always frame this'"
                  @click="toggle(item.name)"
                >{{ isWatched(watched, item.name) ? "★" : "☆" }}</button>
              </span>
            </li>
          </ol>
        </Group>

        <Group id="ritual-uniques" title="Most valuable uniques">
          <template #help>Any unique can be a Favour; most are cheap. These are the ones worth a close look.</template>
          <ol class="rows">
            <li v-for="item in uniques" :key="item.name" :class="{ valuable: marked(item) }">
              <img v-if="item.icon" :src="item.icon" alt="" class="icon" />
              <span v-else class="icon" aria-hidden="true"></span>
              <span class="name">{{ item.name }}</span>
              <span class="price">
                {{ worth(item.price, data) }}
                <button
                  type="button"
                  class="star"
                  :aria-label="isWatched(watched, item.name) ? `Take ${item.name} off your watch list` : `Always frame ${item.name}`"
                  :title="isWatched(watched, item.name) ? 'On your watch list' : 'Always frame this'"
                  @click="toggle(item.name)"
                >{{ isWatched(watched, item.name) ? "★" : "☆" }}</button>
              </span>
            </li>
          </ol>
        </Group>
      </template>

      <Group id="ritual-leads" title="Leads to">
        <LeadsTo :stops="mechanic('ritual')!.leads!" />
      </Group>
    </template>
  </MechanicPage>
</template>

<style scoped>
.notices:empty {
  display: none;
}

.spend,
.notices {
  margin-bottom: var(--s4);
}

.field {
  display: flex;
  gap: var(--s2);
  align-items: center;
}

.amount {
  width: 6em;
}

.muted {
  color: var(--text-3);
  font-size: var(--text-sm);
}

.warn {
  color: var(--warn);
}

.rows {
  display: grid;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.rows li {
  display: grid;
  grid-template-columns: 28px 1fr auto;
  gap: var(--s2);
  align-items: center;
  padding: 3px var(--s2);
  border-radius: var(--radius-sm);
}

.icon {
  width: 28px;
  height: 28px;
  object-fit: contain;
}

.kind {
  color: var(--text-3);
  font-size: var(--text-xs);
}

.price {
  font-weight: 600;
  text-align: right;
}

.star {
  margin-left: var(--s2);
  padding: 0 4px;
  border: 0;
  background: none;
  color: inherit;
  font-size: var(--text-md);
  cursor: pointer;
}

.search {
  margin-top: var(--s3);
}

.search .input {
  width: 100%;
}

.hits {
  display: grid;
  gap: 2px;
  margin: var(--s2) 0 0;
  padding: 0;
  list-style: none;
}

.hit {
  display: flex;
  gap: var(--s2);
  width: 100%;
  padding: 4px var(--s2);
  border: 0;
  border-radius: var(--radius-sm);
  background: none;
  color: inherit;
  text-align: left;
  cursor: pointer;
}

.hit:hover:not(:disabled) {
  background: var(--wood-3, rgba(255, 255, 255, 0.05));
}

/* Worth the highlight price, or watched: an ivory label, as on the grid. */
.rows li.valuable {
  background: var(--label);
  color: var(--ink);
}

.valuable .kind {
  color: var(--ink-2);
}
</style>
