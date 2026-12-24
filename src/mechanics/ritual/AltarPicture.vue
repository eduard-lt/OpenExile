<script setup lang="ts">
// Why every altar comes before the Favours: later altars bring back the monsters of the
// earlier ones, so the Tribute grows. Designed in Penpot (2026-12-24).
import Icon from "../../ui/Icon.vue";
import MechanicArt from "../MechanicArt.vue";
import { ALTARS } from "./altars.ts";

const AFTER = [
  { glyph: "cards", name: "Favours", text: "Now spend your Tribute" },
  { glyph: "crown", name: "The King", text: "He takes the rest" },
] as const;
</script>

<template>
  <ol class="altars">
    <li v-for="(altar, i) in ALTARS" :key="altar.name">
      <svg class="circle" viewBox="0 0 96 96" aria-hidden="true">
        <circle class="ring" cx="48" cy="48" r="46" />
        <circle v-for="(dot, k) in altar.dots" :key="k" :class="{ again: dot.from !== i }" :cx="dot.x" :cy="dot.y" r="5.5" />
      </svg>
      <span class="tribute" :style="{ '--share': altar.tribute }" title="Tribute" aria-hidden="true" />
      <strong>{{ altar.name }}</strong>
      <span class="text">{{ altar.text }}</span>
      <Icon name="right" class="next" />
    </li>
    <li v-for="(stop, i) in AFTER" :key="stop.name">
      <span class="ground"><MechanicArt :name="stop.glyph" :size="44" /></span>
      <span class="tribute none" aria-hidden="true" />
      <strong>{{ stop.name }}</strong>
      <span class="text">{{ stop.text }}</span>
      <Icon v-if="i === 0" name="right" class="next" />
    </li>
    <li class="key">
      <span><i class="dot" /> New monster</span><span><i class="dot again" /> Comes back, pays less</span><span><i class="line" /> Tribute</span>
    </li>
  </ol>
</template>

<style scoped>
.altars {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  margin: 0;
  padding: var(--s4);
  border: 1px solid var(--grain);
  border-radius: var(--radius);
  background: var(--wood-2);
  color: var(--mechanic);
  list-style: none;
}

li {
  position: relative;
  display: grid;
  grid-template-rows: 100px 34px;
  align-content: start;
  align-items: center;
  justify-items: center;
  text-align: center;
}

.circle {
  width: 100px;
  height: 100px;
  fill: currentColor;
}

.ring,
.circle .again {
  stroke: currentColor;
  stroke-width: 1.6;
  fill: none;
}

.ring {
  stroke-width: 2;
  fill: color-mix(in srgb, currentColor 10%, transparent);
}

.ground {
  display: grid;
  place-items: center;
  width: 68px;
  height: 68px;
  border-radius: var(--radius-lg);
  background: color-mix(in srgb, var(--mechanic) 13%, transparent);
}

.tribute {
  width: calc(var(--share) * 60px);
  max-width: 100%;
  height: 10px;
  border-radius: 3px;
  background: currentColor;
}

.none {
  visibility: hidden;
}

strong {
  color: var(--text);
  font-weight: 600;
}

.text,
.key {
  color: var(--text-2);
  font-size: var(--text-sm);
}

.next {
  position: absolute;
  top: 42px;
  right: -8px;
  color: var(--text-3);
}

.key {
  display: flex;
  grid-column: 1 / -1;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--s1) var(--s4);
  margin-top: var(--s3);
  color: var(--text-3);
  font-size: var(--text-xs);
}

.key span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.dot,
.line {
  width: 9px;
  height: 9px;
  border: 1.5px solid var(--mechanic);
  border-radius: 50%;
  background: var(--mechanic);
}

.dot.again {
  background: none;
}

.line {
  width: 20px;
  height: 7px;
  border-radius: 2px;
}

@container mechanic (max-width: 639px) {
  .altars {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--s4);
  }

  li:not(.key) {
    grid-template-columns: 76px 1fr;
    grid-template-rows: auto auto auto;
    column-gap: var(--s4);
    justify-items: start;
    text-align: left;
  }

  li > :is(.circle, .ground) {
    grid-row: 1 / 4;
    justify-self: center;
  }

  .circle {
    width: 76px;
    height: 76px;
  }

  li > strong {
    grid-area: 1 / 2;
  }

  .text {
    grid-area: 2 / 2;
  }

  .tribute {
    grid-area: 3 / 2;
    margin-top: 6px;
  }

  .none,
  .next {
    display: none;
  }

  .key {
    justify-content: start;
    margin-top: 0;
  }
}
</style>
