<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { getVersion } from "@tauri-apps/api/app";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { listenForTools, pendingMarket } from "./lab/mcp-tools.ts";
import { label } from "./hotkeys";
import { searchItems } from "./regex/items.ts";
import type { Preset } from "./regex/presets.ts";
import type { Favorite } from "./quick/favorites.ts";
import type { Note } from "./quick/notes.ts";
import { defaultHotkeys, type ActionId, type Settings, type Status } from "./settings.ts";
import FavoritesPage from "./FavoritesPage.vue";
import GearBuilder from "./GearBuilder.vue";
import NotesPage from "./NotesPage.vue";
import SearchBuilder from "./SearchBuilder.vue";
import HotkeysPage from "./pages/HotkeysPage.vue";
import ScrollPage from "./pages/ScrollPage.vue";
import SettingsPage from "./pages/SettingsPage.vue";
import StartPage from "./pages/StartPage.vue";
import TradePage from "./pages/TradePage.vue";
import EconomyPage from "./pages/EconomyPage.vue";
import ExchangePage from "./pages/ExchangePage.vue";
import MyListingsPage from "./pages/MyListingsPage.vue";
import TemplePage from "./pages/TemplePage.vue";
import MechanicPage from "./mechanics/MechanicPage.vue";
import MechanicsPage from "./mechanics/MechanicsPage.vue";
import MapPlanner from "./mechanics/waystones/MapPlanner.vue";
import TemplePicture from "./mechanics/temple/TemplePicture.vue";
import { mechanicOfPage } from "./mechanics/list.ts";
import CraftPage from "./pages/CraftPage.vue";
import RitualPage from "./pages/RitualPage.vue";
import SkillTreePage from "./pages/SkillTreePage.vue";
import BuildPage from "./pages/BuildPage.vue";
import BreachPage from "./mechanics/BreachPage.vue";
import AbyssPage from "./mechanics/AbyssPage.vue";
import BossesPage from "./mechanics/BossesPage.vue";
import ConquerorsPage from "./mechanics/ConquerorsPage.vue";
import DeliriumPage from "./mechanics/DeliriumPage.vue";
import ChaosPage from "./mechanics/ChaosPage.vue";
import ExpeditionPage from "./mechanics/ExpeditionPage.vue";
import MastersPage from "./mechanics/MastersPage.vue";
import ExtrasPage from "./mechanics/ExtrasPage.vue";
import { isExtra } from "./mechanics/extras/boards.ts";
import SekhemasPage from "./mechanics/SekhemasPage.vue";
import BuildLabPage from "./pages/BuildLabPage.vue";
import AppShell, { type NavGroup } from "./ui/AppShell.vue";
import type { IconName } from "./ui/Icon.vue";
import NavPicture from "./mechanics/NavPicture.vue";
import { mechanics, pageOf } from "./mechanics/list.ts";
import Notice from "./ui/Notice.vue";

const searchIcons: Record<string, IconName> = {
  waystones: "waystone",
  tablets: "tablet",
  relics: "relic",
};

const mechanicsNav = mechanics.map((m) => ({ id: pageOf(m.id), name: m.name, shelf: m.shelf }));

// To add a page: add it to a group here and to the template below. Groups follow what a
// player is doing: trading, planning a build, writing in-game search text, quick
// helpers while playing, then the app's own pages.
const groups: NavGroup[] = [
  {
    title: "",
    pages: [
      { id: "start", name: "Start", icon: "home" },
      // One entry for all of them: each mechanic is a tab inside (src/mechanics/list.ts).
      {
        id: "mechanics",
        name: "Mechanics",
        icon: "tiles",
        children: mechanicsNav,
      },
    ],
  },
  {
    title: "Trade",
    pages: [
      { id: "trade", name: "Price check", icon: "tag" },
      { id: "economy", name: "Economy", icon: "chart" },
      { id: "exchange", name: "Exchange routes", icon: "trade" },
      { id: "listings", name: "My listings", icon: "vendor" },
    ],
  },
  {
    title: "Builds",
    pages: [
      { id: "lab", name: "Build lab", icon: "note" },
      { id: "skilltree", name: "Skill tree", icon: "tree" },
      { id: "build", name: "Build tracker", icon: "guide" },
      { id: "craft", name: "Crafting", icon: "craft" },
    ],
  },
  {
    title: "Search builders",
    pages: [
      ...searchItems.map((item) => ({
        id: item.id,
        name: item.title,
        icon: searchIcons[item.id] ?? "search",
      })),
      { id: "campaign", name: "Campaign", icon: "campaign" },
      { id: "vendor", name: "Vendor", icon: "vendor" },
    ],
  },
  {
    title: "Quick tools",
    pages: [
      { id: "favorites", name: "Favorites", icon: "star" },
      { id: "notes", name: "Notes", icon: "note" },
      { id: "scroll", name: "Scroll features", icon: "scroll" },
    ],
  },
  {
    title: "App",
    pages: [
      { id: "hotkeys", name: "Hotkeys", icon: "keyboard" },
      { id: "settings", name: "Settings", icon: "gear" },
    ],
  },
];

const page = ref("start");
const openMechanic = computed(() => mechanicOfPage(page.value));
const searchItem = computed(() => searchItems.find((item) => item.id === page.value));

const status = ref<Status>();
const version = ref("");
const error = ref("");
const settings = computed(() => status.value?.settings);
const listKey = computed(() => (settings.value ? label(settings.value.hotkeys.openPresets) : ""));

async function load() {
  status.value = await invoke<Status>("get_status");
}

async function save(next: Settings) {
  error.value = "";
  try {
    await invoke("save_settings", { settings: next });
  } catch (reason) {
    error.value = String(reason);
  }
  // Always show what is really stored, also when saving was refused.
  await load();
}

function patch(change: Partial<Settings>) {
  void save({ ...settings.value!, ...change });
}

function setHotkey(id: ActionId, keys: string) {
  patch({ hotkeys: { ...settings.value!.hotkeys, [id]: keys } });
}

function setPresets(presets: Preset[]) {
  patch({ presets });
}

function setFavorites(favorites: Favorite[]) {
  patch({ favorites });
}

function setNotes(notes: Note[], shownNote: number) {
  patch({ notes, shownNote });
}

onMounted(async () => {
  await listen("status://changed", () => void load());
  // The AI connection's tools run here, so they work while any page is open.
  await listenForTools();
  version.value = await getVersion();
  await load();
});
</script>

<template>
  <AppShell :groups="groups" :current="page" :version="version" @navigate="page = $event">
    <template #picture="{ child, current }">
      <NavPicture :page="child.id" :current="current" />
    </template>
    <template #notices>
      <Notice v-if="pendingMarket" tone="warn">
        AI requested live trade listings for {{ pendingMarket.label }}.
        <button type="button" class="btn btn-sm" @click="pendingMarket.decide(true)">Search</button>
        <button type="button" class="btn btn-sm btn-quiet" @click="pendingMarket.decide(false)">Link only</button>
      </Notice>
      <Notice v-if="status?.warning" tone="warn">{{ status.warning }}</Notice>
      <Notice v-if="status?.taken.length" tone="warn">
        Another program is using {{ status.taken.map(label).join(", ") }}. Choose a different key
        on the
        <button type="button" class="inline-link" @click="page = 'hotkeys'">Hotkeys page</button>
        or close that program.
      </Notice>
      <Notice v-if="error" tone="error">{{ error }}</Notice>
    </template>

    <!-- Keeps each builder's choices while switching pages. -->
    <KeepAlive>
      <SearchBuilder
        v-if="searchItem"
        :key="searchItem.id"
        :item="searchItem"
        :presets="settings?.presets"
        :list-key="listKey"
        @update:presets="setPresets"
      />
      <GearBuilder
        v-else-if="page === 'campaign' || page === 'vendor'"
        :key="page"
        :mode="page"
        :presets="settings?.presets"
        :list-key="listKey"
        @update:presets="setPresets"
        @navigate="page = $event"
      />
    </KeepAlive>

    <template v-if="settings">
      <StartPage v-if="page === 'start'" :settings="settings" @navigate="page = $event" />
      <TradePage
        v-else-if="page === 'trade'"
        :settings="settings"
        @save="patch({ trade: $event })"
      />
      <EconomyPage v-else-if="page === 'economy'" :settings="settings" @save="patch({ economy: $event })" />
      <ExchangePage v-else-if="page === 'exchange'" />
      <MyListingsPage
        v-else-if="page === 'listings'"
        :settings="settings"
        @save="patch({ trade: $event })"
      />
      <BuildPage v-else-if="page === 'build'" />
      <CraftPage v-else-if="page === 'craft'" />
      <MechanicsPage v-else-if="page === 'mechanics'" @navigate="page = $event" />
      <RitualPage
        v-else-if="openMechanic === 'ritual'"
        :settings="settings"
        @save="patch({ ritual: $event })"
        @navigate="page = $event"
      />
      <ExpeditionPage
        v-else-if="openMechanic === 'expedition'"
        :check-key="settings.hotkeys.runeshapePrices || settings.hotkeys.tradeSearch"
        @navigate="page = $event"
      />
      <BreachPage v-else-if="openMechanic === 'breach'" @navigate="page = $event" />
      <DeliriumPage v-else-if="openMechanic === 'delirium'" @navigate="page = $event" />
      <AbyssPage v-else-if="openMechanic === 'abyss'" @navigate="page = $event" />
      <ConquerorsPage v-else-if="openMechanic === 'conquerors'" @navigate="page = $event" />
      <ChaosPage v-else-if="openMechanic === 'chaos'" @navigate="page = $event" />
      <SekhemasPage v-else-if="openMechanic === 'sekhemas'" @navigate="page = $event" />
      <MastersPage v-else-if="openMechanic === 'masters'" @navigate="page = $event" />
      <BossesPage v-else-if="openMechanic === 'bosses'" @navigate="page = $event" />
      <ExtrasPage v-else-if="isExtra(openMechanic)" :id="openMechanic" :key="openMechanic" @navigate="page = $event" />
      <MechanicPage
        v-else-if="openMechanic"
        :id="openMechanic"
        :key="openMechanic"
        :wide-tool="openMechanic === 'temple'"
        @navigate="page = $event"
      >
        <template v-if="openMechanic === 'temple'" #picture><TemplePicture /></template>
        <template v-if="openMechanic === 'temple'" #tool><TemplePage :check-key="settings.hotkeys.tradeSearch" /></template>
        <template v-else-if="openMechanic === 'waystones'" #tool><MapPlanner /></template>
      </MechanicPage>
      <BuildLabPage v-else-if="page === 'lab'" :settings="settings" @navigate="page = $event" @save-ai="patch({ ai: $event })" />
      <SkillTreePage v-else-if="page === 'skilltree'" :settings="settings" @save="patch({ planner: $event })" />
      <FavoritesPage
        v-else-if="page === 'favorites'"
        :favorites="settings.favorites"
        :list-key="listKey"
        @update:favorites="setFavorites"
      />
      <NotesPage
        v-else-if="page === 'notes'"
        :notes="settings.notes"
        :shown-note="settings.shownNote"
        :notes-key="settings.hotkeys.toggleNotes"
        :next-key="settings.hotkeys.nextNote"
        @update="setNotes"
        @navigate="page = $event"
      />
      <ScrollPage
        v-else-if="page === 'scroll'"
        :settings="settings"
        @save="patch({ scroll: $event })"
      />
      <HotkeysPage
        v-else-if="page === 'hotkeys'"
        :settings="settings"
        @change="setHotkey"
        @reset="
          patch({
            hotkeys: {
              ...settings.hotkeys,
              tradeSearch: defaultHotkeys.tradeSearch,
            },
          })
        "
      />
      <SettingsPage
        v-else-if="page === 'settings'"
        :settings="settings"
        :version="version"
        @option="(name, on) => patch({ [name]: on })"
      />
    </template>
  </AppShell>
</template>
