<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { chart, formatDate, formatNumber, nearest } from "./format.ts";
import type { Point } from "./types.ts";

// One item's price over time. Hover or use the arrow keys to read a point. The line is in
// the text colour: rarity colours are for items and state colours have their own meaning.
const props = defineProps<{ points: Point[]; unit: string; label: string }>();

// Drawn at the size it is shown, so the labels keep their size at any window width.
const box = ref<HTMLElement>();
const width = ref(640);
const height = 220;
const left = 52;
const bottom = 24;
const top = 8;
const plotWidth = computed(() => width.value - left - 8);
const plotHeight = height - top - bottom;

let observer: ResizeObserver | undefined;
onMounted(() => {
  observer = new ResizeObserver(([entry]) => {
    width.value = Math.max(240, Math.round(entry.contentRect.width));
  });
  if (box.value) observer.observe(box.value);
});
onBeforeUnmount(() => observer?.disconnect());

const geometry = computed(() => chart(props.points, plotWidth.value, plotHeight));
const picked = ref<Point | null>(null);
const shown = computed(() => picked.value ?? props.points[props.points.length - 1] ?? null);

function pick(event: PointerEvent) {
  const g = geometry.value;
  if (!g) return;
  const svg = event.currentTarget as SVGSVGElement;
  const box = svg.getBoundingClientRect();
  const x = ((event.clientX - box.left) / box.width) * width.value - left;
  const start = props.points[0].time;
  const end = props.points[props.points.length - 1].time;
  const time = start + (Math.min(Math.max(x, 0), plotWidth.value) / plotWidth.value) * (end - start);
  picked.value = nearest(props.points, time);
}

function step(by: number) {
  const index = shown.value ? props.points.indexOf(shown.value) : props.points.length - 1;
  const next = Math.min(Math.max(index + by, 0), props.points.length - 1);
  picked.value = props.points[next] ?? null;
}
</script>

<template>
  <figure ref="box" class="chart">
    <figcaption class="readout" aria-live="polite">
      <template v-if="shown">
        <strong>{{ formatNumber(shown.price) }} {{ unit }}</strong>
        <span class="when">{{ formatDate(shown.time, true) }}</span>
        <span v-if="shown.listed" class="when">{{ formatNumber(shown.listed) }} listed</span>
      </template>
    </figcaption>
    <svg
      v-if="geometry"
      class="plot"
      :viewBox="`0 0 ${width} ${height}`"
      :width="width"
      :height="height"
      role="img"
      :aria-label="label"
      tabindex="0"
      @pointermove="pick"
      @pointerleave="picked = null"
      @keydown.left.prevent="step(-1)"
      @keydown.right.prevent="step(1)"
    >
      <g :transform="`translate(${left} ${top})`">
        <g class="grid">
          <g v-for="tick in geometry.yTicks" :key="tick.value">
            <line x1="0" :x2="plotWidth" :y1="tick.y" :y2="tick.y" />
            <text x="-8" :y="tick.y" text-anchor="end" dominant-baseline="middle">{{ formatNumber(tick.value) }}</text>
          </g>
          <text
            v-for="tick in geometry.xTicks"
            :key="tick.time"
            :x="tick.x"
            :y="plotHeight + 16"
            text-anchor="middle"
          >{{ formatDate(tick.time) }}</text>
        </g>
        <path class="area" :d="geometry.area" />
        <path class="line" :d="geometry.line" />
        <g v-if="shown" class="mark">
          <line :x1="geometry.x(shown.time)" :x2="geometry.x(shown.time)" y1="0" :y2="plotHeight" />
          <circle :cx="geometry.x(shown.time)" :cy="geometry.y(shown.price)" r="3.5" />
        </g>
      </g>
    </svg>
    <p v-else class="few">Not enough price history yet to draw a chart.</p>
  </figure>
</template>

<style scoped>
.chart {
  margin: 0;
}

.readout {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s1) var(--s3);
  align-items: baseline;
  min-height: 1.5em;
  margin-bottom: var(--s2);
}

.readout strong {
  font-size: var(--text-lg);
}

.when {
  color: var(--text-2);
  font-size: var(--text-sm);
}

.plot {
  display: block;
  max-width: 100%;
  border-radius: var(--radius-sm);
  cursor: crosshair;
  touch-action: none;
}

.grid line {
  stroke: var(--grain);
  stroke-width: 1;
}

.grid text {
  fill: var(--text-3);
  font-size: 11px;
}

.area {
  fill: var(--text);
  opacity: 0.06;
}

.line {
  fill: none;
  stroke: var(--text);
  stroke-width: 1.75;
  stroke-linejoin: round;
  stroke-linecap: round;
}

.mark line {
  stroke: var(--text-3);
  stroke-dasharray: 3 3;
}

.mark circle {
  fill: var(--wood-2);
  stroke: var(--text);
  stroke-width: 1.5;
}

.few {
  margin: 0;
  color: var(--text-2);
}
</style>
