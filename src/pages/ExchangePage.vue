<script setup lang="ts">
// The Currency Exchange route check (roadmap part 4b): trade straight, or through a third
// currency? Rates come from GGG's last finished hour of the exchange; the player can type
// the ratio the game shows right now for any step. It never places orders.
import { computed, onMounted, reactive, ref, watch } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { formatAge, formatNumber, shortCurrency } from "../economy/format.ts";
import {
  againstHour,
  compare,
  legKey,
  rateTable,
  readRatio,
  routes,
  DEPTH,
  type Leg,
  type Route,
  type Typed,
} from "../economy/routes.ts";
import type { Coin, Fetched, Pairs } from "../economy/types.ts";
import Group from "../ui/Group.vue";
import Icon from "../ui/Icon.vue";
import Notice from "../ui/Notice.vue";
import PageHeader from "../ui/PageHeader.vue";
import Select from "../ui/Select.vue";

/** How many routes through a third currency to show. */
const SHOWN = 5;

const data = ref<Pairs | null>(null);
const fetchedAt = ref(0);
const note = ref<string | null>(null);
const error = ref<string | null>(null);
const loading = ref(false);
const icons = ref<Record<string, string>>({});
const now = ref(Date.now() / 1000);

const from = ref("");
const to = ref("");
const amountText = ref("1");
/** What the player typed in each ratio box, by leg. */
const typedText = reactive<Record<string, string>>({});

const coins = computed(() => data.value?.coins ?? []);
const byId = computed(() => new Map(coins.value.map((coin) => [coin.id, coin])));
const table = computed(() => rateTable(data.value?.pairs ?? []));
const amount = computed(() => readRatio(amountText.value) ?? 0);
const typed = computed<Typed>(() =>
  Object.fromEntries(Object.entries(typedText).map(([key, text]) => [key, readRatio(text)])),
);
const anyTyped = computed(() => Object.values(typed.value).some((value) => value !== undefined));

const found = computed(() =>
  routes(table.value, coins.value.map((coin) => coin.id), from.value, to.value, amount.value, typed.value),
);
const shown = computed(() => found.value.via.slice(0, SHOWN));
const verdict = computed(() => compare(found.value.direct, found.value.via[0] ?? null));

function name(id: string): string {
  return byId.value.get(id)?.name ?? id;
}
function unit(id: string): string {
  return shortCurrency(name(id));
}
function icon(id: string): string | undefined {
  const url = byId.value.get(id)?.icon;
  return url ? icons.value[url] || undefined : undefined;
}
function routeName(route: Route): string {
  return route.via ? `Through ${name(route.via)}` : "Direct";
}
function amountOf(value: number, id: string): string {
  return `${formatNumber(value)} ${unit(id)}`;
}
function range(route: Route): string | null {
  if (route.low === route.high) return null;
  return `${formatNumber(route.low)} to ${formatNumber(route.high)}`;
}
function vsHour(leg: Leg): string | null {
  const percent = againstHour(leg);
  if (percent === null) return null;
  if (Math.abs(percent) < 0.5) return "same as the last hour";
  return `${formatNumber(Math.abs(percent))}% ${percent > 0 ? "better" : "worse"} than the last hour`;
}
function clearTyped() {
  for (const key of Object.keys(typedText)) delete typedText[key];
}
function swap() {
  [from.value, to.value] = [to.value, from.value];
}

const verdictText = computed(() => {
  const v = verdict.value;
  if (!v) return null;
  const wanted = to.value;
  if (!v.loser) {
    return v.winner.via
      ? `No direct trade to compare with. ${routeName(v.winner)} gives about ${amountOf(v.winner.result, wanted)}.`
      : `Direct gives about ${amountOf(v.winner.result, wanted)}. No route through a third currency to compare with.`;
  }
  const head = v.winner.via ? `Trade through ${name(v.winner.via)}` : "Trade directly";
  const percent = v.percent < 10 ? v.percent.toFixed(1) : formatNumber(v.percent);
  return `${head}: +${amountOf(v.gain, wanted)} (${percent}%).`;
});

async function load() {
  loading.value = true;
  error.value = null;
  try {
    const got = await invoke<Fetched<Pairs>>("economy_pairs");
    data.value = got.data;
    fetchedAt.value = got.fetchedAt;
    note.value = got.note;
    now.value = Date.now() / 1000;
    const ids = got.data.coins.map((coin) => coin.id);
    const named = (wanted: string) => got.data.coins.find((coin) => coin.name === wanted)?.id;
    if (!ids.includes(from.value)) from.value = named("Divine Orb") ?? ids[0] ?? "";
    if (!ids.includes(to.value)) to.value = named("Exalted Orb") ?? ids.find((id) => id !== from.value) ?? "";
    const urls = got.data.coins.map((coin) => coin.icon).filter((url): url is string => !!url);
    for (let i = 0; i < urls.length; i += 20) {
      const batch = urls.slice(i, i + 20);
      const pictures = await invoke<Record<string, string>>("economy_icons", { urls: batch });
      icons.value = { ...icons.value, ...pictures };
    }
  } catch (reason) {
    if (!data.value) error.value = String(reason);
  } finally {
    loading.value = false;
  }
}

// Typed ratios belong to the pair the player was looking at.
watch([from, to], clearTyped);
onMounted(() => void load());
</script>

<template>
  <PageHeader title="Exchange routes">
    Trade one currency straight for another, or go through a third one? Rates are GGG's currency
    exchange for the last finished hour. Type the ratio the game shows you right now to check it.
    OpenExile never places orders.
  </PageHeader>

  <div class="notices">
    <Notice v-if="error" tone="error">
      {{ error }}
      <button type="button" class="inline-link" :disabled="loading" @click="load">Try again</button>
    </Notice>
    <Notice v-if="note" tone="warn">{{ note }}</Notice>
  </div>

  <p v-if="loading && !data" class="muted">Loading the last hour of the currency exchange…</p>

  <template v-if="data">
    <Group id="exchange-ask">
      <div class="ask">
        <label class="field">
          <span>I have</span>
          <input v-model="amountText" class="input amount" inputmode="decimal" aria-label="Amount you have" />
        </label>
        <label class="field">
          <span class="visually-hidden">Currency you have</span>
          <Select :value="from" aria-label="Currency you have" @change="from = ($event.target as HTMLSelectElement).value">
            <option v-for="coin in coins" :key="coin.id" :value="coin.id">{{ coin.name }}</option>
          </Select>
        </label>
        <button type="button" class="btn btn-icon" aria-label="Swap the two currencies" title="Swap" @click="swap">
          <Icon name="up" class="turn" />
        </button>
        <label class="field">
          <span>I want</span>
          <Select :value="to" aria-label="Currency you want" @change="to = ($event.target as HTMLSelectElement).value">
            <option v-for="coin in coins" :key="coin.id" :value="coin.id">{{ coin.name }}</option>
          </Select>
        </label>
      </div>
    </Group>

    <p v-if="from === to" class="muted">Pick two different currencies.</p>
    <p v-else-if="!amount" class="muted">Type how much you have.</p>

    <template v-else>
      <div v-if="verdict" class="verdict" :class="{ unsure: !verdict.clear }" role="status">
        <p class="verdict-main">{{ verdictText }}</p>
        <p v-if="verdict.loser" class="verdict-sub">
          {{ routeName(verdict.winner) }} gives about {{ amountOf(verdict.winner.result, to) }},
          {{ routeName(verdict.loser).toLowerCase() }} about {{ amountOf(verdict.loser.result, to) }}.
        </p>
        <p v-if="!verdict.clear" class="verdict-sub warn">
          Close call: the last hour's trades overlap, so the edge may be gone. Check the ratios in
          the game and type them below.
        </p>
      </div>
      <p v-else class="muted">
        No trades between these two in the last hour, straight or through one other currency.
      </p>

      <Group v-for="route in [found.direct, ...shown].filter((r): r is Route => !!r)" :key="route.via ?? 'direct'">
        <div class="route" :class="{ best: verdict?.winner === route }">
          <div class="route-head">
            <h2>{{ routeName(route) }}</h2>
            <span v-if="verdict?.winner === route && verdict.loser" class="badge">Best</span>
            <span class="result">
              <img v-if="icon(to)" :src="icon(to)" alt="" width="22" height="22" />
              {{ amountOf(route.result, to) }}
            </span>
          </div>
          <p v-if="range(route)" class="faint small">Last hour's trades: {{ range(route) }} {{ unit(to) }}</p>
          <ol class="legs">
            <li v-for="leg in route.legs" :key="legKey(leg.give, leg.get)" class="leg">
              <span class="leg-pair">
                1
                <img v-if="icon(leg.give)" :src="icon(leg.give)" alt="" width="20" height="20" />
                {{ unit(leg.give) }} =
              </span>
              <input
                v-model="typedText[legKey(leg.give, leg.get)]"
                class="input ratio"
                inputmode="decimal"
                :placeholder="leg.hourRate ? formatNumber(leg.hourRate) : 'type'"
                :aria-label="`${name(leg.get)} for one ${name(leg.give)}, as the game shows it`"
              />
              <span class="leg-pair">
                <img v-if="icon(leg.get)" :src="icon(leg.get)" alt="" width="20" height="20" />
                {{ unit(leg.get) }}
              </span>
              <span class="faint small">
                <template v-if="vsHour(leg)">{{ vsHour(leg) }}</template>
                <template v-else-if="leg.typed">you typed it</template>
                <template v-else>{{ formatNumber(leg.volume) }} {{ unit(leg.give) }} traded last hour</template>
              </span>
            </li>
          </ol>
        </div>
      </Group>

      <p v-if="found.directThin" class="muted">
        The direct pair traded less than {{ DEPTH }} times your amount last hour, so it is left out.
      </p>
      <p v-if="found.hidden" class="muted">
        {{ found.hidden }} {{ found.hidden === 1 ? "route is" : "routes are" }} left out: a step traded less
        than {{ DEPTH }} times your amount last hour and may not fill.
      </p>
      <p v-if="anyTyped">
        <button type="button" class="btn btn-sm" @click="clearTyped">Use last hour's ratios again</button>
      </p>
    </template>

    <Group title="Good to know" id="exchange-limits">
      <ul class="limits">
        <li>The rates are the average of the last finished hour, not the live order book.</li>
        <li>Each extra step is one more order: more gold fees and more waiting for it to fill.</li>
        <li>
          Type a ratio as one number (25 means 25 for one) or the way the game shows it (1:25). An
          empty box uses the last hour.
        </li>
      </ul>
    </Group>

    <p class="faint small credit">
      Trades: Path of Exile Currency Exchange, hour starting {{ new Date(data.hour * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) }},
      loaded {{ formatAge(Math.max(0, now - fetchedAt)) }}. Names and pictures: poe2scout.
    </p>
  </template>
</template>

<style scoped>
.notices:empty {
  display: none;
}
.notices {
  display: grid;
  gap: var(--s2);
  margin-bottom: var(--s4);
}
.ask {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: var(--s3);
  padding: var(--s3) var(--s4);
}
.field {
  display: grid;
  gap: var(--s1);
  font-size: var(--text-sm);
  color: var(--text-2);
}
.amount {
  width: 6em;
}
.turn {
  transform: rotate(90deg);
}
.verdict {
  margin: var(--s4) 0;
  padding: var(--s3) var(--s4);
  border-radius: var(--radius);
  background: var(--label);
  color: var(--ink);
  border: 1px solid var(--label-edge);
}
.verdict-main {
  margin: 0;
  font-family: var(--font-display);
  font-size: var(--text-lg);
  font-weight: 600;
}
.verdict-sub {
  margin: var(--s1) 0 0;
  font-size: var(--text-sm);
  color: var(--ink-2);
}
.verdict.unsure {
  background: var(--warn-fill);
  color: var(--text);
  border-color: var(--warn);
}
.verdict.unsure .verdict-sub {
  color: var(--text-2);
}
.verdict-sub.warn {
  color: var(--warn);
}
.route {
  padding: var(--s3) var(--s4);
}
.route-head {
  display: flex;
  align-items: center;
  gap: var(--s2);
}
.route-head h2 {
  margin: 0;
  font-size: var(--text-lg);
}
.badge {
  padding: 0 var(--s2);
  border-radius: var(--radius-sm);
  background: var(--label);
  color: var(--ink);
  font-size: var(--text-xs);
  font-weight: 600;
}
.result {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: var(--s1);
  font-size: var(--text-lg);
  font-variant-numeric: tabular-nums;
}
.route.best .result {
  font-weight: 700;
}
.legs {
  list-style: none;
  margin: var(--s2) 0 0;
  padding: 0;
  display: grid;
  grid-template-columns: max-content 7em max-content 1fr;
  align-items: center;
  gap: var(--s2) var(--s2);
}
.leg {
  display: contents;
}
.leg-pair {
  display: inline-flex;
  align-items: center;
  gap: var(--s1);
}
@media (max-width: 600px) {
  .legs {
    grid-template-columns: max-content 6em 1fr;
  }
  .legs .small {
    grid-column: 1 / -1;
    margin-top: calc(-1 * var(--s1));
  }
}
.ratio {
  width: 100%;
}
.small {
  font-size: var(--text-xs);
}
.limits {
  margin: 0;
  padding: var(--s3) var(--s4) var(--s3) var(--s6);
  color: var(--text-2);
  font-size: var(--text-sm);
}
.credit {
  margin-top: var(--s4);
}
</style>
