<script setup lang="ts">
// An example floor: the way that looks at afflictions first, and the one that grabs the key.
import { computed, ref } from "vue";
import Group from "../../ui/Group.vue";
import LaneMark from "./LaneMark.vue";
import { trialGlyphs } from "./glyphs.ts";
import { count, GOOD_WAY, laneOfRoom, LINKS, MAP, MISTAKE_WAY, ROOMS, taken } from "./path.ts";
import Segments from "./Segments.vue";

const MODES = [
  { id: "good", name: "Good path" },
  { id: "mistake", name: "Common mistake" },
] as const;
const mode = ref<"good" | "mistake">("good");
const way = computed(() => (mode.value === "good" ? GOOD_WAY : MISTAKE_WAY));
const harmful = computed(() => count(way.value, "bad"));
const harmless = computed(() => count(way.value, "good"));

const rooms = computed(() =>
  ROOMS.map((room, i) => ({ ...room, on: way.value.includes(i), lane: laneOfRoom(room), hidden: mode.value === "mistake" && room.column > 1 })),
);
const summary = computed(() => {
  const stops = way.value.map((i) => ROOMS[i]!).filter((room) => room.name);
  return `Example floor. ${stops.map((room) => (room.affliction ? `${room.name} with ${room.affliction}` : room.name)).join(", then ")}.`;
});
</script>

<template>
  <Group id="sekhemas-path" title="Choose your path">
    <template #help>Hover a room on the trial map: it shows its reward and its affliction.</template>
    <Segments v-model="mode" :options="MODES" label="Which path to show" />
    <div class="split">
      <svg class="map" :viewBox="`0 0 ${MAP.width} ${MAP.height}`" role="img" :aria-label="summary">
        <line
          v-for="[a, b] in LINKS"
          :key="`${a}-${b}`"
          :class="{ on: taken(way, a, b) }"
          :x1="ROOMS[a]!.at[0]" :y1="ROOMS[a]!.at[1]" :x2="ROOMS[b]!.at[0]" :y2="ROOMS[b]!.at[1]"
        />
        <g v-for="(room, i) in rooms" :key="i" :class="['room', { on: room.on }]" :transform="`translate(${room.at[0]} ${room.at[1]})`">
          <circle class="ground" r="23" />
          <g transform="translate(-14 -14) scale(.875)">
            <path class="fill" :d="trialGlyphs[room.art].fill" /><path class="line" :d="trialGlyphs[room.art].line" />
          </g>
          <text v-if="room.name" class="name" y="40">{{ room.name }}</text>
          <template v-if="room.affliction">
            <text v-if="room.hidden" class="hidden" x="21" y="-14">?</text>
            <template v-else>
              <text :class="['affliction', room.lane]" y="-33">{{ room.affliction }}</text>
              <circle v-if="room.lane === 'good'" class="good" cx="18" cy="-18" r="6" />
              <path v-else class="bad" transform="translate(18 -18)" d="M0-8 8 0 0 8-8 0Z" />
            </template>
          </template>
        </g>
      </svg>

      <div>
        <dl>
          <div :class="{ bad: harmful }"><dd><LaneMark lane="bad" />{{ harmful }}</dd><dt>harmful</dt></div>
          <div :class="{ good: harmless }"><dd><LaneMark lane="good" />{{ harmless }}</dd><dt>harmless</dt></div>
        </dl>
        <template v-if="mode === 'good'">
          <h3>Water, then the merchant</h3>
          <p>It buys boons early, and they help in every room after.</p>
        </template>
        <template v-else>
          <h3>The first key cost you the map</h3>
          <p>Purple Smoke hides what every later room does to you.</p>
        </template>
      </div>
    </div>
  </Group>
</template>

<style scoped>
.split {
  display: grid;
  gap: var(--s3) var(--s4);
  margin: var(--s3) 0 var(--s2);
}

.map {
  display: block;
  width: 100%;
  border: 1px solid var(--grain);
  border-radius: var(--radius);
  background: var(--wood-0);
}

line {
  stroke: var(--grain-strong);
  stroke-width: 1.5;
}

line.on {
  stroke: var(--label-edge);
  stroke-width: 3.5;
}

.room {
  color: var(--text-2);
}

.ground {
  fill: var(--wood-3);
  stroke: var(--grain-strong);
}

.fill {
  fill: currentColor;
  opacity: 0.28;
}

.line {
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.on {
  color: var(--ink);
}

.on .ground {
  fill: var(--label);
  stroke: var(--label-edge);
}

text {
  font-size: 13px;
  text-anchor: middle;
}

.name {
  fill: var(--text-3);
}

.on .name {
  fill: var(--text);
  font-weight: 600;
}

.hidden {
  fill: var(--warn);
  font-size: 20px;
  font-weight: 700;
}

.affliction.good,
circle.good {
  fill: var(--ok);
}

.affliction.bad,
path.bad {
  fill: var(--avoid);
}

dl {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--s2);
  margin: 0;
}

dl > div {
  display: flex;
  flex-direction: column;
  padding: 6px 10px 8px;
  border-radius: var(--radius-sm);
  background: var(--wood-3);
}

dd {
  display: flex;
  gap: var(--s2);
  align-items: center;
  margin: 0;
  font-size: var(--text-xl);
  font-weight: 600;
}

dt {
  color: var(--text-2);
  font-size: var(--text-xs);
}

dl .bad dd {
  color: var(--avoid);
}

dl .good dd {
  color: var(--ok);
}

h3 {
  margin: var(--s3) 0 0;
  font-size: var(--text-md);
  font-weight: 600;
}

p {
  margin: var(--s1) 0 0;
  color: var(--text-2);
  font-size: var(--text-sm);
}

@container mechanic (min-width: 760px) {
  .split {
    grid-template-columns: minmax(0, 1fr) 244px;
  }
}

/* The drawing shrinks with the window. Only the walked path keeps its words, larger. */
@container mechanic (max-width: 639px) {
  text {
    font-size: 21px;
  }

  .name {
    display: none;
  }

  .room:not(.on) .affliction {
    display: none;
  }
}
</style>
