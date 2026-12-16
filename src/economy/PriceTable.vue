<script setup lang="ts">
import { computed } from "vue";
import Icon from "../ui/Icon.vue";
import Sparkline from "./Sparkline.vue";
import { direction, formatChange, formatNumber, formatPrice, priceParts, shortCurrency, starKey, type PriceUnit } from "./format.ts";
import type { Item, League, Traded } from "./types.ts";

// The price table of the Economy page: one row per item, a star to keep it on the
// overview, and the name opens the item's chart above the table.
const props = defineProps<{
  items: Item[];
  league: League | undefined;
  unit: PriceUnit;
  icons: Record<string, string>;
  /** Currency exchange trades by base item id; the column shows only when given. */
  traded: Map<string, Traded> | null;
  starred: Set<string>;
  kindOf: (item: Item) => "currency" | "unique";
  selectedId: number | null;
  /** The category's name under each item, for lists that mix categories. */
  categoryOf?: (item: Item) => string;
}>();
const emit = defineEmits<{ open: [item: Item]; star: [item: Item] }>();

const fallbackLeague = { base: "Exalted Orb", divine: null };
const base = computed(() => shortCurrency(props.league?.base ?? "Exalted Orb"));

function parts(item: Item) {
  return priceParts(item.price, props.league ?? fallbackLeague, props.unit);
}

function sub(item: Item) {
  return formatPrice(item.price, props.league ?? fallbackLeague, props.unit).sub;
}

function unitIcon(unit: "base" | "divine") {
  const url = unit === "divine" ? props.league?.divineIcon : props.league?.baseIcon;
  return url ? props.icons[url] : undefined;
}

function unitName(unit: "base" | "divine") {
  return unit === "divine" ? "div" : base.value;
}

function tradedFor(item: Item) {
  return item.baseId ? props.traded?.get(item.baseId) : undefined;
}

function isStarred(item: Item) {
  return props.starred.has(starKey({ kind: props.kindOf(item), category: item.category, id: item.id }));
}
</script>

<template>
  <table class="prices">
    <thead>
      <tr>
        <th scope="col" class="star-col"><span class="sr-only">Starred</span></th>
        <th scope="col">Item</th>
        <th scope="col" class="num">Price</th>
        <th scope="col" class="num listed">Listed</th>
        <th scope="col" class="num">24 h</th>
        <th scope="col" class="trend">Last 7 days</th>
        <th scope="col" class="num week">7 days</th>
        <th v-if="traded" scope="col" class="num cx">Exchange, last hour</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="item in items" :key="`${item.category}:${item.id}`" :class="{ open: selectedId === item.id }">
        <td class="star-col">
          <button
            type="button"
            class="star"
            :class="{ on: isStarred(item) }"
            :aria-pressed="isStarred(item)"
            :aria-label="isStarred(item) ? `Unstar ${item.name}` : `Star ${item.name}`"
            :title="isStarred(item) ? 'Starred: shown on the overview' : 'Star to keep it on the overview'"
            @click="emit('star', item)"
          >
            <Icon name="star" />
          </button>
        </td>
        <th scope="row">
          <button
            type="button"
            class="name"
            :class="kindOf(item)"
            :aria-expanded="selectedId === item.id"
            aria-controls="economy-detail"
            @click="emit('open', item)"
          >
            <span class="icon-box" aria-hidden="true">
              <img v-if="item.icon && icons[item.icon]" :src="icons[item.icon]" alt="" width="32" height="32" />
            </span>
            <span class="label-text">
              {{ item.name }}
              <span v-if="item.base || categoryOf" class="base">
                {{ [item.base, categoryOf?.(item)].filter(Boolean).join(" · ") }}
              </span>
            </span>
          </button>
        </th>
        <td class="num">
          <template v-if="parts(item)">
            <span class="amount">
              {{ parts(item)!.main.amount }}
              <img
                v-if="unitIcon(parts(item)!.main.unit)"
                class="unit"
                :src="unitIcon(parts(item)!.main.unit)"
                :alt="unitName(parts(item)!.main.unit)"
                width="20"
                height="20"
              />
              <template v-else>{{ unitName(parts(item)!.main.unit) }}</template>
            </span>
            <span v-if="sub(item)" class="sub">{{ sub(item) }}</span>
          </template>
          <span v-else class="sub">No price</span>
        </td>
        <td class="num listed">{{ item.listed != null ? formatNumber(item.listed) : "" }}</td>
        <td class="num change" :class="direction(item.changeDay)">{{ formatChange(item.changeDay) }}</td>
        <td class="trend"><Sparkline :values="item.trend" :tone="direction(item.changeWeek)" /></td>
        <td class="num change week" :class="direction(item.changeWeek)">{{ formatChange(item.changeWeek) }}</td>
        <td v-if="traded" class="num cx">
          <template v-if="tradedFor(item)">
            {{ formatNumber(tradedFor(item)!.price) }} {{ base }}
            <span class="sub">{{ formatNumber(tradedFor(item)!.volume) }} traded</span>
          </template>
        </td>
      </tr>
    </tbody>
  </table>
</template>

<style scoped>
.prices {
  width: 100%;
  border-collapse: collapse;
}

.prices th,
.prices td {
  padding: var(--s2);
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

.prices .num {
  text-align: right;
  white-space: nowrap;
}

.prices tbody tr:hover,
.prices tbody tr.open {
  background: var(--wood-3);
}

.star-col {
  width: 28px;
  padding-right: 0 !important;
  padding-left: 0 !important;
}

.star {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-sm);
  background: none;
  color: var(--text-3);
  cursor: pointer;
  opacity: 0.55;
}

tr:hover .star,
.star:focus-visible {
  opacity: 1;
}

.star:hover {
  color: var(--text);
}

/* A starred item is chosen: its star turns into ivory and stays visible. */
.star.on {
  color: var(--label);
  opacity: 1;
}

.star.on :deep(path) {
  fill: currentColor;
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

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

@container (max-width: 620px) {
  .trend,
  .cx,
  .listed {
    display: none;
  }
}

@container (max-width: 440px) {
  .week {
    display: none;
  }
}
</style>
