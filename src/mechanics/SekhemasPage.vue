<script setup lang="ts">
// The Trial of the Sekhemas tab: which path, how far a key goes, and which affliction to take.
// Designed in Penpot (design/penpot/trials.mjs). It reads nothing from the game.
import { SEKHEMAS_FLOORS, SEKHEMAS_KEYS as KEYS } from "./drawn.ts";
import MechanicPage from "./MechanicPage.vue";
import AfflictionPicker from "./trials/AfflictionPicker.vue";
import HonourBars from "./trials/HonourBars.vue";
import KeyTrack from "./trials/KeyTrack.vue";
import PathMap from "./trials/PathMap.vue";

const emit = defineEmits<{ navigate: [page: string] }>();

const FLOORS = SEKHEMAS_FLOORS.map((name) => ({ boss: true, name }));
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
