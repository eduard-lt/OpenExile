<script setup lang="ts">
// What the markers on a dig site mean.
import Group from "../../ui/Group.vue";
import MarkerShape, { type Shape } from "./MarkerShape.vue";

const MARKS: { shape: Shape; name: string; means: string }[] = [
  { shape: "flags", name: "Red flags", means: "Monsters. Bigger = rarer." },
  { shape: "pillar", name: "Rune pillar", means: "A Remnant. Click it first." },
  { shape: "banner", name: "Banner", means: "Chest. Colour = rarity." },
  { shape: "cave", name: "Cave", means: "Blast it to open it." },
  { shape: "relic", name: "Relic, derrick", means: "Helps later blasts." },
];
</script>

<template>
  <Group id="expedition-markers" title="What to look for">
    <ul>
      <li v-for="mark in MARKS" :key="mark.name">
        <svg viewBox="-18 -18 36 36" aria-hidden="true"><MarkerShape :shape="mark.shape" /></svg>
        <strong>{{ mark.name }}</strong>
        <span>{{ mark.means }}</span>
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
  display: grid;
  grid-template-columns: 40px 1fr;
  column-gap: var(--s2);
  align-items: center;
  padding: var(--s2);
  border-radius: var(--radius-sm);
  background: var(--wood-3);
}

svg {
  grid-row: span 2;
  width: 40px;
  height: 40px;
}

strong {
  align-self: end;
  font-weight: 600;
}

span {
  align-self: start;
  color: var(--text-2);
  font-size: var(--text-xs);
}

@container (min-width: 760px) {
  ul {
    grid-template-columns: repeat(5, 1fr);
  }

  li {
    grid-template-columns: 1fr;
    justify-items: center;
    padding: var(--s3) var(--s2);
    text-align: center;
  }

  svg {
    grid-row: auto;
    width: 48px;
    height: 48px;
    margin-bottom: var(--s1);
  }
}
</style>
