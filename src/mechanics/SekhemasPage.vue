<script setup lang="ts">
// The Trial of the Sekhemas tab: which path, how far a key goes, and which affliction to take.
// Designed in Penpot (design/penpot/trials.mjs). It reads nothing from the game.
import MechanicPage from "./MechanicPage.vue";
import AfflictionPicker from "./trials/AfflictionPicker.vue";
import HonourBars from "./trials/HonourBars.vue";
import KeyTrack from "./trials/KeyTrack.vue";
import PathMap from "./trials/PathMap.vue";

const emit = defineEmits<{ navigate: [page: string] }>();

const FLOORS = ["Rattlecage", "Hadi and Rafiq", "Ashar", "Zarokh"].map((name) => ({ boss: true, name }));
const KEYS = [
  { to: 1, levels: "24 to 44", gives: "1 floor" },
  { to: 2, levels: "45 to 59", gives: "2 floors" },
  { to: 3, levels: "60 to 74", gives: "3 floors, points 5 and 6" },
  { to: 4, levels: "75 and up", gives: "4 floors, points 7 and 8" },
];
</script>

<template>
  <MechanicPage id="sekhemas" @navigate="emit('navigate', $event)">
    <template #picture>
      <PathMap />
      <KeyTrack id="sekhemas-keys" :stages="FLOORS" :keys="KEYS" />
      <HonourBars />
    </template>
    <template #tool><AfflictionPicker /></template>
  </MechanicPage>
</template>
