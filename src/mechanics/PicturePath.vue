<script setup lang="ts">
// The simple picture of a mechanic: three or four stops from first click to reward. A
// mechanic with a drawing of its own replaces it through the page's `picture` slot.
import Icon from "../ui/Icon.vue";
import MechanicArt from "./MechanicArt.vue";
import type { Stop } from "./list.ts";

defineProps<{ stops: Stop[] }>();
</script>

<template>
  <ol class="path">
    <li v-for="(stop, i) in stops" :key="i">
      <span class="ground"><MechanicArt :name="stop.glyph" :size="44" /></span>
      <span class="words">
        <strong>{{ stop.name }}</strong>
        <span>{{ stop.text }}</span>
      </span>
      <Icon v-if="i < stops.length - 1" name="right" class="next" />
    </li>
  </ol>
</template>

<style scoped>
.path {
  display: grid;
  grid-auto-columns: minmax(0, 1fr);
  grid-auto-flow: column;
  margin: 0;
  padding: 18px var(--s4) var(--s4);
  border: 1px solid var(--grain);
  border-radius: var(--radius);
  background: var(--wood-2);
  list-style: none;
}

li {
  position: relative;
  display: grid;
  justify-items: center;
  align-content: start;
  gap: var(--s3);
  padding: 0 var(--s2);
  text-align: center;
}

.ground {
  display: grid;
  place-items: center;
  width: 68px;
  height: 68px;
  border-radius: var(--radius-lg);
  background: color-mix(in srgb, var(--mechanic) 13%, transparent);
  color: var(--mechanic);
}

.words {
  display: grid;
  gap: 2px;
}

strong {
  font-weight: 600;
}

.words span {
  color: var(--text-2);
  font-size: var(--text-sm);
  text-wrap: balance;
}

.next {
  position: absolute;
  top: 26px;
  right: -8px;
  color: var(--text-3);
}

@container mechanic (max-width: 639px) {
  .path {
    grid-auto-flow: row;
    gap: var(--s5);
    padding: var(--s3) var(--s4);
  }

  li {
    grid-template-columns: 48px 1fr;
    align-items: center;
    justify-items: start;
    padding: 0;
    text-align: left;
  }

  .ground {
    width: 48px;
    height: 48px;
    border-radius: var(--radius);
  }

  .ground :deep(svg) {
    width: 32px;
    height: 32px;
  }

  .next {
    top: calc(100% + 4px);
    right: auto;
    left: 16px;
    transform: rotate(90deg);
  }
}
</style>
