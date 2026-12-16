<script setup lang="ts">
import { computed } from "vue";
import { actions, type Settings } from "../settings.ts";
import Group from "../ui/Group.vue";
import Icon from "../ui/Icon.vue";
import Keys from "../ui/Keys.vue";
import PageHeader from "../ui/PageHeader.vue";
import Row from "../ui/Row.vue";

// The first page: what each key does in game, and where each feature stands, from the
// settings as they are. A template for later overview pages.
const props = defineProps<{ settings: Settings }>();
const emit = defineEmits<{ navigate: [page: string] }>();

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

const shownNote = computed(() => {
  const notes = props.settings.notes;
  if (notes.length === 0) return undefined;
  return notes[Math.min(props.settings.shownNote, notes.length - 1)];
});

const status = computed(() => {
  const s = props.settings;
  const scroll = [
    s.scroll.stashTabs ? `stash tab scroll on (hold ${s.scroll.stashTabsKey})` : "",
    s.scroll.scrollClick ? `scroll click on (hold ${s.scroll.scrollClickKey})` : "",
  ].filter(Boolean);
  return [
    {
      page: "waystones",
      icon: "waystone" as const,
      name: "Saved searches",
      text: s.presets.length
        ? `${plural(s.presets.length, "preset")} ready for the in-game list.`
        : "None yet. Build one on a search page and save it as a preset.",
      action: s.presets.length ? "Open builders" : "Build a search",
    },
    {
      page: "favorites",
      icon: "star" as const,
      name: "Favorites",
      text: s.favorites.length
        ? `${plural(s.favorites.length, "link")} in the in-game list.`
        : "No links saved yet.",
      action: s.favorites.length ? "Manage" : "Add a link",
    },
    {
      page: "notes",
      icon: "note" as const,
      name: "Notes",
      text: shownNote.value
        ? `${plural(s.notes.length, "note")}. Shown in game: ${shownNote.value.name.trim() || "Untitled note"}.`
        : "No notes yet.",
      action: s.notes.length ? "Edit" : "Write one",
    },
    {
      page: "trade",
      icon: "trade" as const,
      name: "Price check",
      text: `${s.trade.league || "Current"} league. ${s.trade.useApi ? "Cheapest listings in the overlay." : "Opens the search as a link only."}`,
      action: "Change",
    },
    {
      page: "scroll",
      icon: "scroll" as const,
      name: "Scroll features",
      text: scroll.length ? `${scroll.join(", ")}.`.replace(/^./, (c) => c.toUpperCase()) : "Both off.",
      action: "Change",
    },
  ];
});
</script>

<template>
  <PageHeader title="Start">
    Set things up here, then use them from hotkeys while Path of Exile 2 is the active window.
    Nothing happens in the game until you press a key, and each key press does one thing.
  </PageHeader>

  <Group id="start-keys" title="Keys in game">
    <template #help>Change any of them on the Hotkeys page.</template>
    <template #actions>
      <button type="button" class="btn btn-sm" @click="emit('navigate', 'hotkeys')">
        <Icon name="keyboard" />Hotkeys
      </button>
    </template>
    <dl class="key-list">
      <template v-for="action in actions" :key="action.id">
        <dt><Keys :keys="settings.hotkeys[action.id]" /></dt>
        <dd>{{ action.name }}</dd>
      </template>
    </dl>
  </Group>

  <Group id="start-status" title="Your setup">
    <Row v-for="item in status" :key="item.page">
      <template #text>
        <div class="status-name"><Icon :name="item.icon" />{{ item.name }}</div>
      </template>
      <template #help>{{ item.text }}</template>
      <button type="button" class="btn btn-sm" @click="emit('navigate', item.page)">{{ item.action }}</button>
    </Row>
  </Group>
</template>

<style scoped>
.key-list {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: var(--s2) var(--s4);
  align-items: center;
  margin: 0;
  padding: var(--s3) 0 var(--s3);
  border-top: 1px solid var(--grain);
}

dt {
  justify-self: end;
}

dd {
  margin: 0;
  color: var(--text);
}

.status-name {
  display: flex;
  align-items: center;
  gap: var(--s2);
  color: var(--text);
}

.status-name .icon {
  color: var(--text-3);
}
</style>
