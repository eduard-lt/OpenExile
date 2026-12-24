<script setup lang="ts">
import Group from "../../ui/Group.vue";
</script>

<template>
  <Group id="expedition-doubts" title="Patch and doubts">
    <ul>
      <li>Checked for patch 1.0.1 on 24 December 2026, from guides and patch notes. Not tested in the game yet.</li>
      <li>Guides disagree on whether a rune reaches monsters in its own blast, so give it a blast of its own.</li>
      <li>The value of small and big Remnants, and some rune effects, come from one guide.</li>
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
