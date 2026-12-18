<script setup lang="ts">
// Text from a build file with the game's tags (<b>{...}, <red>{...}) shown as styled
// pieces. Only text nodes are made, never HTML, so a file cannot put markup in the app.
import { computed } from "vue";
import { markup } from "./build-file.ts";

const props = defineProps<{ text: string }>();
const pieces = computed(() => markup(props.text));
</script>

<template>
  <span class="build-text"
    ><span
      v-for="(piece, i) in pieces"
      :key="i"
      :class="[piece.size, { b: piece.bold, i: piece.italic, u: piece.underline }]"
      :style="piece.color ? { color: piece.color } : undefined"
      >{{ piece.text }}</span
    ></span
  >
</template>

<style scoped>
.build-text {
  white-space: pre-line;
}
.b {
  font-weight: 650;
}
.i {
  font-style: italic;
}
.u {
  text-decoration: underline;
}
.small {
  font-size: 0.9em;
}
.large {
  font-size: 1.15em;
}
</style>
