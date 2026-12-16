<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { invoke } from "@tauri-apps/api/core";
import MarketTile from "../economy/MarketTile.vue";
import PriceChart from "../economy/PriceChart.vue";
import PriceTable from "../economy/PriceTable.vue";
import {
  arrange,
  direction,
  formatAge,
  formatChange,
  formatNumber,
  formatPrice,
  movers,
  recent,
  shortCurrency,
  spread,
  starKey,
  type PriceUnit,
  type SortKey,
} from "../economy/format.ts";
import type { Category, Exchange, Fetched, Found, Item, League, Point, SourceCheck, Starred, Traded } from "../economy/types.ts";
import type { Settings } from "../settings.ts";
import EmptyState from "../ui/EmptyState.vue";
import FilterField from "../ui/FilterField.vue";
import Group from "../ui/Group.vue";
import Icon from "../ui/Icon.vue";
import Notice from "../ui/Notice.vue";
import PageHeader from "../ui/PageHeader.vue";
import Select from "../ui/Select.vue";

// Prices for the current league. Nothing is asked until this page opens; the Rust side
// keeps answers on disk (lists 15 minutes, history an hour) and caps requests.

const props = defineProps<{ settings: Settings }>();
const emit = defineEmits<{ save: [economy: Settings["economy"]] }>();

type Kind = Category["kind"];

const league = ref<League>();
const categories = ref<Category[]>([]);
/** "overview", "starred", or "kind:category". */
const chosen = ref("overview");
const items = ref<Item[]>([]);
/** Lists loaded this visit, by "kind:category". */
const lists = ref<Record<string, Item[]>>({});
const exchange = ref<Exchange | null>(null);
const fetchedAt = ref(0);
const loading = ref(false);
const error = ref("");
const notes = ref<string[]>([]);
const query = ref("");
const sort = ref<SortKey>("price");

const selected = ref<Item | null>(null);
const history = ref<Point[]>([]);
const historyError = ref("");
const historyLoading = ref(false);
const range = ref(0);

const found = ref<Found[]>([]);
const searching = ref(false);

const checks = ref<SourceCheck[]>([]);
/** Picture address → data URL, filled in after the list shows. */
const icons = ref<Record<string, string>>({});
let iconRun = 0;

async function loadIcons(urls: (string | null | undefined)[], replaces = true) {
  // A new list stops the pictures of the one before; the page's own pictures never stop.
  const run = replaces ? ++iconRun : iconRun;
  const wanted = [...new Set(urls.filter((url): url is string => !!url))];
  let missing = wanted.filter((url) => !(url in icons.value));
  // A few at a time, so the first rows fill in quickly; never asks twice for one picture.
  while (missing.length && run === iconRun) {
    const batch = missing.slice(0, 20);
    missing = missing.slice(20);
    try {
      const got = await invoke<Record<string, string>>("economy_icons", { urls: batch });
      icons.value = { ...icons.value, ...Object.fromEntries(batch.map((url) => [url, got[url] ?? ""])) };
    } catch {
      return;
    }
  }
}
const now = ref(Date.now() / 1000);

const view = computed(() => (chosen.value === "overview" || chosen.value === "starred" ? chosen.value : "category"));
const kind = computed(() => chosen.value.split(":")[0] as Kind);
const category = computed(() => chosen.value.split(":").slice(1).join(":"));
const currencyGroups = computed(() => categories.value.filter((c) => c.kind === "currency"));
const uniqueGroups = computed(() => categories.value.filter((c) => c.kind === "unique"));
const shownItems = computed(() => arrange(items.value, query.value, sort.value));
const base = computed(() => shortCurrency(league.value?.base ?? "Exalted Orb"));
const unit = computed<PriceUnit>(() => {
  const value = props.settings.economy?.unit;
  return value === "base" || value === "divine" ? value : "auto";
});

const starredList = computed<Starred[]>(() => props.settings.economy?.starred ?? []);
const starredKeys = computed(() => new Set(starredList.value.map(starKey)));

const traded = computed(() => {
  const map = new Map<string, Traded>();
  for (const entry of exchange.value?.traded ?? []) map.set(entry.baseId, entry);
  return map;
});

const kindByCategory = computed(() => new Map(categories.value.map((c) => [c.id, c.kind])));
const labelByCategory = computed(() => new Map(categories.value.map((c) => [c.id, c.label])));

function kindOf(item: Pick<Item, "category">): Kind {
  return kindByCategory.value.get(item.category) ?? (item.category === "currency" ? "currency" : "unique");
}

const fallbackLeague = { base: "Exalted Orb", divine: null };

function price(value: number | null) {
  return formatPrice(value, league.value ?? fallbackLeague, unit.value);
}

function note<T>(fetched: Fetched<T>): T {
  if (fetched.note && !notes.value.includes(fetched.note)) notes.value.push(fetched.note);
  return fetched.data;
}

async function loadBasics() {
  if (!league.value) league.value = note(await invoke<Fetched<League>>("economy_league"));
  if (!categories.value.length) {
    categories.value = note(await invoke<Fetched<Category[]>>("economy_categories"));
    const pictures = [league.value?.baseIcon, league.value?.divineIcon, ...categories.value.map((c) => c.icon)];
    void loadIcons(pictures, false);
  }
}

async function loadCategory(k: Kind, c: string): Promise<Item[]> {
  const key = `${k}:${c}`;
  const list = await invoke<Fetched<Item[]>>("economy_list", { kind: k, category: c });
  lists.value = { ...lists.value, [key]: note(list) };
  fetchedAt.value = fetchedAt.value ? Math.min(fetchedAt.value, list.fetchedAt) : list.fetchedAt;
  return list.data;
}

async function loadExchange() {
  if (exchange.value) return;
  // The cross-check is optional: the page works without it.
  try {
    exchange.value = note(await invoke<Fetched<Exchange>>("economy_exchange"));
  } catch (reason) {
    notes.value.push(`No currency exchange check: ${String(reason)}`);
  }
}

/** The starred items' current rows, in the order they were starred. */
const starredItems = computed(() =>
  starredList.value
    .map((star) => lists.value[`${star.kind}:${star.category}`]?.find((item) => item.id === star.id))
    .filter((item): item is Item => !!item),
);

const missingStars = computed(() =>
  starredList.value.filter(
    (star) =>
      lists.value[`${star.kind}:${star.category}`] &&
      !lists.value[`${star.kind}:${star.category}`].some((item) => item.id === star.id),
  ),
);

async function loadStarred() {
  const wanted = [...new Set(starredList.value.map((star) => `${star.kind}:${star.category}`))];
  for (const key of wanted) {
    if (lists.value[key]) continue;
    const [k, ...rest] = key.split(":");
    try {
      await loadCategory(k as Kind, rest.join(":"));
    } catch (reason) {
      notes.value.push(`Starred items in ${labelByCategory.value.get(rest.join(":")) ?? rest.join(":")}: ${String(reason)}`);
    }
  }
  void loadIcons(starredItems.value.map((item) => item.icon), false);
}

async function load() {
  loading.value = true;
  error.value = "";
  notes.value = [];
  selected.value = null;
  fetchedAt.value = 0;
  try {
    await loadBasics();
    if (view.value === "overview") {
      const currency = await loadCategory("currency", "currency");
      items.value = currency;
      void loadIcons(currency.map((item) => item.icon));
      await loadExchange();
      await loadStarred();
    } else if (view.value === "starred") {
      await loadStarred();
      items.value = starredItems.value;
    } else {
      items.value = await loadCategory(kind.value, category.value);
      void loadIcons(items.value.map((item) => item.icon));
      if (kind.value === "currency") await loadExchange();
    }
  } catch (reason) {
    error.value = String(reason);
    items.value = [];
  } finally {
    loading.value = false;
    now.value = Date.now() / 1000;
    checks.value = await invoke<SourceCheck[]>("economy_checks").catch(() => []);
  }
}

async function open(item: Item) {
  if (selected.value?.id === item.id && selected.value.category === item.category) {
    selected.value = null;
    return;
  }
  selected.value = item;
  history.value = [];
  historyError.value = "";
  historyLoading.value = true;
  range.value = 0;
  try {
    const fetched = await invoke<Fetched<Point[]>>("economy_history", { item: item.id });
    if (selected.value?.id !== item.id) return;
    history.value = note(fetched);
  } catch (reason) {
    historyError.value = String(reason);
  } finally {
    historyLoading.value = false;
    checks.value = await invoke<SourceCheck[]>("economy_checks").catch(() => []);
  }
}

function toggleStar(item: Item) {
  const star: Starred = { kind: kindOf(item), category: item.category, id: item.id, name: item.name };
  const key = starKey(star);
  const starred = starredKeys.value.has(key)
    ? starredList.value.filter((s) => starKey(s) !== key)
    : [...starredList.value, star];
  emit("save", { starred, unit: props.settings.economy?.unit || "auto" });
}

function unstar(star: Starred) {
  emit("save", { starred: starredList.value.filter((s) => starKey(s) !== starKey(star)), unit: props.settings.economy?.unit || "auto" });
}

function setUnit(value: string) {
  emit("save", { starred: starredList.value, unit: value });
}

function choose(value: string) {
  chosen.value = value;
}

// Overview
const pulse = computed(() => {
  const currency = lists.value["currency:currency"] ?? [];
  const divine = currency.find((item) => item.name === "Divine Orb");
  const byVolume = [...(exchange.value?.traded ?? [])]
    .map((entry) => ({ entry, item: currency.find((item) => item.baseId === entry.baseId) }))
    .filter((pair): pair is { entry: Traded; item: Item } => !!pair.item && pair.item !== divine)
    .slice(0, divine ? 3 : 4);
  return { divine, byVolume };
});
const moves = computed(() => movers(lists.value["currency:currency"] ?? [], 6));

// Search in every category, as the player types (once they pause).
let searchTimer: number | undefined;
let searchRun = 0;
watch(query, (text) => {
  window.clearTimeout(searchTimer);
  const wanted = text.trim();
  if (wanted.length < 2) {
    found.value = [];
    searching.value = false;
    return;
  }
  searching.value = true;
  searchTimer = window.setTimeout(async () => {
    const run = ++searchRun;
    try {
      const hits = await invoke<Fetched<Found[]>>("economy_search", { query: wanted });
      if (run !== searchRun) return;
      found.value = note(hits);
      void loadIcons(found.value.map((hit) => hit.icon), false);
    } catch (reason) {
      if (run === searchRun) found.value = [];
      notes.value.push(`Search: ${String(reason)}`);
    } finally {
      if (run === searchRun) searching.value = false;
    }
  }, 350);
});

/** Hits that are not already rows of the list on screen. */
const elsewhere = computed(() => {
  if (view.value !== "category") return found.value;
  return found.value.filter((hit) => !(hit.category === category.value && items.value.some((item) => item.id === hit.id)));
});

async function goTo(hit: Found) {
  const k = kindOf(hit);
  query.value = "";
  const target = `${k}:${hit.category}`;
  if (chosen.value === target && !loading.value) {
    const item = items.value.find((row) => row.id === hit.id);
    if (item) void open(item);
    return;
  }
  chosen.value = target;
  // The list loads through the watcher; open the item once it is there.
  const stop = watch(loading, (busy) => {
    if (busy) return;
    stop();
    const item = items.value.find((row) => row.id === hit.id);
    if (item) void open(item);
  });
}

// Detail
const ranges = computed(() =>
  selected.value && kindOf(selected.value) === "currency"
    ? [
        { label: "1 day", seconds: 86_400 },
        { label: "3 days", seconds: 3 * 86_400 },
        { label: "1 week", seconds: 0 },
      ]
    : [
        { label: "1 week", seconds: 7 * 86_400 },
        { label: "2 weeks", seconds: 14 * 86_400 },
        { label: "All", seconds: 0 },
      ],
);
const shownHistory = computed(() => recent(history.value, range.value));
const stats = computed(() => spread(shownHistory.value));
const selectedStarred = computed(() =>
  selected.value ? starredKeys.value.has(starKey({ kind: kindOf(selected.value), category: selected.value.category, id: selected.value.id })) : false,
);

function tradedFor(item: Item): Traded | undefined {
  return item.baseId ? traded.value.get(item.baseId) : undefined;
}

watch(chosen, () => void load());
watch(
  () => starredList.value.length,
  () => {
    if (view.value !== "category") void loadStarred().then(() => view.value === "starred" && (items.value = starredItems.value));
  },
);
onMounted(() => void load());
</script>

<template>
  <PageHeader title="Economy">
    Prices in <strong>{{ league?.name ?? "the current league" }}</strong> from poe2scout.
    Currency is checked against GGG's currency exchange for the last finished hour.
    OpenExile asks only while this page is open, and keeps prices for 15 minutes.
  </PageHeader>

  <div class="notices">
    <Notice v-if="error" tone="error">
      {{ error }}
      <button type="button" class="inline-link" :disabled="loading" @click="load">Try again</button>
    </Notice>
    <Notice v-for="text in notes" :key="text" tone="warn">{{ text }}</Notice>
  </div>

  <div class="economy-wrap">
    <div class="economy">
      <nav class="categories" aria-label="Economy views">
        <ul>
          <li>
            <button type="button" class="cat" :aria-current="chosen === 'overview' ? 'page' : undefined" @click="choose('overview')">
              <span class="cat-icon" aria-hidden="true"><Icon name="chart" /></span>
              Overview
            </button>
          </li>
          <li>
            <button type="button" class="cat" :aria-current="chosen === 'starred' ? 'page' : undefined" @click="choose('starred')">
              <span class="cat-icon" aria-hidden="true"><Icon name="star" /></span>
              Starred
              <span v-if="starredList.length" class="count">{{ starredList.length }}</span>
            </button>
          </li>
        </ul>
        <template v-for="group in [{ title: 'Currency', list: currencyGroups }, { title: 'Uniques', list: uniqueGroups }]" :key="group.title">
          <h2 v-if="group.list.length" class="cat-title">{{ group.title }}</h2>
          <ul v-if="group.list.length">
            <li v-for="c in group.list" :key="`${c.kind}:${c.id}`">
              <button
                type="button"
                class="cat"
                :aria-current="chosen === `${c.kind}:${c.id}` ? 'page' : undefined"
                @click="choose(`${c.kind}:${c.id}`)"
              >
                <span class="cat-icon" aria-hidden="true">
                  <img v-if="c.icon && icons[c.icon]" :src="icons[c.icon]" alt="" width="24" height="24" />
                </span>
                {{ c.label }}
              </button>
            </li>
          </ul>
        </template>
      </nav>

      <div class="main">
        <div class="toolbar">
          <span class="category-select">
            <label class="sr-only" for="economy-category">View</label>
            <Select
              id="economy-category"
              :value="chosen"
              :disabled="loading && !categories.length"
              @change="chosen = ($event.target as HTMLSelectElement).value"
            >
              <option value="overview">Overview</option>
              <option value="starred">Starred</option>
              <optgroup v-if="currencyGroups.length" label="Currency">
                <option v-for="c in currencyGroups" :key="c.id" :value="`currency:${c.id}`">{{ c.label }}</option>
              </optgroup>
              <optgroup v-if="uniqueGroups.length" label="Uniques">
                <option v-for="c in uniqueGroups" :key="c.id" :value="`unique:${c.id}`">{{ c.label }}</option>
              </optgroup>
            </Select>
          </span>
          <FilterField v-model="query" class="search" label="Search every item" placeholder="Search every item" />
          <template v-if="view !== 'overview'">
            <label class="sr-only" for="economy-sort">Sort by</label>
            <Select id="economy-sort" :value="sort" @change="sort = ($event.target as HTMLSelectElement).value as SortKey">
              <option value="price">Highest price</option>
              <option value="changeDay">Biggest rise, 24 h</option>
              <option value="changeWeek">Biggest rise, 7 days</option>
              <option value="name">Name</option>
            </Select>
          </template>
          <div class="units" role="group" aria-label="Show prices in">
            <button
              v-for="option in [
                { value: 'auto', label: 'Auto' },
                { value: 'base', label: base },
                { value: 'divine', label: 'div' },
              ]"
              :key="option.value"
              type="button"
              :class="{ on: unit === option.value }"
              :aria-pressed="unit === option.value"
              :title="option.value === 'auto' ? 'Divines once an item is worth one' : `Every price in ${option.label}`"
              @click="setUnit(option.value)"
            >
              {{ option.label }}
            </button>
          </div>
        </div>

        <Group v-if="query.trim().length >= 2 && (searching || elsewhere.length || view !== 'category')" class="hits" id="economy-hits" :title="view === 'category' ? 'In other categories' : 'Search results'">
          <p v-if="searching && !elsewhere.length" class="muted" role="status">Searching every category…</p>
          <p v-else-if="!elsewhere.length" class="muted">Nothing called “{{ query.trim() }}” has a price.</p>
          <ul v-else class="hit-list">
            <li v-for="hit in elsewhere" :key="`${hit.category}:${hit.id}`">
              <button type="button" class="hit" @click="goTo(hit)">
                <span class="icon-box" aria-hidden="true">
                  <img v-if="hit.icon && icons[hit.icon]" :src="icons[hit.icon]" alt="" width="28" height="28" />
                </span>
                <span class="hit-name" :class="kindOf(hit)">
                  {{ hit.name }}
                  <span class="sub">{{ [hit.base, labelByCategory.get(hit.category) ?? hit.category].filter(Boolean).join(" · ") }}</span>
                </span>
                <span class="hit-price">{{ price(hit.price).main }}</span>
              </button>
            </li>
          </ul>
        </Group>

        <Group v-if="selected" id="economy-detail" class="detail-group" :title="selected.name">
          <template #help>
            <template v-if="selected.base">{{ selected.base }} · </template>
            {{ labelByCategory.get(selected.category) ?? selected.category }} ·
            {{ kindOf(selected) === "currency" ? "hourly prices for the last week" : "prices every 6 hours" }}
          </template>
          <template #actions>
            <button type="button" class="btn btn-quiet" :aria-pressed="selectedStarred" @click="toggleStar(selected)">
              <Icon name="star" :class="{ 'star-on': selectedStarred }" /> {{ selectedStarred ? "Starred" : "Star" }}
            </button>
            <button type="button" class="btn btn-quiet" @click="selected = null"><Icon name="close" /> Close</button>
          </template>
          <div class="detail">
            <dl class="facts">
              <img
                v-if="selected.icon && icons[selected.icon]"
                class="detail-icon"
                :src="icons[selected.icon]"
                alt=""
                width="56"
                height="56"
              />
              <div>
                <dt>Price now</dt>
                <dd class="big">
                  {{ price(selected.price).main }}
                  <span v-if="price(selected.price).sub" class="sub">{{ price(selected.price).sub }}</span>
                </dd>
              </div>
              <div>
                <dt>24 hours</dt>
                <dd class="change" :class="direction(selected.changeDay)">{{ formatChange(selected.changeDay) || "–" }}</dd>
              </div>
              <div>
                <dt>7 days</dt>
                <dd class="change" :class="direction(selected.changeWeek)">{{ formatChange(selected.changeWeek) || "–" }}</dd>
              </div>
              <div v-if="selected.listed != null">
                <dt>Listed</dt>
                <dd>{{ formatNumber(selected.listed) }}</dd>
              </div>
              <div v-if="tradedFor(selected)">
                <dt>Currency exchange, last hour</dt>
                <dd>
                  {{ formatNumber(tradedFor(selected)!.price) }} {{ base }}
                  <span class="sub">{{ formatNumber(tradedFor(selected)!.volume) }} traded</span>
                </dd>
              </div>
            </dl>
            <div class="chart-head">
              <div class="ranges" role="group" aria-label="Chart range">
                <button
                  v-for="option in ranges"
                  :key="option.label"
                  type="button"
                  :class="{ on: range === option.seconds }"
                  :aria-pressed="range === option.seconds"
                  @click="range = option.seconds"
                >
                  {{ option.label }}
                </button>
              </div>
              <p v-if="stats" class="range-stats">
                Low <strong>{{ price(stats.low).main }}</strong> · High <strong>{{ price(stats.high).main }}</strong>
                <template v-if="stats.change != null">
                  · <span class="change" :class="direction(stats.change)">{{ formatChange(stats.change) }}</span> over this range
                </template>
              </p>
            </div>
            <p v-if="historyLoading" class="muted" role="status">Loading the price history…</p>
            <Notice v-else-if="historyError" tone="error">{{ historyError }}</Notice>
            <PriceChart
              v-else
              :points="shownHistory"
              :unit="base"
              :label="`Price of ${selected.name} over time, in ${league?.base ?? 'Exalted Orb'}`"
            />
          </div>
        </Group>

        <!-- Overview -->
        <template v-if="view === 'overview'">
          <p v-if="loading && !pulse.divine" class="muted status" role="status">Loading the market…</p>
          <template v-else>
            <section class="pulse" aria-label="Market pulse">
              <MarketTile
                v-if="pulse.divine"
                :item="pulse.divine"
                kind="currency"
                :league="league"
                :unit="unit"
                :icon="pulse.divine.icon ? icons[pulse.divine.icon] : undefined"
                eyebrow="Divine Orb today"
                @open="open"
              />
              <MarketTile
                v-for="{ entry, item } in pulse.byVolume"
                :key="item.id"
                :item="item"
                kind="currency"
                :league="league"
                :unit="unit"
                :icon="item.icon ? icons[item.icon] : undefined"
                eyebrow="Most traded, last hour"
                :note="`${formatNumber(entry.volume)} traded`"
                @open="open"
              />
            </section>

            <div class="movers">
              <Group v-for="side in [{ title: 'Rising today', list: moves.risers }, { title: 'Falling today', list: moves.fallers }]" :key="side.title" :title="side.title">
                <template #help>Currency, change over the last 24 hours.</template>
                <p v-if="!side.list.length" class="muted">Nothing moved much.</p>
                <ol v-else class="mover-list">
                  <li v-for="item in side.list" :key="item.id">
                    <button type="button" class="mover" @click="open(item)">
                      <span class="icon-box" aria-hidden="true">
                        <img v-if="item.icon && icons[item.icon]" :src="icons[item.icon]" alt="" width="28" height="28" />
                      </span>
                      <span class="mover-name">{{ item.name }}</span>
                      <span class="mover-price">{{ price(item.price).main }}</span>
                      <span class="change" :class="direction(item.changeDay)">{{ formatChange(item.changeDay) }}</span>
                    </button>
                  </li>
                </ol>
              </Group>
            </div>

            <Group id="economy-starred" title="Starred">
              <template #help>Your items, wherever they are. Star any row with the ☆ before its name.</template>
              <EmptyState v-if="!starredList.length" icon="star" title="No starred items yet">
                Open a category and press the star next to an item to keep it here.
              </EmptyState>
              <div v-else class="starred-grid">
                <MarketTile
                  v-for="item in starredItems"
                  :key="`${item.category}:${item.id}`"
                  :item="item"
                  :kind="kindOf(item)"
                  :league="league"
                  :unit="unit"
                  :icon="item.icon ? icons[item.icon] : undefined"
                  @open="open"
                />
              </div>
            </Group>
          </template>
        </template>

        <!-- A category, or the starred list -->
        <Group v-else class="price-list">
          <p v-if="loading" class="muted status" role="status">Loading prices…</p>
          <EmptyState v-else-if="view === 'starred' && !starredList.length" icon="star" title="No starred items yet">
            Press the star next to any item to keep it here and on the overview.
          </EmptyState>
          <EmptyState v-else-if="!items.length && !error" icon="chart" title="No prices in this category">
            poe2scout has no prices here yet. Try another category.
          </EmptyState>
          <EmptyState v-else-if="!shownItems.length && query" icon="search" title="Nothing matches here">
            No item in this list has “{{ query }}” in its name.
          </EmptyState>
          <PriceTable
            v-else-if="shownItems.length"
            :items="shownItems"
            :league="league"
            :unit="unit"
            :icons="icons"
            :traded="view === 'category' && kind === 'currency' && exchange ? traded : null"
            :starred="starredKeys"
            :kind-of="kindOf"
            :selected-id="selected?.id ?? null"
            :category-of="view === 'starred' ? (item: Item) => labelByCategory.get(item.category) ?? item.category : undefined"
            @open="open"
            @star="toggleStar"
          />
          <p v-if="view === 'starred' && missingStars.length" class="muted gone">
            poe2scout no longer lists:
            <template v-for="(star, index) in missingStars" :key="starKey(star)">
              {{ index ? ", " : "" }}{{ star.name }}
              <button type="button" class="inline-link" @click="unstar(star)">unstar</button>
            </template>
          </p>
        </Group>
      </div>
    </div>
  </div>

  <footer class="credits">
    <p>
      Prices: poe2scout (api.poe2scout.com). Currency trades: Path of Exile Currency Exchange
      (GGG). <template v-if="fetchedAt">Prices fetched {{ formatAge(now - fetchedAt) }}.</template>
    </p>
    <details class="checks">
      <summary>Source limits</summary>
      <p v-if="!checks.length" class="muted">Nothing was asked from the sources yet this run.</p>
      <div v-for="check in checks" :key="check.source" class="check">
        <p>
          <strong>{{ check.source }}</strong>: HTTP {{ check.status }},
          {{ formatAge(now - check.at) }}.
          <template v-if="!check.headers.length">No rate-limit headers.</template>
        </p>
        <ul v-if="check.headers.length">
          <li v-for="[name, value] in check.headers" :key="name"><code>{{ name }}: {{ value }}</code></li>
        </ul>
      </div>
    </details>
  </footer>
</template>

<style scoped>
.notices {
  display: grid;
  gap: var(--s2);
}

.notices:not(:empty) {
  margin-bottom: var(--s4);
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s2);
  align-items: center;
  margin-bottom: var(--s4);
}

.search {
  flex: 1 1 220px;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.muted {
  color: var(--text-2);
}

.status {
  margin: 0;
  padding: var(--s4) 0;
}

/* Segmented buttons: the chosen one is an ivory label. */
.units,
.ranges {
  display: inline-flex;
  flex: none;
  padding: 2px;
  border: 1px solid var(--grain-strong);
  border-radius: var(--radius-sm);
  background: var(--wood-0);
}

.units button,
.ranges button {
  min-width: 44px;
  min-height: 28px;
  padding: 0 var(--s2);
  border: 0;
  border-radius: 3px;
  background: none;
  color: var(--text-2);
  font: inherit;
  font-size: var(--text-sm);
  cursor: pointer;
}

.units button:hover,
.ranges button:hover {
  color: var(--text);
}

.units button.on,
.ranges button.on {
  background: var(--label);
  color: var(--ink);
  font-weight: 600;
}

.price-list,
.hits,
.detail-group {
  container-type: inline-size;
}

.price-list :deep(.body) {
  padding-top: var(--s2);
}

.hits,
.detail-group {
  margin-bottom: var(--s4);
}

.hit-list,
.mover-list {
  display: grid;
  gap: 2px;
  margin: 0;
  padding: 0 0 var(--s2);
  list-style: none;
}

.hit-list {
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: var(--s1) var(--s3);
}

.hit,
.mover {
  display: flex;
  gap: var(--s2);
  align-items: center;
  width: 100%;
  min-height: 40px;
  padding: var(--s1) var(--s2);
  border: 0;
  border-radius: var(--radius-sm);
  background: none;
  color: var(--text);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.hit:hover,
.mover:hover {
  background: var(--wood-3);
}

.icon-box {
  display: grid;
  flex: none;
  place-items: center;
  width: 28px;
  height: 28px;
}

.icon-box img {
  max-width: 28px;
  max-height: 28px;
  object-fit: contain;
}

.hit-name {
  flex: 1;
  min-width: 0;
  font-weight: 600;
}

.hit-name.currency,
.mover-name {
  color: var(--rarity-currency);
}

.hit-name.unique {
  color: var(--rarity-unique);
}

.hit-price,
.mover-price {
  color: var(--text-2);
  white-space: nowrap;
}

.mover-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mover .change {
  min-width: 64px;
  font-weight: 600;
  text-align: right;
}

.sub {
  display: block;
  color: var(--text-3);
  font-size: var(--text-xs);
  font-weight: 400;
}

.change.flat {
  color: var(--text-3);
}

/* Price movement: green up, red down (owner, 2026-12-16; see DESIGN.md). */
.change.up {
  color: var(--ok);
}

.change.down {
  color: var(--avoid);
}

.pulse {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  gap: var(--s3);
  margin-bottom: var(--s4);
}

.movers {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: var(--s4);
  margin-bottom: var(--s4);
}

.movers .group + .group {
  margin-top: 0;
}

.starred-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  gap: var(--s3);
  padding-bottom: var(--s3);
}

.gone {
  margin: var(--s2) 0;
  font-size: var(--text-sm);
}

.economy-wrap {
  container-type: inline-size;
}

.economy {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--s4);
}

.categories {
  display: none;
}

@container (min-width: 900px) {
  .economy {
    grid-template-columns: 220px minmax(0, 1fr);
    align-items: start;
  }

  .categories {
    display: block;
    position: sticky;
    top: var(--s4);
    padding: var(--s2);
    border: 1px solid var(--grain);
    border-radius: var(--radius);
    background: var(--wood-2);
  }

  .category-select {
    display: none;
  }
}

.cat-title {
  margin: var(--s2) var(--s2) var(--s1);
  color: var(--text-3);
  font-size: var(--text-xs);
  font-weight: 600;
}

.categories ul {
  margin: 0 0 var(--s2);
  padding: 0;
  list-style: none;
}

.cat {
  display: flex;
  gap: var(--s2);
  align-items: center;
  width: 100%;
  min-height: 34px;
  padding: 2px var(--s2);
  border: 0;
  border-radius: var(--radius-sm);
  background: none;
  color: var(--text-2);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.cat:hover {
  background: var(--wood-3);
  color: var(--text);
}

/* The open view is chosen: an ivory label. */
.cat[aria-current="page"] {
  background: var(--label);
  color: var(--ink);
  font-weight: 600;
}

.count {
  margin-left: auto;
  color: inherit;
  font-size: var(--text-xs);
  opacity: 0.7;
}

.cat-icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 24px;
  height: 24px;
}

.cat-icon img {
  max-width: 24px;
  max-height: 24px;
  object-fit: contain;
}

.detail {
  padding-bottom: var(--s3);
}

.facts {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s3) var(--s6);
  align-items: center;
  margin: 0 0 var(--s4);
}

.facts dt {
  color: var(--text-3);
  font-size: var(--text-xs);
  font-weight: 600;
}

.facts dd {
  margin: 0;
  font-size: var(--text-lg);
}

.facts dd.big {
  font-family: var(--font-display);
  font-size: var(--text-xl);
  font-weight: 600;
}

.detail-icon {
  object-fit: contain;
}

.star-on :deep(path),
.star-on path {
  fill: currentColor;
}

.chart-head {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s2) var(--s4);
  align-items: center;
  margin-bottom: var(--s2);
}

.range-stats {
  margin: 0;
  color: var(--text-2);
  font-size: var(--text-sm);
}

.range-stats strong {
  color: var(--text);
}

.credits {
  margin-top: var(--s4);
  color: var(--text-3);
  font-size: var(--text-sm);
}

.credits p {
  margin: 0 0 var(--s2);
}

.checks summary {
  cursor: pointer;
  color: var(--text-2);
}

.check {
  margin-top: var(--s2);
}

.check ul {
  margin: 0;
  padding-left: var(--s4);
}

.check code {
  font-family: var(--font-mono);
  font-size: var(--text-xs);
  overflow-wrap: anywhere;
}
</style>
