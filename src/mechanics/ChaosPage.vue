<script setup lang="ts">
// The Trial of Chaos tab: how far a key goes, and which penalty to take. Designed in Penpot
// (design/penpot/trials.mjs). It reads nothing from the game and sends nothing to it.
import { CHAOS_KEYS as KEYS } from "./drawn.ts";
import MechanicPage from "./MechanicPage.vue";
import { isBossRound } from "./trials/chaos.ts";
import KeyTrack from "./trials/KeyTrack.vue";
import PenaltyPicker from "./trials/PenaltyPicker.vue";
import ThreeFates from "./trials/ThreeFates.vue";

const emit = defineEmits<{ navigate: [page: string] }>();

const ROUNDS = Array.from({ length: 10 }, (_, i) => ({ boss: isBossRound(i + 1) }));
</script>

<template>
  <MechanicPage id="chaos" @navigate="emit('navigate', $event)">
    <template #picture><KeyTrack id="chaos-keys" :stages="ROUNDS" :keys="KEYS"><ThreeFates /></KeyTrack></template>
    <template #tool><PenaltyPicker /></template>
  </MechanicPage>
</template>
