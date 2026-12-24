<script setup lang="ts">
// The practice dig site: a good chain, the common mistake, and a try of your own. It shows
// which monsters end up with which passed-on rune. Nothing is read from the game.
import { computed, ref } from "vue";
import Group from "../../ui/Group.vue";
import MarkerShape from "./MarkerShape.vue";
import {
  BLAST, CHARGES, DETONATOR, FLAGS, GOOD_CHAIN, MISTAKE_CHAIN, place, REACH, run, VIEW, type Dug, type Point,
} from "./chain.ts";

type Mode = "good" | "mistake" | "try";
const MODES: { id: Mode; name: string }[] = [
  { id: "good", name: "Good chain" },
  { id: "mistake", name: "Common mistake" },
  { id: "try", name: "Try it" },
];

const mode = ref<Mode>("good");
const mine = ref<Point[]>([]);
const chain = computed(() => (mode.value === "good" ? GOOD_CHAIN : mode.value === "mistake" ? MISTAKE_CHAIN : mine.value));
const result = computed(() => run(chain.value));
const left = computed(() => CHARGES - mine.value.length);
const last = computed<Point>(() => mine.value.at(-1) ?? DETONATOR);
const fuse = computed(() => [DETONATOR, ...chain.value].map((point) => point.join(",")).join(" "));

/** Where the keyboard would place the next explosive; shown only while it is used. */
const aim = ref<Point | null>(null);
const site = ref<SVGSVGElement>();

const verdict = computed(() => {
  const { good, bad } = result.value;
  if (bad) return "The bad rune got into your chain. Go around it, or reach it last.";
  if (good === FLAGS) return "Every flag has the good rune. That is as good as it gets.";
  if (!good) return "No flag has the good rune yet. Start with the Opulent Remnant.";
  return `${good} of ${FLAGS} flags have the good rune.`;
});
const summary = computed(
  () =>
    `Dig site with ${chain.value.length} explosives. ${result.value.good} of ${FLAGS} red flags have the good rune, ${result.value.bad} have the bad one.`,
);

function add(at: Point) {
  mine.value = place(mine.value, at);
}
function click(event: MouseEvent) {
  const matrix = site.value?.getScreenCTM();
  if (mode.value !== "try" || !matrix) return;
  const at = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
  aim.value = null;
  add([at.x, at.y]);
}
const ARROWS: Record<string, Point> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
function key(event: KeyboardEvent) {
  if (mode.value !== "try" || event.ctrlKey || event.altKey || event.metaKey) return;
  const step = ARROWS[event.key];
  if (step) {
    const from = aim.value ?? last.value;
    const by = event.shiftKey ? 40 : 10;
    aim.value = [
      Math.min(VIEW.x + VIEW.width, Math.max(VIEW.x, from[0] + step[0] * by)),
      Math.min(VIEW.y + VIEW.height, Math.max(VIEW.y, from[1] + step[1] * by)),
    ];
  } else if (event.key === "Enter" || event.key === " ") add(aim.value ?? [last.value[0] + REACH, last.value[1]]);
  else if (event.key === "Backspace") undo();
  else return;
  event.preventDefault();
}
function undo() {
  mine.value = mine.value.slice(0, -1);
}
function clear() {
  mine.value = [];
  aim.value = null;
}

function shape(marker: Dug) {
  return marker.kind === "flag" ? "flags" : marker.kind === "chest" ? "banner" : "pillar";
}
function scale(marker: Dug) {
  if (marker.kind === "flag") return marker.big ? 1.25 : 0.9;
  return marker.kind === "reward" ? 1.4 : marker.kind === "chest" ? 1 : 1.1;
}
const NAMES: Partial<Record<Dug["kind"], string>> = { good: "Opulent", bad: "Bad for you", reward: "Best reward" };
</script>

<template>
  <Group id="expedition-chain" title="The chain">
    <template #help>
      A Remnant's gold-bordered rune passes to the monsters that later blasts dig up.
    </template>

    <div class="modes" role="group" aria-label="Which chain to show">
      <button v-for="item in MODES" :key="item.id" type="button" :aria-pressed="mode === item.id" @click="mode = item.id">
        {{ item.name }}
      </button>
    </div>

    <div class="split">
      <div>
        <svg
          ref="site"
          class="site"
          :class="{ trying: mode === 'try' && left > 0 }"
          :viewBox="`${VIEW.x} ${VIEW.y} ${VIEW.width} ${VIEW.height}`"
          :role="mode === 'try' ? 'application' : 'img'"
          :tabindex="mode === 'try' ? 0 : undefined"
          :aria-label="mode === 'try' ? `${summary} Arrow keys aim, Enter places, Backspace takes back.` : summary"
          @click="click"
          @keydown="key"
          @blur="aim = null"
        >
          <circle v-for="(at, i) in chain" :key="`blast-${i}`" class="blast" :cx="at[0]" :cy="at[1]" :r="BLAST" />
          <circle v-if="mode === 'try' && left > 0" class="reach" :cx="last[0]" :cy="last[1]" :r="REACH" />
          <polyline class="fuse" :points="fuse" />

          <g
            v-for="marker in result.markers"
            :key="marker.id"
            :class="['marker', marker.kind, { dug: marker.blast >= 0 }]"
            :transform="`translate(${marker.at[0]} ${marker.at[1]})`"
          >
            <MarkerShape :shape="shape(marker)" :scale="scale(marker)" />
            <text v-if="NAMES[marker.kind]" :y="marker.kind === 'reward' ? -28 : -23">{{ NAMES[marker.kind] }}</text>
            <circle v-if="marker.good" class="has-good" cx="17" cy="-14" r="5.5" />
            <path v-if="marker.bad" class="has-bad" :transform="`translate(${marker.good ? 32 : 17} -14)`" d="M0-7 7 0 0 7-7 0Z" />
          </g>

          <g :transform="`translate(${DETONATOR[0]} ${DETONATOR[1]})`" class="detonator">
            <rect x="-13" y="-13" width="26" height="26" rx="5" />
            <path d="M2-8-4 1H4L-2 8" />
          </g>
          <g v-for="(at, i) in chain" :key="`charge-${i}`" class="charge" :transform="`translate(${at[0]} ${at[1]})`">
            <circle r="10" />
            <text y="4.2">{{ i + 1 }}</text>
          </g>
          <path v-if="aim" class="aim" :transform="`translate(${aim[0]} ${aim[1]})`" d="M-12 0H12M0-12V12" />
        </svg>
        <p class="faint note">Practice site. The game's real distances are not known.</p>
      </div>

      <div class="side">
        <dl class="scores">
          <div :class="{ good: result.good }">
            <dd>
              <svg viewBox="-8 -8 16 16" width="14" height="14" aria-hidden="true"><circle class="has-good" r="6" /></svg>
              {{ result.good }} of {{ FLAGS }}
            </dd>
            <dt>got the good rune</dt>
          </div>
          <div :class="{ bad: result.bad }">
            <dd>
              <svg viewBox="-8 -8 16 16" width="14" height="14" aria-hidden="true"><path class="has-bad" d="M0-7 7 0 0 7-7 0Z" /></svg>
              {{ result.bad }} of {{ FLAGS }}
            </dd>
            <dt>got the bad one</dt>
          </div>
        </dl>

        <template v-if="mode === 'good'">
          <h3>Every monster is worth more</h3>
          <p>
            Opulent goes off in blast 1, so all five flags after it carry it. The bad Remnant sits outside every circle.
          </p>
        </template>
        <template v-else-if="mode === 'mistake'">
          <h3>Same site, same {{ CHARGES }} charges</h3>
          <p>
            Two flags went off before any rune. Blast 3 clips the bad Remnant, so the last three flags are harder for
            nothing.
          </p>
        </template>
        <template v-else>
          <h3>{{ left ? `Click to place charge ${mine.length + 1} of ${CHARGES}` : "All charges placed" }}</h3>
          <p aria-live="polite">{{ mine.length ? verdict : "It must stay inside the dotted ring." }}</p>
          <div class="buttons">
            <button type="button" class="btn" :disabled="!mine.length" @click="undo">Undo</button>
            <button type="button" class="btn" :disabled="!mine.length" @click="clear">Clear</button>
          </div>
        </template>
      </div>
    </div>
  </Group>
</template>

<style scoped>
.modes {
  display: inline-flex;
  max-width: 100%;
  padding: 2px;
  border: 1px solid var(--grain-strong);
  border-radius: var(--radius-sm);
  background: var(--wood-0);
}

.modes button {
  min-height: 28px;
  padding: 0 var(--s3);
  border: 1px solid transparent;
  border-radius: 4px;
  background: transparent;
  color: var(--text-2);
  font: inherit;
  font-size: var(--text-sm);
  cursor: pointer;
}

.modes button:hover {
  background: var(--wood-3);
  color: var(--text);
}

.modes button[aria-pressed="true"] {
  border-color: var(--label-edge);
  background: var(--label);
  color: var(--ink);
  font-weight: 600;
}

.split {
  display: grid;
  gap: var(--s3) var(--s4);
  margin-top: var(--s3);
}

@container (min-width: 760px) {
  .split {
    grid-template-columns: minmax(0, 1fr) 260px;
  }
}

.site {
  display: block;
  width: 100%;
  border: 1px solid var(--grain);
  border-radius: var(--radius);
  background: var(--wood-0);
  user-select: none;
}

.trying {
  cursor: crosshair;
}

.blast {
  fill: var(--label);
  fill-opacity: 0.06;
  stroke: var(--label-edge);
  stroke-opacity: 0.45;
  stroke-dasharray: 5 4;
}

.reach {
  fill: none;
  stroke: var(--text-2);
  stroke-dasharray: 1.5 5;
  stroke-linecap: round;
}

.fuse {
  fill: none;
  stroke: var(--label-edge);
  stroke-width: 2;
}

.marker {
  color: var(--text-3);
}

.marker.dug,
.marker.reward {
  color: var(--text);
}

.marker.good {
  color: var(--ok);
}

.marker.bad {
  color: var(--avoid);
}

.marker text {
  fill: currentColor;
  font-size: 12px;
  font-weight: 600;
  text-anchor: middle;
}

.has-good {
  fill: var(--ok);
}

.has-bad {
  fill: var(--avoid);
}

.detonator rect {
  fill: var(--wood-3);
  stroke: var(--text-2);
}

.detonator path,
.aim {
  fill: none;
  stroke: var(--text);
  stroke-width: 2;
}

.charge circle {
  fill: var(--label);
  stroke: var(--label-edge);
}

.charge text {
  fill: var(--ink);
  font-size: 12px;
  font-weight: 700;
  text-anchor: middle;
}

/* The drawing shrinks with the window; its words and numbers must not. */
@container (max-width: 560px) {
  .marker text {
    font-size: 18px;
  }

  .charge circle {
    r: 14px;
  }

  .charge text {
    font-size: 17px;
    transform: translateY(1.8px);
  }
}

.note {
  margin: var(--s2) 0 var(--s2);
}

.scores {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--s2);
  margin: 0;
}

.scores > div {
  display: flex;
  flex-direction: column;
  padding: 6px 10px 8px;
  border-radius: var(--radius-sm);
  background: var(--wood-3);
}

.scores dd {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-size: var(--text-xl);
  font-weight: 600;
}

.scores dt {
  color: var(--text-2);
  font-size: var(--text-xs);
}

.scores .good dd {
  color: var(--ok);
}

.scores .bad dd {
  color: var(--avoid);
}

h3 {
  margin: var(--s3) 0 0;
  font-size: var(--text-md);
  font-weight: 600;
}

.side p {
  margin: var(--s1) 0 0;
  color: var(--text-2);
  font-size: var(--text-sm);
  text-wrap: pretty;
}

.buttons {
  display: flex;
  gap: var(--s2);
  margin: var(--s3) 0 var(--s2);
}
</style>
