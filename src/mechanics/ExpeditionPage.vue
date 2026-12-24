<script setup lang="ts">
// The Expedition tab: its own drawings and tools in the frame every mechanic shares.
// Designed in Penpot (2026-12-24). It reads nothing from the game and sends nothing.
import MechanicPage from "./MechanicPage.vue";
import DigSite from "./expedition/DigSite.vue";
import ExpeditionDoubts from "./expedition/ExpeditionDoubts.vue";
import ExpeditionSteps from "./expedition/ExpeditionSteps.vue";
import ExpeditionWorth from "./expedition/ExpeditionWorth.vue";
import MarkerLegend from "./expedition/MarkerLegend.vue";
import RunePicker from "./expedition/RunePicker.vue";

/** The key that prices a Remnant's reward list, empty when none is set. */
defineProps<{ checkKey: string }>();
const emit = defineEmits<{ navigate: [page: string] }>();
</script>

<template>
  <MechanicPage id="expedition" @navigate="emit('navigate', $event)">
    <template #picture>
      <DigSite />
      <MarkerLegend />
    </template>
    <template #steps><ExpeditionSteps /></template>
    <template #tool><RunePicker /></template>
    <template #worth><ExpeditionWorth :check-key="checkKey" /></template>
    <template #doubts><ExpeditionDoubts /></template>
  </MechanicPage>
</template>
