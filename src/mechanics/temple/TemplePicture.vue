<script setup lang="ts">
// The Temple in three small boards: what raises a room, what is lost, and how to reach
// Atziri. Designed in Penpot (2026-12-24). The room colours are the planner's wing colours.
import RoomIcon from "../../pages/temple/RoomIcon.vue";
import { ROMAN, ROOM, type RoomId } from "../../temple/rules.ts";
import MechanicArt from "../MechanicArt.vue";
import { HALF, layout, SCENES, type Placed } from "./scenes.ts";

const W = 230;
const H = 190;
const D = HALF - 2;
const diamond = `M0 ${-D}L${D} 0L0 ${D}L${-D} 0Z`;
const scenes = SCENES.map((scene) => ({ ...scene, placed: layout(scene) }));

const wing = (tile: Placed) => (ROOM.has(tile.room as RoomId) ? `wing-${ROOM.get(tile.room as RoomId)!.wing}` : tile.kind);
const move = (tile: Placed, dx = 0, dy = 0) => `translate(${tile.x + W / 2 + dx} ${tile.y + H / 2 + dy})`;
/** A small mark sits on the outer corner of its tile. */
const corner = (tile: Placed) => move(tile, tile.kept || tile.x < 0 ? -20 : 20, -20);
</script>

<template>
  <ul class="scenes">
    <li v-for="scene in scenes" :key="scene.title">
      <svg :viewBox="`0 0 ${W} ${H}`" aria-hidden="true">
        <g v-for="(tile, i) in scene.placed" :key="i" :transform="move(tile)" :class="[wing(tile), { main: tile.main, lost: tile.lost }]">
          <path class="tile" :d="diamond" />
          <text v-if="tile.kind === 'entrance'" y="4.5">In</text>
          <path v-for="([x, y], k) in tile.arms" :key="k" class="arm" :d="`M0 0L${x * 0.8} ${y * 0.8}`" />
          <g v-if="tile.room === 'architect' || tile.room === 'atziri'" class="boss" transform="translate(-11 -12)">
            <MechanicArt :name="tile.room === 'atziri' ? 'bosses' : 'skull'" :size="22" />
          </g>
          <g v-else-if="tile.room" class="room" :transform="`translate(-9 ${tile.tier ? -16 : -9})`">
            <RoomIcon :room="tile.room" :size="18" />
          </g>
          <text v-if="tile.tier" y="15">{{ ROMAN[tile.tier - 1] }}</text>
          <path v-if="tile.lost" class="strike" d="M-12 12L12 -12" />
        </g>
        <template v-for="(tile, i) in scene.placed" :key="`mark-${i}`">
          <g v-if="tile.kept || tile.step" class="mark" :transform="corner(tile)">
            <circle r="11" />
            <text v-if="tile.step" y="4.5">{{ tile.step }}</text>
            <g v-else transform="translate(-7 -7)"><MechanicArt name="shield" :size="14" /></g>
          </g>
          <g v-if="scene.gives?.includes(i)" class="gives" :transform="corner(tile)">
            <rect x="-14" y="-9" width="28" height="18" rx="9" />
            <text y="4.5">+1</text>
          </g>
        </template>
      </svg>
      <strong>{{ scene.title }}</strong>
      <span>{{ scene.text }}</span>
    </li>
  </ul>
</template>

<style scoped>
.scenes {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--s4);
  margin: 0;
  padding: var(--s3) var(--s4) var(--s4);
  border: 1px solid var(--grain);
  border-radius: var(--radius);
  background: var(--wood-2);
  list-style: none;
}

li {
  display: grid;
  align-content: start;
  justify-items: center;
  gap: 2px;
  text-align: center;
}

svg {
  max-width: 100%;
}

li > svg {
  width: 230px;
}

li > strong {
  font-weight: 600;
}

li > span {
  color: var(--text-2);
  font-size: var(--text-sm);
  text-wrap: balance;
}

g {
  --wing: var(--mechanic);
}

.entrance,
.path {
  --wing: var(--text-3);
}

/* The planner's own wing colours (TemplePage.vue). */
.wing-barracks {
  --wing: #7f9bb8;
}

.wing-forge {
  --wing: #c28752;
}

.wing-arcane {
  --wing: #9c87cf;
}

.wing-power {
  --wing: #67aba1;
}

.wing-special {
  --wing: #a99f8c;
}

.tile {
  fill: color-mix(in srgb, var(--wing) 30%, var(--wood-2));
  stroke: var(--wing);
  stroke-width: 1.3;
}

:is(.entrance, .path) .tile {
  fill: var(--wood-4);
}

.main .tile {
  stroke: var(--label);
  stroke-width: 2.5;
}

.lost .tile {
  fill: var(--wood-0);
  stroke: var(--text-3);
  stroke-dasharray: 4 3;
}

.arm {
  stroke: var(--text-2);
  stroke-width: 3;
  stroke-linecap: round;
}

.room {
  color: var(--text);
}

.lost .room {
  color: var(--text-3);
}

.boss {
  color: var(--mechanic);
}

.strike {
  stroke: var(--avoid);
  stroke-width: 2.5;
  stroke-linecap: round;
}

text {
  fill: var(--text);
  font-size: 12px;
  font-weight: 700;
  text-anchor: middle;
}

.mark circle {
  fill: var(--label);
}

.mark {
  color: var(--ink);
}

.mark text {
  fill: var(--ink);
}

.gives rect {
  fill: var(--ok-fill);
  stroke: var(--ok);
}

.gives text {
  fill: var(--ok);
}

@container mechanic (max-width: 639px) {
  .scenes {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
