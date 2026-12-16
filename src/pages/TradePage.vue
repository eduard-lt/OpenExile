<script setup lang="ts">
import { ref } from "vue";
import { invoke } from "@tauri-apps/api/core";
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
</script>

<template>
  <PageHeader title="Trade search">
    Press <Keys :keys="settings.hotkeys.tradeSearch" size="sm" empty="the trade search key (not set)" />
    over an item in game. OpenExile reads the item once and opens a search for it on the
    official trade site: same base, at least your rolled values. Uniques are searched by name.
    Change the search on the trade page as you like.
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

  <Group id="trade-send" title="How the search is sent">
    <Row>
      <template #text>
        <Toggle :checked="settings.trade.useApi" label="Send the search to the trade site" @change="setUseApi" />
      </template>
      <template #help>
        <template v-if="settings.trade.useApi">
          On: OpenExile sends the search to the trade site once per key press and opens the
          results. GGG has not approved tools doing this, though many do.
        </template>
        <template v-else>
          Off: the search goes inside the link and the trade site runs it when the page opens;
          OpenExile sends nothing.
        </template>
      </template>
    </Row>
  </Group>
</template>

<style scoped>
.league {
  width: 220px;
}
</style>
