<script setup lang="ts">
// A mechanic's picture for its row in the left rail. On the open page's label it takes the
// ink colour, so it stays readable.
import { computed } from "vue";
import MechanicArt from "./MechanicArt.vue";
import { mechanic, mechanicOfPage } from "./list.ts";

const props = defineProps<{ page: string; current: boolean }>();
const entry = computed(() => mechanic(mechanicOfPage(props.page) ?? ""));
</script>

<template>
  <MechanicArt v-if="entry" :name="entry.id" :size="20" :style="current ? undefined : { color: entry.colour }" />
</template>
