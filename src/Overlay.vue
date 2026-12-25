<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import AppMark from "./ui/AppMark.vue";
import Icon from "./ui/Icon.vue";
import ItemCard from "./ui/ItemCard.vue";
import ItemVerdict from "./ItemVerdict.vue";
import Keys from "./ui/Keys.vue";
import OverlayPanel from "./ui/OverlayPanel.vue";
import PriceList from "./PriceList.vue";
import RewardList from "./RewardList.vue";
import RitualList from "./RitualList.vue";
import TempleCard from "./TempleCard.vue";
import TradeHelpCard from "./TradeHelpCard.vue";
import type { PriceCheck } from "./price-check.ts";
import { checkItem } from "./regex/item-verdict.ts";
import type { Preset } from "./regex/presets.ts";
import type { RewardPrices } from "./rewards.ts";
import type { FavourScan } from "./ritual.ts";
import type { TempleReading } from "./temple/import.ts";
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
  /** The saved searches, with a checked item. */
  presets: Preset[];
  /** The item comes from the check key, not from the copy key. */
  checked: boolean;
  helper: TradeHelp | null;
  rewards: RewardPrices | null;
  favours: FavourScan | null;
  temple: TempleReading | null;
}

const report = ref<Report>({ keys: "", message: "Starting...", item: null, prices: null, presets: [], checked: false, helper: null, rewards: null, favours: null, temple: null });
const tone = computed(() => reportTone(report.value.message));
// The check key on a waystone, tablet or relic. The copy key only shows the item.
const verdict = computed(() =>
  report.value.item && report.value.checked ? checkItem(report.value.item, report.value.presets) : null,
);
const keys = computed(() => keyHelp(report.value.keys));
// Runeshape prices beside the menu, each at the height of its line: a slim panel of price
// tags with no message, since the menu already names the rewards.
const aligned = computed(() => {
  const rewards = report.value.rewards;
  return !!rewards && rewards.rows.length > 0 && rewards.rows.length === rewards.rewards.length;
});
const icons = { ok: "check", warn: "warn", error: "warn", info: "info" } as const;

onMounted(async () => {
  await listen<Report>("overlay://report", (event) => {
    report.value = event.payload;
  });
  report.value = await invoke<Report>("current_report");
});
</script>

<template>
  <OverlayPanel size-command="panel_size" :width="aligned ? 200 : 440" :bare="aligned">
    <template v-if="!aligned" #head>
      <AppMark :size="16" />
      <span class="brand">OpenExile</span>
    </template>

    <p v-if="!aligned" class="message" :class="tone" role="status">
      <span class="icon-wrap"><Icon :name="icons[tone]" /></span>
      <span>{{ report.message }}</span>
    </p>
    <ItemVerdict v-if="verdict" :check="verdict" class="item" />
    <ItemCard v-if="report.item" :text="report.item" :compact="!!report.prices || !!verdict" class="item" />
    <PriceList v-if="report.prices" :check="report.prices" class="prices" />
    <TradeHelpCard v-if="report.helper" :helper="report.helper" class="prices" />
    <RewardList v-if="report.rewards" :prices="report.rewards" :aligned="aligned" :class="{ prices: !aligned }" />
    <RitualList v-if="report.favours" :scan="report.favours" class="prices" />
    <TempleCard v-if="report.temple" :key="report.temple.at" :reading="report.temple" class="prices" />

    <template v-if="keys.length && !aligned" #foot>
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
