<script setup lang="ts">
import { actions, type ActionId, type Settings } from "../settings.ts";
import Group from "../ui/Group.vue";
import HotkeyField from "../ui/HotkeyField.vue";
import PageHeader from "../ui/PageHeader.vue";
import Row from "../ui/Row.vue";

defineProps<{ settings: Settings }>();
const emit = defineEmits<{ change: [id: ActionId, keys: string] }>();

const ingame = actions.filter((action) => action.id !== "quit");
const app = actions.filter((action) => action.id === "quit");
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
