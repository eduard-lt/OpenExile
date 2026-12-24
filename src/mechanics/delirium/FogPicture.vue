<script setup lang="ts">
// The fog between the mirror and the map boss, with the shards met on the way. Placed in
// percent, so it fits a narrow window without shrinking.
import MechanicArt from "../MechanicArt.vue";

const STOPS = [
  { name: "Mirror", text: "Walk through to start" },
  { name: "Stay in the fog", text: "4 to 5 seconds outside ends it" },
  { name: "Go far", text: "Further is harder and pays more" },
  { name: "Map boss", text: "Kill it in the fog: it can leave a Grand Mirror" },
];
const SHARDS = [
  { kind: "rare", left: 55, top: 24, text: "Purple or teal: more Rares" },
  { kind: "unique", left: 66, top: 74, text: "Orange: Kosis or Omniphobia" },
  { kind: "mire", left: 79, top: 24, text: "Red: a side area with an amulet" },
];
const MONSTERS = [
  { left: 30, top: 22, size: 15 },
  { left: 40, top: 76, size: 19 },
  { left: 61, top: 24, size: 25 },
];
</script>

<template>
  <div class="picture">
    <div class="map" aria-hidden="true">
      <span class="way" />
      <span class="fog" />
      <MechanicArt name="delirium" :size="40" class="mirror" />
      <MechanicArt v-for="m in MONSTERS" :key="m.left" name="monster" :size="m.size" :style="{ left: `${m.left}%`, top: `${m.top}%` }" />
      <MechanicArt v-for="s in SHARDS" :key="s.kind" name="shard" :size="24" :class="s.kind" :style="{ left: `${s.left}%`, top: `${s.top}%` }" />
      <span class="you" />
      <svg class="go" viewBox="0 0 46 14"><path d="M1 7H44M38 1L44 7L38 13" /></svg>
      <MechanicArt name="bosses" :size="44" class="boss" />
    </div>
    <ol>
      <li v-for="(stop, i) in STOPS" :key="stop.name"><strong>{{ i + 1 }}. {{ stop.name }}</strong><span>{{ stop.text }}</span></li>
    </ol>
    <ul>
      <li v-for="shard in SHARDS" :key="shard.kind"><MechanicArt name="shard" :size="20" :class="shard.kind" />{{ shard.text }}</li>
    </ul>
  </div>
</template>

<style scoped>
.picture {
  padding: var(--s4);
  border: 1px solid var(--grain);
  border-radius: var(--radius);
  background: var(--wood-2);
}

.map {
  position: relative;
  height: 112px;
  overflow: hidden;
  border: 1px solid var(--grain);
  border-radius: var(--radius);
  background: var(--wood-0);
}

.map > * {
  position: absolute;
  top: 50%;
  color: var(--text);
  transform: translate(-50%, -50%);
}

.way {
  left: 50%;
  width: 88%;
  height: 2px;
  background: var(--grain-strong);
}

/* Thins out behind the player, sharp in front. */
.fog {
  left: 46%;
  width: 54%;
  height: 94px;
  border-radius: 47px;
  background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--mechanic) 42%, transparent) 55%);
}

.map .mirror {
  left: 6%;
  color: var(--mechanic);
}

.boss {
  left: 94%;
}

.you {
  left: 48%;
  width: 16px;
  height: 16px;
  border: 1px solid var(--label-edge);
  border-radius: 50%;
  background: var(--label);
}

.go {
  left: 48%;
  width: 46px;
  transform: translate(14px, -50%);
}

.go path {
  fill: none;
  stroke: var(--label);
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

/* The shards have the colours the game gives them. */
.art.rare {
  color: #b39be0;
}

.art.unique {
  color: #d9a05c;
}

.art.mire {
  color: #d4736b;
}

ol,
ul {
  display: grid;
  gap: var(--s2) var(--s4);
  margin: var(--s3) 0 0;
  padding: 0;
  list-style: none;
}

ol {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 170px), 1fr));
}

ol li {
  display: grid;
  align-content: start;
}

strong {
  font-weight: 600;
}

ol span {
  color: var(--text-2);
  font-size: var(--text-xs);
}

ul {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
  padding-top: var(--s3);
  border-top: 1px solid var(--grain);
  font-size: var(--text-sm);
}

ul li {
  display: flex;
  align-items: center;
  gap: var(--s2);
}
</style>
