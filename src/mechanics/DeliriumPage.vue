<script setup lang="ts">
// The Delirium tab: the fog on its way to the map boss, the fog bank tracker, and what every
// Liquid Emotion is worth and for. Designed in Penpot (design/penpot/breach-delirium.mjs). It
// reads nothing from the game and sends nothing to it.
import MechanicPage from "./MechanicPage.vue";
import AmuletFinder from "./delirium/AmuletFinder.vue";
import EmotionList from "./delirium/EmotionList.vue";
import FogBank from "./delirium/FogBank.vue";
import FogPicture from "./delirium/FogPicture.vue";
import { useItemPrices } from "./itemPrices.ts";

const emit = defineEmits<{ navigate: [page: string] }>();
const { prices, state, load, show } = useItemPrices([/delirium/i]);
</script>

<template>
  <MechanicPage id="delirium" @navigate="emit('navigate', $event)">
    <template #picture><FogPicture /></template>
    <template #tool>
      <FogBank />
      <EmotionList :prices="prices" :state="state" :show="show" @retry="load" />
      <AmuletFinder :prices="prices" :show="show" />
    </template>
  </MechanicPage>
</template>
