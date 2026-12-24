<script setup lang="ts">
// The Breach tab: the two kinds of Breach, and what to do with a Wombgift. Designed in Penpot
// (design/penpot/breach-delirium.mjs). It reads nothing from the game and sends nothing to it.
import MechanicPage from "./MechanicPage.vue";
import BreachPicture from "./breach/BreachPicture.vue";
import WombPicker from "./breach/WombPicker.vue";

const emit = defineEmits<{ navigate: [page: string] }>();
</script>

<template>
  <MechanicPage id="breach" @navigate="emit('navigate', $event)">
    <template #picture><BreachPicture /></template>
    <template #tool><WombPicker /></template>
  </MechanicPage>
</template>
