<script setup lang="ts">
import Group from "../../ui/Group.vue";
import { EXPEDITION_DOUBTS as DOUBTS } from "../drawn.ts";
</script>

<template>
  <Group id="expedition-doubts" title="Patch and doubts">
    <ul>
      <li v-for="doubt in DOUBTS" :key="doubt">{{ doubt }}</li>
    </ul>
  </Group>
</template>

<style scoped>
ul {
  display: grid;
  gap: var(--s1);
  margin: 0 0 var(--s2);
  padding: 0;
  color: var(--text-2);
  font-size: var(--text-sm);
  list-style: none;
}
</style>
