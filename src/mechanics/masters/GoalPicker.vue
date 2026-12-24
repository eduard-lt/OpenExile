<script setup lang="ts">
// Pick what you farm: the Master to use, the four options to take and where they are on the
// Master's board. Designed in Penpot (design/penpot/atlas.mjs). It reads nothing from the game.
import { computed, ref, watch } from "vue";
import Group from "../../ui/Group.vue";
import Icon from "../../ui/Icon.vue";
import MechanicArt from "../MechanicArt.vue";
import { goalOf, goals, later, masterOf, masters, picks, ROWS, type MasterId, type Option, type Row } from "./masters.ts";
import { goalId, open } from "./state.ts";

const goal = computed(() => goalOf(goalId.value));
const master = computed(() => masterOf(goal.value.master));
const take = computed(() => picks(goal.value, open.value[master.value.id]));
const wait = computed(() => later(goal.value, open.value[master.value.id]));

/** The board can show another Master, to look around. */
const shown = ref<MasterId>(goal.value.master);
const board = computed(() => masterOf(shown.value));
const rowsOpen = computed(() => open.value[shown.value]);
const read = ref<Option>();
watch(goalId, () => (shown.value = goal.value.master));
watch(shown, () => (read.value = undefined));

const taken = (option: Option) => shown.value === master.value.id && take.value.includes(option);

/** Tapping the last open row again closes it, so a wrong tap can be undone down to none. */
function setRows(row: Row) {
  open.value = { ...open.value, [shown.value]: rowsOpen.value === row ? row - 1 : row };
}
</script>

<template>
  <Group id="goal-picker" title="What do you farm?">
    <div class="goals" role="group" aria-label="What do you farm?">
      <button v-for="each in goals" :key="each.id" type="button" :aria-pressed="goalId === each.id" @click="goalId = each.id">
        <MechanicArt :name="each.glyph" :size="30" />{{ each.name }}
      </button>
    </div>

    <div class="answer">
      <section aria-labelledby="goal-master" aria-live="polite">
        <div class="use">
          <span class="ground"><MechanicArt :name="master.glyph" :size="28" /></span>
          <div>
            <h3 id="goal-master">Use {{ master.name }}</h3>
            <span>{{ master.good }}</span>
          </div>
        </div>
        <p v-if="!take.length" class="none">{{ master.meet }} first. That opens row 1.</p>
        <ul>
          <li v-for="option in take" :key="option.name">
            <strong>{{ option.name }}</strong><small>Row {{ option.row }}</small>
            <span>{{ option.effect }}</span>
          </li>
          <li v-for="option in wait" :key="option.name" class="later">
            {{ option.name }}<small>Later, row {{ option.row }}</small>
          </li>
        </ul>
        <p class="tip"><Icon name="info" />{{ goal.tip }}</p>
      </section>

      <section aria-label="The Master's board">
        <div class="tabs" role="group" aria-label="Show the board of">
          <button v-for="each in masters" :key="each.id" type="button" :aria-pressed="shown === each.id" @click="shown = each.id">
            {{ each.name }}
          </button>
        </div>
        <p class="help">Tap the last row you have opened.</p>
        <div class="board">
          <template v-for="row in ROWS" :key="row">
            <button
              type="button"
              class="row"
              :class="{ closed: row > rowsOpen, last: row === rowsOpen }"
              :aria-pressed="row <= rowsOpen"
              @click="setRows(row)"
            >
              <strong>Row {{ row }}{{ row > rowsOpen ? ", closed" : "" }}</strong>
              <span>{{ board.tasks[row - 1] }}</span>
            </button>
            <button
              v-for="option in board.options.filter((each) => each.row === row)"
              :key="option.name"
              type="button"
              class="option"
              :class="{ taken: taken(option), closed: row > rowsOpen, read: read === option }"
              :title="option.effect"
              @click="read = option"
            >
              {{ option.name }}<span v-if="taken(option)" class="visually-hidden">, take this</span>
            </button>
          </template>
        </div>
        <p class="says" aria-live="polite">
          <template v-if="read"><strong>{{ read.name }}.</strong> {{ read.effect }}.</template>
          <template v-else>{{ rowsOpen < 4 ? board.hint : "Tap an option to read what it does." }}</template>
        </p>
      </section>
    </div>
  </Group>
</template>

<style scoped>
button {
  font: inherit;
  cursor: pointer;
}

p {
  margin: 0;
}

strong {
  font-weight: 600;
}

.goals {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: var(--s2);
}

.goals button {
  display: grid;
  align-content: center;
  justify-items: center;
  gap: 6px;
  min-height: 72px;
  padding: var(--s2) var(--s1);
  border: 1px solid var(--grain-strong);
  border-radius: var(--radius-sm);
  background: var(--wood-3);
  color: var(--text);
  font-size: var(--text-sm);
}

.goals button :deep(svg) {
  color: var(--text-2);
}

.goals button:hover {
  border-color: var(--text-3);
  background: var(--wood-4);
}

.goals button[aria-pressed="true"] {
  border-color: var(--label-edge);
  background: var(--label);
  color: var(--ink);
  font-weight: 600;
}

.goals button[aria-pressed="true"] :deep(svg) {
  color: var(--ink);
}

.answer {
  display: grid;
  grid-template-columns: minmax(0, 42fr) minmax(0, 58fr);
  gap: 20px;
  margin: 20px 0 var(--s2);
}

/* What to take ------------------------------------------------------------------------- */

.use {
  display: grid;
  grid-template-columns: 40px 1fr;
  align-items: center;
  gap: var(--s3);
}

.ground {
  display: grid;
  place-items: center;
  height: 40px;
  border-radius: var(--radius);
  background: color-mix(in srgb, var(--mechanic) 13%, transparent);
  color: var(--mechanic);
}

h3 {
  margin: 0;
  font-size: var(--text-lg);
  font-weight: 600;
  line-height: 1.3;
}

.use span:not(.ground) {
  color: var(--text-2);
  font-size: var(--text-sm);
}

ul {
  display: grid;
  gap: 6px;
  margin: var(--s3) 0;
  padding: 0;
  list-style: none;
}

li {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: baseline;
  gap: 2px var(--s2);
  padding: 7px var(--s3);
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  background: var(--wood-3);
}

li span {
  grid-column: 1 / -1;
  color: var(--text-2);
  font-size: var(--text-sm);
}

small {
  color: var(--text-2);
  font-size: var(--text-xs);
}

li.later {
  border: 1px dashed var(--grain-strong);
  background: none;
  color: var(--text-2);
  font-size: var(--text-sm);
}

.none {
  margin-top: var(--s3);
}

.tip {
  display: grid;
  grid-template-columns: 16px 1fr;
  gap: var(--s2);
  color: var(--text-2);
  font-size: var(--text-sm);
}

.tip :deep(svg) {
  margin-top: 2px;
}

/* The board ---------------------------------------------------------------------------- */

.tabs {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  padding: 2px;
  border: 1px solid var(--grain-strong);
  border-radius: var(--radius-sm);
  background: var(--wood-0);
}

.tabs button {
  min-height: 28px;
  border: 0;
  border-radius: 4px;
  background: none;
  color: var(--text-2);
  font-size: var(--text-sm);
}

.tabs button:hover {
  color: var(--text);
}

.tabs button[aria-pressed="true"] {
  background: var(--label);
  color: var(--ink);
  font-weight: 600;
}

.help {
  margin: var(--s2) 0;
  color: var(--text-2);
  font-size: var(--text-sm);
}

.board {
  display: grid;
  grid-template-columns: 112px repeat(3, minmax(0, 1fr));
  gap: 6px;
}

.board button {
  min-height: 58px;
  border: 1px solid var(--grain);
  border-radius: var(--radius-sm);
  background: var(--wood-3);
  color: var(--text);
  font-size: var(--text-xs);
  line-height: 1.3;
}

.board button:hover {
  border-color: var(--text-3);
}

.board .row {
  display: grid;
  align-content: center;
  gap: 2px;
  padding: 0 var(--s2);
  border-color: var(--grain-strong);
  background: var(--wood-4);
  text-align: left;
}

.row strong {
  font-size: var(--text-sm);
}

.row span {
  color: var(--text-2);
}

.board .last {
  border-color: var(--label-edge);
}

.board .option {
  padding: 2px var(--s1);
}

.board .closed {
  background: none;
  color: var(--text-3);
}

.board .row.closed {
  color: var(--text-2);
}

.board .read {
  border-color: var(--text-2);
}

.board .taken {
  border-color: var(--label-edge);
  background: var(--label);
  color: var(--ink);
  font-weight: 600;
}

.board .taken.read {
  box-shadow: inset 0 0 0 1px var(--ink-2);
}

.says {
  min-height: 62px;
  margin-top: var(--s2);
  padding: 10px var(--s3);
  border: 1px solid var(--grain);
  border-radius: var(--radius-sm);
  background: var(--wood-0);
  color: var(--text-2);
  font-size: var(--text-sm);
}

.says strong {
  color: var(--text);
}

@container mechanic (max-width: 719px) {
  .goals {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .goals button {
    grid-template-columns: 24px 1fr;
    align-items: center;
    justify-items: start;
    min-height: 42px;
    padding: var(--s1) var(--s2);
    text-align: left;
  }

  .goals button :deep(svg) {
    width: 24px;
    height: 24px;
  }

  .answer {
    grid-template-columns: minmax(0, 1fr);
  }

  .board {
    grid-template-columns: 96px repeat(3, minmax(0, 1fr));
  }
}
</style>
