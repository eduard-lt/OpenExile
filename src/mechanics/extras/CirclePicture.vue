<script setup lang="ts">
// More circles on a map mean more runes for the one circle, and so more bosses.
import { ref } from "vue";
import Group from "../../ui/Group.vue";
import Icon from "../../ui/Icon.vue";
import Segments from "../trials/Segments.vue";
import ExtraArt from "./ExtraArt.vue";

const COUNTS = [
  { id: "1", name: "1 circle" },
  { id: "2", name: "2 circles" },
  { id: "3", name: "3 circles" },
] as const;
const count = ref<"1" | "2" | "3">("2");
</script>

<template>
  <Group id="circle-count" title="How many circles does the map have?">
    <Segments v-model="count" :options="COUNTS" label="Circles on the map" />
    <div class="scene">
      <div class="map" aria-hidden="true">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          <path v-if="+count > 1" d="M15 18 50 50" />
          <path v-if="+count > 2" d="M85 82 50 50" />
        </svg>
        <span class="circle"><ExtraArt name="circles" :size="104" /></span>
        <span class="rune" :class="{ off: +count < 2 }"><ExtraArt name="stele" /></span>
        <span class="rune second" :class="{ off: +count < 3 }"><ExtraArt name="stele" /></span>
      </div>
      <div aria-live="polite">
        <h3>{{ count === "1" ? "One boss" : `${count} bosses, one after the other` }}</h3>
        <div class="bosses" aria-hidden="true">
          <template v-for="n in 3" :key="n">
            <Icon v-if="n > 1" name="right" />
            <span :class="{ off: n > +count }"><ExtraArt name="bosses" :size="52" /></span>
          </template>
        </div>
        <p v-if="count === '1'">No runes on this map: one fight, and it is over.</p>
        <p v-else>You see one circle and {{ count === "2" ? "a rune" : "two runes" }}. Each rune starts the circle again.</p>
      </div>
    </div>
  </Group>
</template>

<style scoped>
.scene {
  display: grid;
  gap: var(--s4) 28px;
  align-items: center;
  margin: 14px 0 var(--s2);
}

.map {
  position: relative;
  height: 230px;
  border: 1px solid var(--grain);
  border-radius: var(--radius);
  background: var(--wood-0);
  color: var(--mechanic);
}

.map > svg {
  position: absolute;
  width: 100%;
  height: 100%;
}

.map path {
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  vector-effect: non-scaling-stroke;
}

.circle {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  width: 128px;
  height: 128px;
  margin: auto;
  border-radius: 50%;
  background: color-mix(in srgb, var(--mechanic) 14%, var(--wood-0));
}

.rune {
  position: absolute;
  top: calc(18% - 20px);
  left: calc(15% - 20px);
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
}

.second {
  top: calc(82% - 20px);
  left: calc(85% - 20px);
}

.rune,
.bosses span {
  border: 1px solid var(--mechanic);
  border-radius: var(--radius);
  background: color-mix(in srgb, var(--mechanic) 18%, var(--wood-0));
}

.off,
.bosses .off {
  border: 1px dashed var(--grain-strong);
  background: none;
  color: var(--grain-strong);
}

h3 {
  margin: 0;
  font-size: var(--text-xl);
  font-weight: 600;
}

.bosses {
  display: flex;
  gap: var(--s2);
  align-items: center;
  margin: var(--s3) 0;
  color: var(--text-3);
}

.bosses span {
  display: grid;
  place-items: center;
  width: 88px;
  height: 88px;
  color: var(--mechanic);
}

.bosses .off {
  color: var(--grain-strong);
}

p {
  margin: 0;
  color: var(--text-2);
}

@container mechanic (min-width: 640px) {
  .scene {
    grid-template-columns: 300px minmax(0, 1fr);
  }
}
</style>
