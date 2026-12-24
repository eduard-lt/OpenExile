<script setup lang="ts">
// The same hit three times: Honour resistance works after your normal resistance.
import Group from "../../ui/Group.vue";

const HITS = [
  { left: 1000, shown: "1,000", what: "a fire hit" },
  { left: 250, shown: "250", what: "after 75% fire resistance" },
  { left: 63, shown: "63", what: "after 75% Honour resistance" },
];
</script>

<template>
  <Group id="sekhemas-honour" title="Why Honour resistance comes first">
    <ul>
      <li v-for="hit in HITS" :key="hit.left" :style="{ '--left': hit.left / 1000 }">
        <i aria-hidden="true" /><strong>{{ hit.shown }}</strong><span>{{ hit.what }}</span>
      </li>
    </ul>
  </Group>
</template>

<style scoped>
ul {
  display: grid;
  gap: var(--s3);
  margin: 0 0 var(--s2);
  padding: 0;
  list-style: none;
}

li {
  display: flex;
  gap: var(--s2);
  align-items: center;
}

i {
  flex: none;
  width: calc((100% - 150px) * var(--left));
  height: 24px;
  border: 1px solid var(--mechanic);
  border-radius: 4px;
  background: var(--wood-4);
}

li:last-child i {
  background: var(--mechanic);
}

strong {
  font-weight: 600;
}

span {
  color: var(--text-2);
  font-size: var(--text-sm);
}
</style>
