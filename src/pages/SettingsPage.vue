<script setup lang="ts">
import type { Settings } from "../settings.ts";
import Group from "../ui/Group.vue";
import PageHeader from "../ui/PageHeader.vue";
import Row from "../ui/Row.vue";
import Toggle from "../ui/Toggle.vue";
import EngineGroup from "./EngineGroup.vue";
import LabAiGroup from "./LabAiGroup.vue";

defineProps<{ settings: Settings; version: string }>();
const emit = defineEmits<{ option: [name: "closeToTray" | "startMinimized", on: boolean]; saveAi: [ai: Settings["ai"]]; savePlanner: [planner: Settings["planner"]] }>();
</script>

<template>
  <PageHeader title="Settings">Window, Path of Building, and the AI connection.</PageHeader>

  <Group id="settings-window" title="Window and tray">
    <Row>
      <template #text>
        <Toggle
          :checked="settings.closeToTray"
          label="Closing this window keeps OpenExile running in the tray"
          @change="emit('option', 'closeToTray', $event)"
        />
      </template>
      <template #help>Off: closing the window quits OpenExile and its hotkeys stop working.</template>
    </Row>
    <Row>
      <template #text>
        <Toggle
          :checked="settings.startMinimized"
          label="Start with only the tray icon"
          @change="emit('option', 'startMinimized', $event)"
        />
      </template>
      <template #help>Open this window again from the tray icon.</template>
    </Row>
  </Group>

  <EngineGroup :settings="settings" @save="emit('savePlanner', $event)" />

  <LabAiGroup :settings="settings" @save="emit('saveAi', $event)" />

  <Group id="settings-about" title="About">
    <Row label="Version">
      <span class="mono">{{ version }}</span>
    </Row>
    <Row label="License">
      <template #help>Free and open source under GPL-3.0. No paid features, ads or tracking.</template>
    </Row>
    <Row label="Not official">
      <template #help>This product isn't affiliated with or endorsed by Grinding Gear Games in any way.</template>
    </Row>
  </Group>
</template>
