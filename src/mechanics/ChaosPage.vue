<script setup lang="ts">
// The Trial of Chaos tab: how far a key goes, and which penalty to take. Designed in Penpot
// (design/penpot/trials.mjs). It reads nothing from the game and sends nothing to it.
import MechanicPage from "./MechanicPage.vue";
import { isBossRound } from "./trials/chaos.ts";
import KeyTrack from "./trials/KeyTrack.vue";
import PenaltyPicker from "./trials/PenaltyPicker.vue";
import ThreeFates from "./trials/ThreeFates.vue";

const emit = defineEmits<{ navigate: [page: string] }>();

const ROUNDS = Array.from({ length: 10 }, (_, i) => ({ boss: isBossRound(i + 1) }));
const KEYS = [
  { to: 4, levels: "39 to 59", gives: "4 rounds" },
  { to: 7, levels: "60 to 74", gives: "7 rounds" },
  { to: 10, levels: "75 and up", gives: "10 rounds, points 5 and 6" },
];
</script>

<template>
  <MechanicPage id="chaos" @navigate="emit('navigate', $event)">
    <template #picture><KeyTrack id="chaos-keys" :stages="ROUNDS" :keys="KEYS"><ThreeFates /></KeyTrack></template>
    <template #tool><PenaltyPicker /></template>
  </MechanicPage>
</template>
