<script setup lang="ts">
// The Abyss tab: its own picture and the bone picker, in the frame every mechanic shares. It
// reads nothing from the game; an item gets in only when the player pastes it.
import MechanicPage from "./MechanicPage.vue";
import AbyssPicture from "./abyss/AbyssPicture.vue";
import BonePicker from "./abyss/BonePicker.vue";

const emit = defineEmits<{ navigate: [page: string] }>();
</script>

<template>
  <MechanicPage id="abyss" @navigate="emit('navigate', $event)">
    <template #picture><AbyssPicture /></template>
    <template #tool><BonePicker /></template>
  </MechanicPage>
</template>
