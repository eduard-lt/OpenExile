<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import Icon from "./ui/Icon.vue";
import ItemCard from "./ui/ItemCard.vue";
import Keys from "./ui/Keys.vue";
import OverlayPanel from "./ui/OverlayPanel.vue";
import PriceList from "./PriceList.vue";
import RewardList from "./RewardList.vue";
import RitualList from "./RitualList.vue";
import TradeHelpCard from "./TradeHelpCard.vue";
import type { PriceCheck } from "./price-check.ts";
import type { RewardPrices } from "./rewards.ts";
import type { FavourScan } from "./ritual.ts";
import type { TradeHelp } from "./trade-helper.ts";
import { keyHelp, reportTone } from "./ui/report-tone.ts";

// The status panel in the game's top-left corner: what the last key press did, and the
// item it copied. Click-through: it never takes clicks or the focus.

// Mirrors `Report` in src-tauri/src/overlay.rs.
interface Report {
  keys: string;
  message: string;
  item: string | null;
  prices: PriceCheck | null;
  helper: TradeHelp | null;
  rewards: RewardPrices | null;
  favours: FavourScan | null;
}

const report = ref<Report>({ keys: "", message: "Starting...", item: null, prices: null, helper: null, rewards: null, favours: null });
const tone = computed(() => reportTone(report.value.message));
const keys = computed(() => keyHelp(report.value.keys));
const icons = { ok: "check", warn: "warn", error: "warn", info: "info" } as const;

onMounted(async () => {
  await listen<Report>("overlay://report", (event) => {
    report.value = event.payload;
  });
  report.value = await invoke<Report>("current_report");
});
</script>

<template>
  <OverlayPanel size-command="panel_size" :width="440">
    <template #head>
      <span class="mark" aria-hidden="true"></span>
      <span class="brand">OpenExile</span>
    </template>

    <p class="message" :class="tone" role="status">
      <span class="icon-wrap"><Icon :name="icons[tone]" /></span>
      <span>{{ report.message }}</span>
    </p>
    <ItemCard v-if="report.item" :text="report.item" :compact="!!report.prices" class="item" />
    <PriceList v-if="report.prices" :check="report.prices" class="prices" />
    <TradeHelpCard v-if="report.helper" :helper="report.helper" class="prices" />
    <RewardList v-if="report.rewards" :prices="report.rewards" class="prices" />
    <RitualList v-if="report.favours" :scan="report.favours" class="prices" />

    <template v-if="keys.length" #foot>
      <ul class="keys">
        <li v-for="key in keys" :key="key.keys">
          <span class="combo"><Keys :keys="key.keys" size="sm" /></span>
          <span class="does">{{ key.does }}</span>
        </li>
      </ul>
    </template>
  </OverlayPanel>
</template>

<style scoped>
.mark {
  position: relative;
  width: 10px;
  height: 13px;
  border-radius: 2px 2px 4px 4px;
  background: var(--label);
}

.mark::after {
  content: "";
  position: absolute;
  top: 2px;
  left: 3.5px;
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: var(--wood-0);
}

.brand {
  color: var(--text-3);
  font-size: var(--text-xs);
  font-weight: 600;
}

.message {
  display: flex;
  gap: var(--s2);
  align-items: flex-start;
  margin: 0;
  font-weight: 600;
  line-height: 1.4;
}

.icon-wrap {
  display: grid;
  flex: none;
  place-items: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--wood-3);
  color: var(--text-2);
}

.ok .icon-wrap {
  background: var(--ok-fill);
  color: var(--ok);
}

.warn {
  color: var(--warn);
}

.warn .icon-wrap {
  background: var(--warn-fill);
  color: var(--warn);
}

.error {
  color: var(--avoid);
}

.error .icon-wrap {
  background: var(--avoid-fill);
  color: var(--avoid);
}

.item,
.prices {
  margin-top: var(--s3);
}

/* One key per line: the keys in a column of their own, what they do beside them. */
.keys {
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: var(--s1) var(--s3);
  align-items: center;
  margin: 0;
  padding: 0;
  list-style: none;
}

.keys li {
  display: contents;
}

.combo {
  display: inline-flex;
  justify-content: flex-end;
}

.does {
  color: var(--text-2);
  white-space: nowrap;
}
</style>
