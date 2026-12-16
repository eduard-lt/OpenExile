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

/** Whether the price check keys differ from the new defaults (Ctrl+D, Ctrl+Alt+D). */
const oldPriceKeys = computed(
  () =>
    props.settings.hotkeys.tradeSearch !== defaultHotkeys.tradeSearch ||
    props.settings.hotkeys.priceCheckPinned !== defaultHotkeys.priceCheckPinned,
);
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

  <Group v-if="oldPriceKeys" id="hotkeys-price" title="New price check keys">
    <template #help>
      The price check now defaults to <Keys :keys="defaultHotkeys.tradeSearch" size="sm" />, and
      <Keys :keys="defaultHotkeys.priceCheckPinned" size="sm" /> opens the price check you can click, as in
      Exiled Exchange 2. Your other keys stay as they are.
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
