<script setup lang="ts">
import { computed } from "vue";
import { actions, defaultHotkeys, type ActionId, type Settings } from "../settings.ts";
import Keys from "../ui/Keys.vue";
import Group from "../ui/Group.vue";
import HotkeyField from "../ui/HotkeyField.vue";
import PageHeader from "../ui/PageHeader.vue";
import Row from "../ui/Row.vue";

const props = defineProps<{ settings: Settings }>();
const emit = defineEmits<{ change: [id: ActionId, keys: string]; reset: [] }>();

const ingame = actions.filter((action) => action.id !== "quit");
const app = actions.filter((action) => action.id === "quit");

/** Whether the check key differs from its default (F2). */
const oldPriceKeys = computed(() => props.settings.hotkeys.tradeSearch !== defaultHotkeys.tradeSearch);
</script>

<template>
  <PageHeader title="Hotkeys">
    They work only while Path of Exile 2 is the active window. Click a hotkey, then press the
    new keys. Esc cancels, Backspace removes it.
  </PageHeader>

  <Group id="hotkeys-game" title="In game">
    <Row v-for="action in ingame" :key="action.id" :label="action.name" :label-id="`${action.id}-name`">
      <template #help>{{ action.help }}</template>
      <HotkeyField
        :keys="settings.hotkeys[action.id]"
        :described-by="`${action.id}-name`"
        @change="emit('change', action.id, $event)"
      />
    </Row>
  </Group>

  <Group v-if="oldPriceKeys" id="hotkeys-price" title="New check key">
    <template #help>
      The check key now defaults to <Keys :keys="defaultHotkeys.tradeSearch" size="sm" />, away from the WASD
      keys so it never moves your character. It prices the hovered item, opens the price check you can click on a
      second press, and with no item under the mouse reads the Runeshape or Ritual Favours
      menu or opens the quick menu. Your other keys stay as they are.
    </template>
    <template #actions>
      <button type="button" class="btn" @click="emit('reset')">Use these keys</button>
    </template>
  </Group>

  <Group id="hotkeys-app" title="App">
    <Row v-for="action in app" :key="action.id" :label="action.name" :label-id="`${action.id}-name`">
      <template #help>{{ action.help }}</template>
      <HotkeyField
        :keys="settings.hotkeys[action.id]"
        :described-by="`${action.id}-name`"
        @change="emit('change', action.id, $event)"
      />
    </Row>
  </Group>
</template>
