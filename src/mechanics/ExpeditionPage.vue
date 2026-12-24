<script setup lang="ts">
// The Expedition page: a picture of the mechanic first, then what to do, which rune to pass
// on, what makes it pay and what is still in doubt. Designed in Penpot (2026-12-24). It
// reads nothing from the game and sends nothing.
import PageHeader from "../ui/PageHeader.vue";
import DigSite from "./expedition/DigSite.vue";
import ExpeditionDoubts from "./expedition/ExpeditionDoubts.vue";
import ExpeditionSteps from "./expedition/ExpeditionSteps.vue";
import ExpeditionWorth from "./expedition/ExpeditionWorth.vue";
import MarkerLegend from "./expedition/MarkerLegend.vue";
import RunePicker from "./expedition/RunePicker.vue";

/** The key that prices a Remnant's reward list, empty when none is set. */
defineProps<{ checkKey: string }>();
</script>

<template>
  <PageHeader title="Expedition">Blow up buried sites in the right order: good rune first, monsters after.</PageHeader>
  <div class="mechanic">
    <DigSite />
    <MarkerLegend />
    <ExpeditionSteps />
    <RunePicker />
    <ExpeditionWorth :check-key="checkKey" />
    <ExpeditionDoubts />
  </div>
</template>

<style scoped>
.mechanic {
  display: grid;
  gap: var(--s4);
  max-width: 1100px;
  container-type: inline-size;
}

/* The grid sets the space between the drawers. */
.mechanic > :deep(.group) {
  min-width: 0;
  margin-top: 0;
}
</style>
