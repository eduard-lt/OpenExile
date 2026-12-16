<script setup lang="ts">
// My listings (roadmap Part 4c): what the player has for sale, found on the trade site by
// account name, with today's price and a flag when an item looks listed too cheap or too
// high. Everything is sent on a click only (docs/RULES.md): Refresh is one search and one
// fetch, "Show 10 more" one fetch, "Check price" one price check (a search and a fetch).
import { computed, ref } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { priceText, type Rates } from "../list-at.ts";
import {
  checkedFlag,
  itemName,
  marketFlag,
  tally,
  type Checked as Compared,
  type Flag,
  type Listed,
  type Mine,
} from "../my-listings.ts";
import { formatAmount, formatListed, type Checked } from "../price-check.ts";
import type { Settings } from "../settings.ts";
import { inUnit, price as marketPrice } from "../trade-helper.ts";
import Group from "../ui/Group.vue";
import Icon from "../ui/Icon.vue";
import Notice from "../ui/Notice.vue";
import PageHeader from "../ui/PageHeader.vue";

const props = defineProps<{ settings: Settings }>();
const emit = defineEmits<{ save: [trade: Settings["trade"]] }>();

const accountText = ref(props.settings.trade.account);
const listed = ref<Listed | null>(null);
const items = ref<Mine[]>([]);
const more = ref<string[]>([]);
const rates = ref<Rates | null>(null);
const loading = ref(false);
const error = ref<string | null>(null);
const icons = ref<Record<string, string>>({});

/** Price checks of single items, by listing id. */
const checks = ref<Record<string, { busy: boolean; message?: string; result?: Compared }>>({});

const account = computed(() => listed.value?.account ?? props.settings.trade.account);

function saveAccount() {
  const typed = accountText.value.trim();
  if (typed !== props.settings.trade.account) emit("save", { ...props.settings.trade, account: typed });
}

async function loadIcons(list: Mine[]) {
  const urls = [...new Set(list.map((mine) => mine.item.icon).filter((url): url is string => !!url))].filter(
    (url) => !(url in icons.value),
  );
  for (let i = 0; i < urls.length; i += 20) {
    try {
      const got = await invoke<Record<string, string>>("economy_icons", { urls: urls.slice(i, i + 20) });
      icons.value = { ...icons.value, ...got };
    } catch {
      return; // Pictures are a nicety; the list works without them.
    }
  }
}

async function refresh() {
  saveAccount();
  loading.value = true;
  error.value = null;
  try {
    const got = await invoke<Listed>("my_listings_load");
    listed.value = got;
    items.value = got.items;
    more.value = got.more;
    rates.value = got.rates;
    checks.value = {};
    void loadIcons(got.items);
  } catch (reason) {
    error.value = String(reason);
  } finally {
    loading.value = false;
  }
}

async function showMore() {
  if (!listed.value || !more.value.length) return;
  loading.value = true;
  error.value = null;
  const next = more.value.slice(0, 10);
  try {
    const got = await invoke<{ items: Mine[]; rates: Rates | null }>("my_listings_more", {
      searchId: listed.value.searchId,
      ids: next,
    });
    items.value = [...items.value, ...got.items];
    more.value = more.value.slice(next.length);
    rates.value = got.rates ?? rates.value;
    void loadIcons(got.items);
  } catch (reason) {
    error.value = String(reason);
  } finally {
    loading.value = false;
  }
}

async function check(mine: Mine) {
  if (!mine.search) return;
  const id = mine.item.id;
  checks.value = { ...checks.value, [id]: { busy: true } };
  try {
    const got = await invoke<Checked>("price_check_search", { search: mine.search });
    checks.value = {
      ...checks.value,
      [id]: {
        busy: false,
        message: got.prices ? undefined : got.message,
        result: got.prices ? checkedFlag(mine.item, got.prices, account.value, rates.value) : undefined,
      },
    };
  } catch (reason) {
    checks.value = { ...checks.value, [id]: { busy: false, message: String(reason) } };
  }
}

function openSite() {
  if (listed.value) void invoke("my_listings_open", { searchId: listed.value.searchId }).catch((r) => (error.value = String(r)));
}

/** Uniques, currency and gems have a market price; other items need a price check. */
function flagOf(mine: Mine): Flag | null {
  return marketFlag(mine) ?? checks.value[mine.item.id]?.result?.flag ?? null;
}
const counts = computed(() => tally(items.value.map(flagOf)));

function asking(mine: Mine): string {
  const { amount, currency } = mine.item;
  if (amount === null || !currency) return "no price";
  return formatAmount({ amount, currency });
}

function today(mine: Mine): string {
  const help = mine.market;
  if (help?.market) {
    const count = mine.item.stack && mine.item.stack > 1 ? ` each` : "";
    // A Divine Orb is shown in the base currency, not as "1 div".
    const shown = help.item === "Divine Orb" ? inUnit(help.market, help.unit) : marketPrice(help.market, help);
    return `${shown}${count}`;
  }
  const found = checks.value[mine.item.id]?.result?.listAt;
  return found ? `List at ${priceText(found.list)}` : "";
}

function canCheck(mine: Mine): boolean {
  return !!mine.search && !mine.market?.market && props.settings.trade.useApi;
}

function rarityClass(mine: Mine): string {
  return `rarity-${mine.item.rarity.toLowerCase().replace(/\s+/g, "-")}`;
}
</script>

<template>
  <PageHeader title="My listings">
    What you have for sale on the trade site, with today's price next to each item. Nothing is sent
    until you click, and OpenExile never changes a price in the game.
  </PageHeader>

  <Group id="listings-account">
    <form class="ask" @submit.prevent="refresh">
      <label class="field">
        <span>Account name</span>
        <input
          v-model="accountText"
          class="input account"
          placeholder="Name#1234"
          autocomplete="off"
          spellcheck="false"
          @change="saveAccount"
        />
      </label>
      <button type="submit" class="btn btn-primary" :disabled="loading || !accountText.trim()">
        {{ loading ? "Loading…" : listed ? "Refresh" : "Load my listings" }}
      </button>
      <button v-if="listed" type="button" class="btn" @click="openSite">
        <Icon name="external" /> Open on trade site
      </button>
    </form>
    <p class="faint small hint">
      As the trade site shows it, with the number after #. Only items in a merchant tab or a public
      stash tab are found.
    </p>
  </Group>

  <div class="notices">
    <Notice v-if="error" tone="error">{{ error }}</Notice>
    <Notice v-if="!settings.trade.useApi" tone="warn">
      Asking the trade site is turned off on the Price check page, so this page cannot load.
    </Notice>
  </div>

  <template v-if="listed">
    <p class="summary" role="status">
      <template v-if="!listed.total">Nothing listed by {{ listed.account }} in {{ listed.league }}.</template>
      <template v-else>
        {{ listed.total }} listed in {{ listed.league }}, showing {{ items.length }}.
        <span v-if="counts.under" class="tone-under">{{ counts.under }} too cheap</span>
        <span v-if="counts.over" class="tone-over">{{ counts.over }} too high</span>
        <span v-if="counts.fair" class="tone-fair">{{ counts.fair }} about right</span>
        <span v-if="counts.unknown" class="faint">{{ counts.unknown }} not checked</span>
      </template>
    </p>

    <Group v-if="items.length" id="listings-items">
      <ul class="items">
        <li v-for="mine in items" :key="mine.item.id" class="item" :class="flagOf(mine) ? `flag-${flagOf(mine)!.tone}` : ''">
          <img v-if="mine.item.icon && icons[mine.item.icon]" :src="icons[mine.item.icon]" alt="" class="pic" />
          <span v-else class="pic" aria-hidden="true" />
          <div class="what">
            <span class="name" :class="rarityClass(mine)">{{ itemName(mine.item) }}</span>
            <span class="faint small">
              {{ mine.item.rarity }}<template v-if="mine.item.itemLevel"> · ilvl {{ mine.item.itemLevel }}</template
              ><template v-if="mine.item.corrupted"> · corrupted</template
              ><template v-if="formatListed(mine.item.listed)"> · listed {{ formatListed(mine.item.listed) }} ago</template>
            </span>
          </div>
          <div class="prices">
            <span class="asking">{{ asking(mine) }}</span>
            <span v-if="today(mine)" class="today">today {{ today(mine) }}</span>
          </div>
          <div class="verdict">
            <span v-if="flagOf(mine)" class="flag" :class="`tone-${flagOf(mine)!.tone}`">{{ flagOf(mine)!.text }}</span>
            <span v-else-if="checks[mine.item.id]?.message" class="faint small">{{ checks[mine.item.id]!.message }}</span>
            <span v-else-if="mine.unreadable" class="faint small">No price check: {{ mine.unreadable }}</span>
            <span v-else-if="!mine.market?.market && !canCheck(mine)" class="faint small">No market price.</span>
            <span
              v-for="note in checks[mine.item.id]?.result?.listAt?.notes ?? []"
              :key="note"
              class="faint small"
            >{{ note }}</span>
            <button
              v-if="canCheck(mine)"
              type="button"
              class="btn btn-sm"
              :disabled="checks[mine.item.id]?.busy"
              @click="check(mine)"
            >
              {{ checks[mine.item.id]?.busy ? "Checking…" : checks[mine.item.id] ? "Check again" : "Check price" }}
            </button>
          </div>
        </li>
      </ul>
    </Group>

    <p v-if="more.length" class="more">
      <button type="button" class="btn" :disabled="loading" @click="showMore">
        Show {{ Math.min(10, more.length) }} more
      </button>
    </p>
    <p v-if="listed.total > items.length + more.length" class="faint small">
      The trade site returns the 100 most expensive items of one search.
    </p>
  </template>

  <Group title="Good to know" id="listings-limits">
    <ul class="limits">
      <li>
        Uniques, currency and gems are compared with poe2scout's market price. For rares and other
        gear, click Check price: that is one price check, like the price check key, and your own
        listings are left out of it.
      </li>
      <li>
        "Too cheap" and "too high" mean more than 10% away from today's price. Items in a merchant
        tab cannot be repriced for a while after listing, so check before you list.
      </li>
      <li>The trade site shows up to 10 items per request, so long lists load 10 at a time.</li>
    </ul>
  </Group>
</template>

<style scoped>
.notices:empty {
  display: none;
}
.notices {
  display: grid;
  gap: var(--s2);
  margin: var(--s4) 0;
}
.ask {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: var(--s3);
  padding: var(--s3) var(--s4) 0;
}
.field {
  display: grid;
  gap: var(--s1);
  font-size: var(--text-sm);
  color: var(--text-2);
}
.account {
  width: 16em;
}
.hint {
  margin: var(--s2) var(--s4) var(--s3);
}
.summary {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s1) var(--s3);
  margin: var(--s4) 0 var(--s3);
}
.items {
  list-style: none;
  margin: 0;
  padding: 0;
}
.item {
  display: grid;
  grid-template-columns: 40px minmax(0, 1.4fr) minmax(0, 0.8fr) minmax(0, 1.2fr);
  gap: var(--s3);
  align-items: center;
  padding: var(--s2) var(--s4);
  border-left: 3px solid transparent;
}
.item + .item {
  border-top: 1px solid var(--grain);
}
.item.flag-under {
  border-left-color: var(--avoid);
}
.item.flag-over {
  border-left-color: var(--warn);
}
.pic {
  width: 40px;
  height: 40px;
  object-fit: contain;
}
.what,
.prices,
.verdict {
  display: grid;
  gap: 2px;
  min-width: 0;
}
.verdict {
  justify-items: start;
}
.name {
  font-weight: 600;
  overflow-wrap: anywhere;
}
.rarity-normal {
  color: var(--rarity-normal);
}
.rarity-magic {
  color: var(--rarity-magic);
}
.rarity-rare {
  color: var(--rarity-rare);
}
.rarity-unique {
  color: var(--rarity-unique);
}
.rarity-gem {
  color: var(--rarity-gem);
}
.rarity-currency {
  color: var(--rarity-currency);
}
.asking {
  font-size: var(--text-lg);
  font-variant-numeric: tabular-nums;
}
.today {
  color: var(--text-2);
  font-size: var(--text-sm);
}
.flag {
  font-size: var(--text-sm);
  font-weight: 600;
}
.tone-under {
  color: var(--avoid);
}
.tone-over {
  color: var(--warn);
}
.tone-fair {
  color: var(--text-2);
}
.small {
  font-size: var(--text-xs);
}
.more {
  margin: var(--s3) 0;
}
.limits {
  margin: 0;
  padding: var(--s3) var(--s4) var(--s3) var(--s6);
  color: var(--text-2);
  font-size: var(--text-sm);
}
#listings-limits {
  margin-top: var(--s5);
}
@media (max-width: 640px) {
  .item {
    grid-template-columns: 40px minmax(0, 1fr);
  }
  .prices,
  .verdict {
    grid-column: 2;
  }
}
</style>
