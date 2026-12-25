<script setup lang="ts">
// Plan a map: pick how many modifiers the Waystone has, fill the Tablet slots, and see what
// the map becomes. Designed in Penpot (2026-12-24). It reads nothing from the game.
import { computed } from "vue";
import Group from "../../ui/Group.vue";
import Icon from "../../ui/Icon.vue";
import MechanicArt from "../MechanicArt.vue";
import { mechanic, type MechanicId } from "../list.ts";
import {
  added, BASE_REVIVES, BASE_SLOTS, matching, MODIFIER_COUNTS, opensAt, preset, PRESETS, rangeText, revives, slots,
  TABLETS, used, type PresetId, type Range, type TabletId,
} from "./plan.ts";
import { farm, plan } from "./state.ts";

const tabletOf = (id: TabletId) => TABLETS.find((tablet) => tablet.id === id)!;

/** A Tablet has the colour of the mechanic it adds. */
function colourOf(id: TabletId): string {
  if (id === "irradiated") return mechanic("shrines")!.colour;
  return mechanic((id === "overseer" ? "bosses" : id) as MechanicId)!.colour;
}

const goal = computed(() => matching(plan.value, farm.value));
const lives = computed(() => revives(plan.value));
const open = computed(() => slots(plan.value));
const onMap = computed(() => used(plan.value));
const free = computed(() => open.value.high - onMap.value.length);
const content = computed(() => added(plan.value));
const hearts = computed(() => BASE_REVIVES + (plan.value.doryani ? 1 : 0));
const places = computed(() => BASE_SLOTS + (plan.value.city ? 1 : 0));
const columns = computed(() =>
  MODIFIER_COUNTS.map((count) => ({
    count,
    revives: revives({ ...plan.value, modifiers: count }),
    slots: slots({ ...plan.value, modifiers: count }),
  })),
);

/** Heart or slot number `n` (from 1): there, gone, or the one guides disagree about. */
const mark = ({ low, high }: Range, n: number) => (n <= low ? "on" : n <= high ? "maybe" : "off");

function choose(id: PresetId) {
  plan.value = { ...plan.value, ...preset(id, farm.value) };
}
/** With every slot full, the new Tablet takes the last one. */
function add(id: TabletId) {
  if (tabletOf(id).league) farm.value = id;
  plan.value = { ...plan.value, tablets: [...onMap.value.slice(0, open.value.high - 1), id] };
}
function remove(index: number) {
  plan.value = { ...plan.value, tablets: plan.value.tablets.filter((_, i) => i !== index) };
}

const deaths = computed(() => {
  const { low, high } = lives.value;
  if (high === 0) return "One death loses the map.";
  return low === high ? `Death number ${high + 1} loses the map.` : `Death number ${low + 1} or ${high + 1} loses the map.`;
});
const revivesText = computed(() => {
  const { high } = lives.value;
  return high === 0 ? "No revives" : `${rangeText(lives.value)} ${high === 1 ? "revive" : "revives"}`;
});
</script>

<template>
  <Group id="map-planner" title="Plan a map">
    <div class="chips" role="group" aria-label="Start from a goal">
      <button v-for="p in PRESETS" :key="p.id" type="button" :aria-pressed="goal === p.id" @click="choose(p.id)">
        {{ p.name }}
      </button>
    </div>

    <fieldset class="ladder">
      <legend>How many modifiers on the Waystone?</legend>
      <div class="rows" aria-hidden="true"><span>Modifiers</span><span>Revives</span><span>Tablet slots</span></div>
      <label v-for="column in columns" :key="column.count">
        <input v-model="plan.modifiers" type="radio" name="waystone-modifiers" :value="column.count" class="visually-hidden" />
        <strong>{{ column.count }}<span class="visually-hidden"> modifiers: </span></strong>
        <span class="revives">
          <svg v-for="n in hearts" :key="n" :class="mark(column.revives, n)" viewBox="0 0 32 32" aria-hidden="true">
            <path d="M16 28C8 22 4 17 4 11C4 7 7 5 10 5C13 5 15 7 16 9C17 7 19 5 22 5C25 5 28 7 28 11C28 17 24 22 16 28Z" />
          </svg>
        </span>
        <span class="count" :class="{ none: column.revives.high === 0 }">
          {{ column.revives.high ? rangeText(column.revives) : "none" }}<span class="visually-hidden"> revives, </span>
        </span>
        <span class="slots" aria-hidden="true"><i v-for="n in places" :key="n" :class="mark(column.slots, n)" /></span>
        <span class="count">{{ rangeText(column.slots) }}<span class="visually-hidden"> Tablet slots</span></span>
      </label>
    </fieldset>
    <p class="key"><span class="shapes">Hearts: revives. Blocks: Tablet slots. </span>“Or”: guides disagree.</p>

    <div class="board">
      <section aria-labelledby="planner-tablets">
        <h3 id="planner-tablets">Which Tablets?</h3>
        <ol class="device" :class="{ four: plan.city }">
          <li v-for="n in places" :key="n">
            <button
              v-if="onMap[n - 1]"
              type="button"
              class="full"
              :aria-label="`Take out the ${tabletOf(onMap[n - 1]).name} Tablet`"
              @click="remove(n - 1)"
            >
              <MechanicArt :name="tabletOf(onMap[n - 1]).glyph" />
              {{ tabletOf(onMap[n - 1]).name }}
              <Icon name="close" class="take" />
            </button>
            <span v-else-if="n <= open.high" class="empty">{{ n > open.low ? "May be open" : "Empty" }}</span>
            <span v-else class="closed">Opens at {{ opensAt(n, plan.city) }}</span>
          </li>
        </ol>
        <div class="tray" role="group" aria-label="Add a Tablet">
          <button
            v-for="tablet in TABLETS"
            :key="tablet.id"
            type="button"
            :aria-label="`Add ${tablet.name} Tablet`"
            @click="add(tablet.id)"
          >
            <MechanicArt :name="tablet.glyph" :size="26" :style="{ color: colourOf(tablet.id) }" />
            {{ tablet.name }}
          </button>
        </div>
        <p id="planner-atlas" class="atlas">Unlocked on your Atlas?</p>
        <div class="chips" role="group" aria-labelledby="planner-atlas">
          <button type="button" :aria-pressed="plan.city" title="History of the Precursors, on city maps" @click="plan.city = !plan.city">
            City map: +1 slot
          </button>
          <button type="button" :aria-pressed="plan.doryani" title="Stitch the Flesh" @click="plan.doryani = !plan.doryani">
            Doryani: +1 revive
          </button>
        </div>
      </section>

      <section class="result" aria-labelledby="planner-map" aria-live="polite">
        <h3 id="planner-map">Your map</h3>
        <p class="lives">
          <span class="hearts" aria-hidden="true">
            <svg v-for="n in hearts" :key="n" :class="mark(lives, n)" viewBox="0 0 32 32">
              <path d="M16 28C8 22 4 17 4 11C4 7 7 5 10 5C13 5 15 7 16 9C17 7 19 5 22 5C25 5 28 7 28 11C28 17 24 22 16 28Z" />
            </svg>
          </span>
          <strong :class="{ risk: lives.high === 0 }">{{ revivesText }}</strong>
        </p>
        <p class="deaths">{{ deaths }}</p>
        <ul>
          <li v-for="line in content" :key="line.id" :style="{ '--ground': colourOf(line.id) }">
            <span class="ground"><MechanicArt :name="tabletOf(line.id).glyph" :size="26" /></span>
            <div><strong>{{ line.title }}</strong><span>{{ line.detail }}</span></div>
          </li>
          <li v-if="free > 0">
            <span class="ground"><MechanicArt name="map" :size="26" /></span>
            <div>
              <strong>Random encounters too</strong>
              <span>{{ free === 1 ? "1 empty slot lets" : `${free} empty slots let` }} them in</span>
            </div>
          </li>
          <li v-else>
            <span class="ground"><MechanicArt name="shield" :size="26" /></span>
            <div><strong>No other leagues</strong><span>Every slot is full</span></div>
          </li>
          <li v-if="plan.city">
            <span class="ground"><MechanicArt name="tablet" :size="26" /></span>
            <div><strong>Weaker Tablet modifiers</strong><span>25% less, the price of the city slot</span></div>
          </li>
        </ul>
      </section>
    </div>
  </Group>
</template>

<style scoped>
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s2);
}

.chips button {
  min-height: 28px;
  padding: 0 var(--s3);
  border: 1px solid var(--grain-strong);
  border-radius: 14px;
  background: var(--wood-3);
  color: var(--text);
  font: inherit;
  font-size: var(--text-sm);
  cursor: pointer;
}

.chips button:hover {
  border-color: var(--text-3);
  background: var(--wood-4);
}

.chips button[aria-pressed="true"] {
  border-color: var(--label-edge);
  background: var(--label);
  color: var(--ink);
  font-weight: 600;
}

legend,
h3 {
  margin: 0;
  padding: 0;
  font-size: var(--text-md);
  font-weight: 600;
}

/* Modifiers against revives and slots ------------------------------------------------- */

.ladder {
  display: grid;
  grid-template-columns: 86px repeat(7, minmax(0, 1fr));
  gap: 6px;
  min-width: 0;
  margin: var(--s4) 0 0;
  padding: 0;
  border: 0;
}

legend {
  margin-bottom: var(--s2);
}

.rows,
.ladder label {
  display: grid;
  grid-template-rows: 28px 44px 18px 26px 18px;
  align-items: center;
  padding: var(--s2) 0;
}

.rows {
  color: var(--text-2);
  font-size: var(--text-sm);
}

.rows span:nth-child(3) {
  grid-row: 4;
}

.ladder label {
  position: relative;
  justify-items: center;
  border: 1px solid var(--grain);
  border-radius: var(--radius-sm);
  background: var(--wood-3);
  color: var(--mechanic);
  cursor: pointer;
  --lost: var(--grain-strong);
}

.ladder label:hover {
  border-color: var(--text-3);
}

.ladder label:has(:checked) {
  border-color: var(--label-edge);
  background: var(--label);
  color: var(--ink);
  --lost: var(--label-edge);
}

.ladder label:has(:focus-visible) {
  outline: 2px solid var(--brass);
  outline-offset: 2px;
}

.ladder strong {
  color: var(--text);
  font-size: var(--text-xl);
  font-weight: 600;
}

.ladder .count {
  color: var(--text-2);
  font-size: var(--text-xs);
}

.ladder .none {
  font-weight: 600;
}

.ladder label:has(:checked) :is(strong, .count) {
  color: var(--ink);
}

.revives {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  width: 57px;
  gap: 2px 1px;
}

.revives svg {
  width: 18px;
  height: 18px;
}

svg path {
  fill: currentColor;
  stroke: currentColor;
  stroke-width: 2;
}

svg.maybe path {
  fill-opacity: 0.28;
}

svg.off path {
  fill: none;
  stroke: var(--lost, var(--grain-strong));
}

.slots {
  display: flex;
  gap: 4px;
}

.slots i {
  width: 12px;
  height: 17px;
  border: 1.5px solid currentColor;
}

.slots .on {
  background: currentColor;
}

.slots .maybe {
  background: color-mix(in srgb, currentColor 28%, transparent);
}

.slots .off {
  border-color: var(--lost);
}

.key {
  margin: var(--s2) 0 0 92px;
  color: var(--text-3);
  font-size: var(--text-xs);
}

.shapes {
  display: none;
}

/* Tablets ----------------------------------------------------------------------------- */

.board {
  display: grid;
  grid-template-columns: minmax(0, 58fr) minmax(0, 42fr);
  gap: var(--s5);
  margin: var(--s4) 0 var(--s2);
}

.device,
.tray {
  display: grid;
  gap: var(--s2);
  margin: var(--s2) 0 0;
  padding: 0;
  list-style: none;
}

.device {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.device.four,
.tray {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

.device li > * {
  position: relative;
  display: grid;
  align-content: center;
  place-items: center;
  gap: var(--s1);
  width: 100%;
  height: 76px;
  border: 1px solid var(--grain);
  border-radius: var(--radius);
  color: var(--text-3);
  font: inherit;
  font-size: var(--text-sm);
}

.device .empty {
  border: 1px dashed var(--text-3);
  background: var(--wood-0);
  color: var(--text-2);
}

.device .full {
  border-color: var(--label-edge);
  background: var(--label);
  color: var(--ink);
  font-weight: 600;
  cursor: pointer;
}

.device .full:hover {
  background: var(--label-hover);
}

.take {
  position: absolute;
  top: 5px;
  right: 5px;
  color: var(--ink-2);
}

.tray button {
  display: grid;
  place-items: center;
  gap: 3px;
  min-height: 60px;
  padding: 6px 2px;
  border: 1px solid var(--grain-strong);
  border-radius: var(--radius-sm);
  background: var(--wood-3);
  color: var(--text);
  font: inherit;
  font-size: var(--text-xs);
  cursor: pointer;
}

.tray button:hover {
  border-color: var(--text-3);
  background: var(--wood-4);
}

.atlas {
  margin: var(--s3) 0 var(--s2);
  color: var(--text-2);
  font-size: var(--text-sm);
}

/* Result ------------------------------------------------------------------------------ */

.result {
  padding: var(--s3) var(--s4) var(--s4);
  border: 1px solid var(--grain);
  border-radius: var(--radius);
  background: var(--wood-1);
}

.lives {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--s1) var(--s3);
  margin: var(--s2) 0 var(--s1);
  color: var(--mechanic);
}

.lives strong {
  color: var(--text);
  font-size: var(--text-lg);
  font-weight: 600;
}

.lives .risk {
  color: var(--warn);
}

.hearts {
  display: flex;
  gap: 2px;
}

.hearts svg {
  width: 26px;
  height: 26px;
}

.deaths {
  margin: 0;
  padding-bottom: var(--s3);
  border-bottom: 1px solid var(--grain);
  color: var(--text-2);
  font-size: var(--text-sm);
}

ul {
  display: grid;
  gap: 10px;
  margin: var(--s3) 0 0;
  padding: 0;
  list-style: none;
}

ul li {
  display: grid;
  grid-template-columns: 36px 1fr;
  align-items: center;
  gap: 10px;
  --ground: var(--text-2);
}

.ground {
  display: grid;
  place-items: center;
  height: 36px;
  border-radius: var(--radius);
  background: color-mix(in srgb, var(--ground) 13%, transparent);
  color: var(--ground);
}

ul div {
  display: grid;
}

ul strong {
  font-weight: 600;
  line-height: 1.3;
}

ul div span {
  color: var(--text-2);
  font-size: var(--text-xs);
}

@container mechanic (max-width: 639px) {
  .ladder {
    grid-template-columns: repeat(7, minmax(0, 1fr));
    gap: var(--s1);
  }

  .rows {
    display: none;
  }

  .revives {
    width: 47px;
    gap: 2px 0;
  }

  .revives svg {
    width: 15px;
    height: 15px;
  }

  .slots {
    gap: 3px;
  }

  .slots i {
    width: 10px;
    height: 14px;
  }

  .key {
    margin-left: 0;
  }

  .shapes {
    display: inline;
  }

  .board {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
