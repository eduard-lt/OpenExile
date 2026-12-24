<script setup lang="ts">
// The Conquerors of Wraeclast tab: its own battlefield picture and the army picker, in the
// frame every mechanic shares. It reads nothing from the game and sends nothing to it.
import MechanicPage from "./MechanicPage.vue";
import ArmyPicker from "./conquerors/ArmyPicker.vue";
import BattlePicture from "./conquerors/BattlePicture.vue";

const emit = defineEmits<{ navigate: [page: string] }>();
</script>

<template>
  <MechanicPage id="conquerors" @navigate="emit('navigate', $event)">
    <template #picture><BattlePicture /></template>
    <template #tool><ArmyPicker /></template>
  </MechanicPage>
</template>
