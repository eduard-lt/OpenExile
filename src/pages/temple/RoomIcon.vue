<script setup lang="ts">
// One line icon per room family, drawn for OpenExile on the same 16 px grid and 1.5 px
// stroke as Icon.vue (not the game's art). Decorative: the name goes in the text or label.
import type { RoomId } from "../../temple/rules.ts";

const paths: Record<RoomId, string> = {
  // Barracks
  garrison: "M4 2.5h8v6.25L8 13 4 8.75V2.5ZM8 5v4.5M6 7.25h4",
  commander: "M3 9V7a5 5 0 0 1 10 0v2l-1 4-2 1V9l3-2M3 7l3 2v5l-2-1ZM8 2v5",
  armoury: "M3 3l10 10M13 3 3 13M2.5 11l2.5 2.5M13.5 11 11 13.5",
  spymaster: "M1.75 8S4 3.75 8 3.75 14.25 8 14.25 8 12 12.25 8 12.25 1.75 8 1.75 8ZM8 6.25a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5Z",
  // Forge
  smithy: "M2.5 5h9.5c0 2-1.5 3.25-3.5 3.25V11h2.5v2.25h-7V11H6.5V8.25C4 8.25 2.5 7 2.5 5ZM12 5l1.75-1.5",
  golem: "M4.25 5h7.5v7.5h-7.5zM6.5 8h.01M9.5 8h.01M6.5 10.5h3M8 5V2.75M6.5 2.75h3",
  // Flesh
  synthflesh: "M6 2.5h4M6.75 2.5v4L3.5 13.25h9L9.25 6.5v-4M5.25 9.75h5.5",
  surgeon: "M6 2h4v4h4v4h-4v4H6v-4H2V6h4Z",
  // Arcane
  alchemy: "M8 13.75a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM8 5.75C8 4 9.75 3.25 9.75 2.25M6.5 9.75h3",
  thaumaturge: "M4.75 3h6.5l2.25 3L8 13.25 2.5 6l2.25-3ZM2.5 6h11M6.25 3 8 13.25 9.75 3",
  corruption: "M8 2.25s4.5 5 4.5 7.75a4.5 4.5 0 0 1-9 0C3.5 7.25 8 2.25 8 2.25ZM6 10.5a2 2 0 0 0 2 2",
  sacrificial: "M2.25 10.25h11.5M3.75 10.25v3.5M12.25 10.25v3.5M8 2.25v6M6.25 4h3.5",
  // Power
  generator: "M9.25 1.75 4.25 9h3.75l-1.25 5.25L11.75 7H8l1.25-5.25Z",
  // Special
  royal: "M2.5 12.25h11M3 12.25 2.5 5l3 2.75L8 3.5l2.5 4.25 3-2.75-.5 7.25",
  currency: "M2 5a6 2 0 1 0 12 0 6 2 0 1 0-12 0Zm0 0v6a6 2 0 1 0 12 0V5M2 8a6 2 0 1 0 12 0",
  lineage: "M8 2 13 7 8 14 3 7ZM3 7h10M8 2v12",
  augments: "M4 13V3l8 3-8 4 8 3",
  tablets: "M3 2h10v12H3zM6 5h4M6 8h4M6 11h2",
  uniques: "M8 2l2 4 4 2-4 2-2 4-2-4-4-2 4-2Z",
  extraction: "M3 9v4h10V9M8 10V2M5 5l3-3 3 3",
  terraforming: "M1.75 12.5 6 5l2.5 4L10 7l4.25 5.5ZM11.5 4.25h.01",
  other: "M2.5 6.5h11v6.75h-11zM2.5 6.5 4 3.25h8l1.5 3.25M7 9.25h2",
};

withDefaults(defineProps<{ room: RoomId; size?: number }>(), { size: 16 });
</script>

<template>
  <svg
    class="room-icon"
    :width="size"
    :height="size"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    stroke-width="1.5"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path :d="paths[room]" />
  </svg>
</template>

<style scoped>
.room-icon {
  flex: none;
  display: block;
}
</style>
