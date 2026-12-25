<script setup lang="ts">
// The Bosses and Keys tab: a checklist of every boss key and the dearest boss drops, in the
// frame every mechanic shares. Prices are asked for once when the page opens.
import { onMounted } from "vue";
import MechanicPage from "./MechanicPage.vue";
import BossDrops from "./bosses/BossDrops.vue";
import KeyChecklist from "./bosses/KeyChecklist.vue";
import { loadPrices } from "./bosses/state.ts";

const emit = defineEmits<{ navigate: [page: string] }>();
onMounted(loadPrices);
</script>

<template>
  <MechanicPage id="bosses" @navigate="emit('navigate', $event)">
    <template #tool><KeyChecklist @navigate="emit('navigate', $event)" /></template>
    <template #worth><BossDrops /></template>
  </MechanicPage>
</template>
