<script setup lang="ts">
// The four kinds of Azmeri Spirit: how the Rare gets dangerous, and what it drops.
import Group from "../../ui/Group.vue";
import { SPIRITS } from "./boards.ts";
import ExtraArt from "./ExtraArt.vue";
</script>

<template>
  <Group id="spirit-kinds" title="What the Rare turns into">
    <ul>
      <li v-for="spirit in SPIRITS" :key="spirit.family">
        <ExtraArt :name="spirit.art" :size="56" />
        <div>
          <strong>{{ spirit.family }}</strong>
          <span>{{ spirit.animals }}</span>
          <span class="danger">{{ spirit.danger }}</span>
          <span class="drops">{{ spirit.drops }}</span>
        </div>
      </li>
    </ul>
  </Group>
</template>

<style scoped>
ul {
  display: grid;
  gap: var(--s2);
  margin: 0 0 var(--s2);
  padding: 0;
  list-style: none;
}

li {
  display: flex;
  gap: var(--s4);
  align-items: center;
  padding: 10px var(--s4);
  border-radius: var(--radius);
  background: var(--wood-3);
}

svg {
  color: var(--mechanic);
}

div {
  display: grid;
  grid-template-columns: auto auto;
  gap: 2px var(--s4);
  justify-content: start;
  align-items: baseline;
}

strong {
  font-size: var(--text-lg);
  font-weight: 600;
}

span {
  color: var(--text-2);
  font-size: var(--text-sm);
}

.danger {
  color: var(--avoid);
}

.drops {
  color: var(--ok);
}

@container mechanic (min-width: 640px) {
  ul {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px;
  }

  li {
    flex-direction: column;
    gap: 6px;
    padding: var(--s3) var(--s2);
    text-align: center;
  }

  div {
    grid-template-columns: auto;
    justify-content: center;
  }
}
</style>
