<script setup lang="ts">
import type { Settings } from "../settings.ts";
import { type HeldKey, heldKeys, withFeature } from "../scroll.ts";
import Group from "../ui/Group.vue";
import PageHeader from "../ui/PageHeader.vue";
import Row from "../ui/Row.vue";
import Select from "../ui/Select.vue";
import Toggle from "../ui/Toggle.vue";

const props = defineProps<{ settings: Settings }>();
const emit = defineEmits<{ save: [scroll: Settings["scroll"]] }>();

const features = [
  {
    id: "stashTabs" as const,
    key: "stashTabsKey" as const,
    name: "Stash tab scroll",
    help: "Hold the key and turn the wheel: up goes one stash tab to the left, down one to the right.",
  },
  {
    id: "scrollClick" as const,
    key: "scrollClickKey" as const,
    name: "Scroll click",
    help: "Hold the key and turn the wheel: each notch clicks once where the mouse is. The game sees the keys you hold, so with Ctrl it is a Ctrl+click, which moves an item between stash and inventory.",
  },
];

function setFeature(feature: "stashTabs" | "scrollClick", on: boolean) {
  emit("save", withFeature(props.settings.scroll, feature, on));
}

function setKey(name: "stashTabsKey" | "scrollClickKey", event: Event) {
  const key = (event.target as HTMLSelectElement).value as HeldKey;
  emit("save", { ...props.settings.scroll, [name]: key });
}
</script>

<template>
  <PageHeader title="Scroll features">
    Off until you turn them on. They work only while Path of Exile 2 is the active window and the
    mouse is over it. Each wheel notch does one thing; notches that come faster than a hand can
    turn a wheel are skipped.
  </PageHeader>

  <Group id="scroll-features">
    <Row v-for="feature in features" :key="feature.id">
      <template #text>
        <Toggle
          :checked="settings.scroll[feature.id]"
          :label="feature.name"
          @change="setFeature(feature.id, $event)"
        />
      </template>
      <template #help>{{ feature.help }}</template>
      <Select
        :aria-label="`Key to hold for ${feature.name.toLowerCase()}`"
        :value="settings.scroll[feature.key]"
        @change="setKey(feature.key, $event)"
      >
        <option v-for="key in heldKeys" :key="key" :value="key">Hold {{ key }}</option>
      </Select>
    </Row>
  </Group>
</template>

<style scoped>
:deep(.row:first-child) {
  border-top: 0;
}
</style>
