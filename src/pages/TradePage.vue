<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { LISTING_CHOICES } from "../price-check.ts";
import type { Settings } from "../settings.ts";
import Group from "../ui/Group.vue";
import Keys from "../ui/Keys.vue";
import PageHeader from "../ui/PageHeader.vue";
import Row from "../ui/Row.vue";
import Toggle from "../ui/Toggle.vue";

const props = defineProps<{ settings: Settings }>();
const emit = defineEmits<{ save: [trade: Settings["trade"]] }>();

const leagues = ref<string[]>([]);
const leaguesStatus = ref("");
const loading = ref(false);

async function loadLeagues() {
  loading.value = true;
  leaguesStatus.value = "Asking the trade site…";
  try {
    leagues.value = await invoke<string[]>("trade_leagues");
    leaguesStatus.value = "Pick one from the list.";
  } catch (reason) {
    leaguesStatus.value = String(reason);
  } finally {
    loading.value = false;
  }
}

function setLeague(event: Event) {
  // Empty means the current league.
  const league = (event.target as HTMLInputElement).value.trim();
  if (league === props.settings.trade.league) return;
  emit("save", { ...props.settings.trade, league });
}

function setUseApi(useApi: boolean) {
  emit("save", { ...props.settings.trade, useApi });
}

function setOpenBrowser(openBrowser: boolean) {
  emit("save", { ...props.settings.trade, openBrowser });
}

function setListing(event: Event) {
  emit("save", { ...props.settings.trade, listing: (event.target as HTMLSelectElement).value });
}

function setListIn(event: Event) {
  emit("save", { ...props.settings.trade, listIn: (event.target as HTMLSelectElement).value });
}

function setWhisperHelper(whisperHelper: boolean) {
  emit("save", { ...props.settings.trade, whisperHelper });
}

function setLogPath(event: Event) {
  // Empty means next to the running game.
  const logPath = (event.target as HTMLInputElement).value.trim();
  if (logPath === props.settings.trade.logPath) return;
  emit("save", { ...props.settings.trade, logPath });
}

// Mirrors `Status` in src-tauri/src/trade_helper.rs.
interface HelperStatus {
  path: string | null;
  note: string | null;
}

const helper = ref<HelperStatus>({ path: null, note: null });
let timer: number | undefined;

async function loadHelperStatus() {
  try {
    helper.value = await invoke<HelperStatus>("trade_helper_status");
  } catch {
    // The status line is a hint only.
  }
}

onMounted(() => {
  void loadHelperStatus();
  timer = window.setInterval(loadHelperStatus, 2000);
});
onUnmounted(() => window.clearInterval(timer));
</script>

<template>
  <PageHeader title="Price check">
    Press <Keys :keys="settings.hotkeys.tradeSearch" size="sm" empty="the price check key (not set)" />
    over an item in game. OpenExile reads the item once, searches the official trade site for
    the same base with at least your rolled values (uniques by name), and shows the cheapest
    listings in the overlay. The result closes when you move the mouse away or press the key
    again on the same spot;
    <Keys :keys="settings.hotkeys.priceCheckPinned" size="sm" empty="the clickable price check key (not set)" />
    opens a window where you turn modifiers on and off, change their min and max and the
    item filters, and search again.
  </PageHeader>

  <Group id="trade-league" title="League">
    <Row label="League to search in" label-id="trade-league-name" for="trade-league-input">
      <template #help>
        Type it as the trade site writes it, or load the current list. Leave it empty for
        the current league.
        <span v-if="leaguesStatus" role="status"> {{ leaguesStatus }}</span>
      </template>
      <input
        id="trade-league-input"
        class="input league"
        list="trade-leagues"
        :value="settings.trade.league"
        placeholder="Current league"
        @change="setLeague"
      />
      <datalist id="trade-leagues">
        <option v-for="league in leagues" :key="league" :value="league" />
      </datalist>
      <button type="button" class="btn" :disabled="loading" @click="loadLeagues">
        {{ loading ? "Loading…" : "Load leagues" }}
      </button>
    </Row>
  </Group>

  <Group id="trade-send" title="How the price check works">
    <Row>
      <template #text>
        <Toggle :checked="settings.trade.useApi" label="Price check in the overlay" @change="setUseApi" />
      </template>
      <template #help>
        <template v-if="settings.trade.useApi">
          On: each key press sends one search and one request for the first 10 listings to
          the trade site, and the overlay shows them. GGG has not approved tools doing this,
          though many do.
        </template>
        <template v-else>
          Off: OpenExile sends nothing. The search opens in your browser as a link and the
          trade site runs it there.
        </template>
      </template>
    </Row>
    <Row v-if="settings.trade.useApi">
      <template #text>
        <Toggle
          :checked="settings.trade.openBrowser"
          label="Also open the results on the trade site"
          @change="setOpenBrowser"
        />
      </template>
      <template #help>
        Opens the same search in your browser after the price check, for buying or a closer
        look. Off by default, so the game keeps the focus.
      </template>
    </Row>
    <Row label="Listings to search" for="trade-listing">
      <template #help>
        Instant buyout finds what you can buy from a merchant right away. The clickable price
        check can change it for one item.
      </template>
      <select id="trade-listing" class="select" :value="settings.trade.listing" @change="setListing">
        <option v-for="choice in LISTING_CHOICES" :key="choice.value" :value="choice.value">{{ choice.long }}</option>
      </select>
    </Row>
    <Row label="List at in" for="trade-list-in">
      <template #help>
        The price check suggests a price to type into the game's Set Item Price box, from
        the cheapest real offers. Pick the currency you list in. Automatic uses Divine Orbs
        once whole divines give little away.
      </template>
      <select id="trade-list-in" class="select" :value="settings.trade.listIn" @change="setListIn">
        <option value="auto">Automatic</option>
        <option value="exalted">Exalted Orbs</option>
        <option value="divine">Divine Orbs</option>
      </select>
    </Row>
  </Group>

  <Group id="trade-helper" title="Trade whispers">
    <Row>
      <template #text>
        <Toggle
          :checked="settings.trade.whisperHelper"
          label="Show the market price when someone whispers to buy"
          @change="setWhisperHelper"
        />
      </template>
      <template #help>
        Reads the new lines of the game's chat log (Client.txt). When a buyer whispers, the
        overlay shows the item, their offer and today's market price from poe2scout. Only
        buy whispers are used; OpenExile never answers or invites anyone.
        <span v-if="settings.trade.whisperHelper && (helper.path || helper.note)" role="status">
          <br />{{ helper.note ?? `Reading ${helper.path}` }}
        </span>
      </template>
    </Row>
    <Row
      v-if="settings.trade.whisperHelper"
      label="Game log"
      label-id="trade-log-path"
      for="trade-log-input"
    >
      <template #help>
        Leave it empty to find it next to the running game. Otherwise, the full path to
        Client.txt in the game's logs folder.
      </template>
      <input
        id="trade-log-input"
        class="input log"
        :value="settings.trade.logPath"
        placeholder="Found next to the game"
        spellcheck="false"
        @change="setLogPath"
      />
    </Row>
  </Group>
</template>

<style scoped>
.league {
  width: 220px;
}

.log {
  width: 320px;
}
</style>
