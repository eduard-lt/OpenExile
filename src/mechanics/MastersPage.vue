<script setup lang="ts">
// The Atlas Masters tab: where to meet them, and which one to use with which options for what
// the player farms. It reads nothing from the game and sends nothing to it.
import MechanicPage from "./MechanicPage.vue";
import GoalPicker from "./masters/GoalPicker.vue";
import MastersMap from "./masters/MastersMap.vue";

const emit = defineEmits<{ navigate: [page: string] }>();
</script>

<template>
  <MechanicPage id="masters" @navigate="emit('navigate', $event)">
    <template #picture><MastersMap /></template>
    <template #tool><GoalPicker /></template>
  </MechanicPage>
</template>
