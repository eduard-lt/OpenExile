<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { invoke } from "@tauri-apps/api/core";
import PriceChart from "../economy/PriceChart.vue";
import Sparkline from "../economy/Sparkline.vue";
import {
  arrange,
  direction,
  formatAge,
  formatChange,
  formatNumber,
  formatPrice,
  priceParts,
  shortCurrency,
  type SortKey,
} from "../economy/format.ts";
import type { Category, Exchange, Fetched, Item, League, Point, SourceCheck, Traded } from "../economy/types.ts";
import EmptyState from "../ui/EmptyState.vue";
import FilterField from "../ui/FilterField.vue";
import Group from "../ui/Group.vue";
import Icon from "../ui/Icon.vue";
import Notice from "../ui/Notice.vue";
import PageHeader from "../ui/PageHeader.vue";
import Select from "../ui/Select.vue";

// Prices for the current league. Nothing is asked until this page opens; the Rust side
// keeps answers on disk (lists 15 minutes, history an hour) and caps requests.

const league = ref<League>();
const categories = ref<Category[]>([]);
const chosen = ref("currency:currency");
const items = ref<Item[]>([]);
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

const checks = ref<SourceCheck[]>([]);
/** Picture address → data URL, filled in after the list shows. */
const icons = ref<Record<string, string>>({});
let iconRun = 0;

async function loadIcons(urls: (string | null)[], replaces = true) {
  // A new list stops the pictures of the one before; the page's own pictures never stop.
  const run = replaces ? ++iconRun : iconRun;
  const wanted = [...new Set(urls.filter((url): url is string => !!url))];
  let missing = wanted.filter((url) => !(url in icons.value));
  // A few at a time, so the first rows fill in quickly; never asks twice for one picture.
  while (missing.length && run === iconRun) {
    const batch = missing.slice(0, 20);
    missing = missing.slice(20);
    try {
      const found = await invoke<Record<string, string>>("economy_icons", { urls: batch });
      icons.value = { ...icons.value, ...Object.fromEntries(batch.map((url) => [url, found[url] ?? ""])) };
    } catch {
      return;
    }
  }
}
const now = ref(Date.now() / 1000);

const kind = computed(() => chosen.value.split(":")[0] as Category["kind"]);
const category = computed(() => chosen.value.split(":").slice(1).join(":"));
const currencyGroups = computed(() => categories.value.filter((c) => c.kind === "currency"));
const uniqueGroups = computed(() => categories.value.filter((c) => c.kind === "unique"));
const shownItems = computed(() => arrange(items.value, query.value, sort.value));
const unit = computed(() => shortCurrency(league.value?.base ?? "Exalted Orb"));

const traded = computed(() => {
  const map = new Map<string, Traded>();
  for (const entry of exchange.value?.traded ?? []) map.set(entry.baseId, entry);
  return map;
});

function tradedFor(item: Item): Traded | undefined {
  return item.baseId ? traded.value.get(item.baseId) : undefined;
}

const fallbackLeague = { base: "Exalted Orb", divine: null };

function price(value: number | null) {
  return formatPrice(value, league.value ?? fallbackLeague);
}

function note<T>(fetched: Fetched<T>): T {
  if (fetched.note && !notes.value.includes(fetched.note)) notes.value.push(fetched.note);
  return fetched.data;
}

async function loadList() {
  loading.value = true;
  error.value = "";
  notes.value = [];
  selected.value = null;
  try {
    if (!league.value) league.value = note(await invoke<Fetched<League>>("economy_league"));
    if (!categories.value.length) {
      categories.value = note(await invoke<Fetched<Category[]>>("economy_categories"));
      const pictures = [league.value?.baseIcon, league.value?.divineIcon, ...categories.value.map((c) => c.icon)];
      void loadIcons(pictures.filter((url): url is string => !!url), false);
    }
    const list = await invoke<Fetched<Item[]>>("economy_list", { kind: kind.value, category: category.value });
    items.value = note(list);
    fetchedAt.value = list.fetchedAt;
    void loadIcons(items.value.map((item) => item.icon));
    exchange.value = null;
    if (kind.value === "currency") {
      // The cross-check is optional: the page works without it.
      try {
        exchange.value = note(await invoke<Fetched<Exchange>>("economy_exchange"));
      } catch (reason) {
        notes.value.push(`No currency exchange check: ${String(reason)}`);
      }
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
  if (selected.value?.id === item.id) {
    selected.value = null;
    return;
  }
  selected.value = item;
  history.value = [];
  historyError.value = "";
  historyLoading.value = true;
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

function unitIcon(unit: "base" | "divine") {
  const url = unit === "divine" ? league.value?.divineIcon : league.value?.baseIcon;
  return url ? icons.value[url] : undefined;
}

function unitName(unit: "base" | "divine") {
  return unit === "divine" ? "div" : unit === "base" ? shortCurrency(league.value?.base ?? "Exalted Orb") : "";
}

function choose(category: Category) {
  chosen.value = `${category.kind}:${category.id}`;
}

watch(chosen, () => void loadList());
onMounted(() => void loadList());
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
      <button type="button" class="inline-link" :disabled="loading" @click="loadList">Try again</button>
    </Notice>
    <Notice v-for="text in notes" :key="text" tone="warn">{{ text }}</Notice>
  </div>

  <div class="economy-wrap">
  <div class="economy">
  <nav v-if="categories.length" class="categories" aria-label="Categories">
    <template v-for="group in [{ title: 'Currency', list: currencyGroups }, { title: 'Uniques', list: uniqueGroups }]" :key="group.title">
      <h2 v-if="group.list.length" class="cat-title">{{ group.title }}</h2>
      <ul v-if="group.list.length">
        <li v-for="c in group.list" :key="`${c.kind}:${c.id}`">
          <button
            type="button"
            class="cat"
            :aria-current="chosen === `${c.kind}:${c.id}` ? 'page' : undefined"
            @click="choose(c)"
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
    <label class="sr-only" for="economy-category">Category</label>
    <Select
      id="economy-category"
      :value="chosen"
      :disabled="loading && !categories.length"
      @change="chosen = ($event.target as HTMLSelectElement).value"
    >
      <option v-if="!categories.length" value="currency:currency">Currency</option>
      <optgroup v-if="currencyGroups.length" label="Currency">
        <option v-for="c in currencyGroups" :key="c.id" :value="`currency:${c.id}`">{{ c.label }}</option>
      </optgroup>
      <optgroup v-if="uniqueGroups.length" label="Uniques">
        <option v-for="c in uniqueGroups" :key="c.id" :value="`unique:${c.id}`">{{ c.label }}</option>
      </optgroup>
    </Select>
    </span>
    <FilterField v-model="query" label="Find by name" />
    <label class="sr-only" for="economy-sort">Sort by</label>
    <Select id="economy-sort" :value="sort" @change="sort = ($event.target as HTMLSelectElement).value as SortKey">
      <option value="price">Highest price</option>
      <option value="changeDay">Biggest rise, 24 h</option>
      <option value="changeWeek">Biggest rise, 7 days</option>
      <option value="name">Name</option>
    </Select>
  </div>

  <Group v-if="selected" id="economy-detail" :title="selected.name">

    <template #help>
      <template v-if="selected.base">{{ selected.base }} · </template>
      {{ kind === "currency" ? "Hourly prices for the last week." : "Prices every 6 hours." }}
    </template>
    <template #actions>
      <button type="button" class="btn btn-quiet" @click="selected = null">
        <Icon name="close" /> Close
      </button>
    </template>
    <div class="detail">
      <dl class="facts">
        <img
          v-if="selected.icon && icons[selected.icon]"
          class="detail-icon"
          :src="icons[selected.icon]"
          alt=""
          width="48"
          height="48"
        />
        <div>
          <dt>Price now</dt>
          <dd>
            {{ price(selected.price).main }}
            <span v-if="price(selected.price).sub" class="sub">{{ price(selected.price).sub }}</span>
          </dd>
        </div>
        <div>
          <dt>24 hours</dt>
          <dd>{{ formatChange(selected.changeDay) || "–" }}</dd>
        </div>
        <div>
          <dt>7 days</dt>
          <dd>{{ formatChange(selected.changeWeek) || "–" }}</dd>
        </div>
        <div v-if="selected.listed != null">
          <dt>Listed</dt>
          <dd>{{ formatNumber(selected.listed) }}</dd>
        </div>
        <div v-if="tradedFor(selected)">
          <dt>Currency exchange, last hour</dt>
          <dd>
            {{ formatNumber(tradedFor(selected)!.price) }} {{ unit }}
            <span class="sub">{{ formatNumber(tradedFor(selected)!.volume) }} traded</span>
          </dd>
        </div>
      </dl>
      <p v-if="historyLoading" class="muted" role="status">Loading the price history…</p>
      <Notice v-else-if="historyError" tone="error">{{ historyError }}</Notice>
      <PriceChart
        v-else
        :points="history"
        :unit="unit"
        :label="`Price of ${selected.name} over time, in ${league?.base ?? 'Exalted Orb'}`"
      />
    </div>
  </Group>

  <Group v-if="loading || items.length || !error" class="price-list">
    <p v-if="loading" class="muted status" role="status">Loading prices…</p>
    <EmptyState v-else-if="!items.length && !error" icon="chart" title="No prices in this category">
      poe2scout has no prices here yet. Try another category.
    </EmptyState>
    <EmptyState v-else-if="!shownItems.length && query" icon="search" title="Nothing matches">
      No item here has “{{ query }}” in its name.
    </EmptyState>
    <table v-else-if="shownItems.length" class="prices">
      <thead>
        <tr>
          <th scope="col">Item</th>
          <th scope="col" class="num">Price</th>
          <th scope="col" class="num listed">Listed</th>
          <th scope="col" class="num">24 h</th>
          <th scope="col" class="trend">Last 7 days</th>
          <th scope="col" class="num">7 days</th>
          <th v-if="exchange" scope="col" class="num cx">Exchange, last hour</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="item in shownItems" :key="item.id" :class="{ open: selected?.id === item.id }">
          <th scope="row">
            <button
              type="button"
              class="name"
              :class="kind"
              :aria-expanded="selected?.id === item.id"
              aria-controls="economy-detail"
              @click="open(item)"
            >
              <span class="icon-box" aria-hidden="true">
                <img v-if="item.icon && icons[item.icon]" :src="icons[item.icon]" alt="" width="32" height="32" />
              </span>
              <span class="label-text">
                {{ item.name }}
                <span v-if="item.base" class="base">{{ item.base }}</span>
              </span>
            </button>
          </th>
          <td class="num">
            <template v-if="priceParts(item.price, league ?? fallbackLeague)">
              <span class="amount">
                {{ priceParts(item.price, league ?? fallbackLeague)!.main.amount }}
                <img
                  v-if="unitIcon(priceParts(item.price, league ?? fallbackLeague)!.main.unit)"
                  class="unit"
                  :src="unitIcon(priceParts(item.price, league ?? fallbackLeague)!.main.unit)"
                  :alt="unitName(priceParts(item.price, league ?? fallbackLeague)!.main.unit)"
                  width="20"
                  height="20"
                />
                <template v-else>{{ unitName(priceParts(item.price, league ?? fallbackLeague)!.main.unit) }}</template>
              </span>
              <span v-if="price(item.price).sub" class="sub">{{ price(item.price).sub }}</span>
            </template>
            <span v-else class="sub">No price</span>
          </td>
          <td class="num listed">{{ item.listed != null ? formatNumber(item.listed) : "" }}</td>
          <td class="num change" :class="direction(item.changeDay)">{{ formatChange(item.changeDay) }}</td>
          <td class="trend"><Sparkline :values="item.trend" :tone="direction(item.changeWeek)" /></td>
          <td class="num change" :class="direction(item.changeWeek)">{{ formatChange(item.changeWeek) }}</td>
          <td v-if="exchange" class="num cx">
            <template v-if="tradedFor(item)">
              {{ formatNumber(tradedFor(item)!.price) }} {{ unit }}
              <span class="sub">{{ formatNumber(tradedFor(item)!.volume) }} traded</span>
            </template>
          </td>
        </tr>
      </tbody>
    </table>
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

.price-list {
  container-type: inline-size;
}

.price-list :deep(.body) {
  padding-top: var(--s2);
}

.prices {
  width: 100%;
  border-collapse: collapse;
}

.prices th,
.prices td {
  padding: var(--s2) var(--s2);
  border-top: 1px solid var(--grain);
  text-align: left;
  vertical-align: middle;
}

.prices thead th {
  border-top: 0;
  color: var(--text-3);
  font-size: var(--text-xs);
  font-weight: 600;
}

.prices th:first-child,
.prices td:first-child {
  padding-left: 0;
}

.prices .num {
  text-align: right;
  white-space: nowrap;
}

.prices tbody tr:hover,
.prices tbody tr.open {
  background: var(--wood-3);
}

.name {
  display: flex;
  gap: var(--s3);
  align-items: center;
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
}

.icon-box {
  display: grid;
  flex: none;
  place-items: center;
  width: 32px;
  height: 32px;
}

.icon-box img {
  max-width: 32px;
  max-height: 32px;
  object-fit: contain;
}

.detail-icon {
  object-fit: contain;
}

.name:hover .label-text {
  text-decoration: underline;
}

.name.currency {
  color: var(--rarity-currency);
}

.name.unique {
  color: var(--rarity-unique);
}

.base,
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

.amount {
  display: inline-flex;
  gap: var(--s1);
  align-items: center;
}

.unit {
  object-fit: contain;
}

.trend {
  width: 104px;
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

/* The open category is chosen: an ivory label. */
.cat[aria-current="page"] {
  background: var(--label);
  color: var(--ink);
  font-weight: 600;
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

@container (max-width: 620px) {
  .trend,
  .cx,
  .listed {
    display: none;
  }
}

@container (max-width: 440px) {
  .prices th:nth-child(6),
  .prices td:nth-child(6) {
    display: none;
  }
}

.detail {
  padding-bottom: var(--s3);
}

.facts {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s3) var(--s6);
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
