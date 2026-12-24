<script setup lang="ts">
// The bone picker: say what the item is and what you want on it, or paste the item, and get
// the bone and the Omens in the order to use them. The answers come from bones.ts.
import { computed } from "vue";
import Group from "../../ui/Group.vue";
import Icon from "../../ui/Icon.vue";
import Select from "../../ui/Select.vue";
import Segments from "../trials/Segments.vue";
import BoneArt from "./BoneArt.vue";
import {
  answer, benchFor, choices, defencesOf, goalNames, goalsOf, hint, lords, mods, oneBone, readItem, slotsOf, tileOf, tiles,
  type Bench, type Goal, type Side,
} from "./bones.ts";
import { boneArt, type BoneArtName } from "./glyphs.ts";
import { bench, pasteNote } from "./state.ts";

const sides: { id: Side; name: string }[] = [{ id: "prefix", name: "Prefixes" }, { id: "suffix", name: "Suffixes" }];
const levels = [{ id: "low", name: "Up to 64" }, { id: "high", name: "65 or higher" }] as const;
const olds = [{ id: "", name: "Not yet" }, { id: "prefix", name: "A prefix" }, { id: "suffix", name: "A suffix" }] as const;
const landings = [{ id: "", name: "Either" }, { id: "prefix", name: "Prefix" }, { id: "suffix", name: "Suffix" }] as const;

const tile = computed(() => tileOf(bench.value.tile));
const kinds = computed(() => {
  const defences = defencesOf(tile.value);
  return defences.length ? defences : tile.value.classes.length > 1 ? tile.value.classes : [];
});
const goals = computed(() => goalsOf(bench.value).map((id) => ({ id, name: goalNames[id] })));
const picked = computed(() => (bench.value.mod === null ? undefined : mods[bench.value.mod]));
const picking = computed(() => bench.value.goal !== "any" && !picked.value);
const result = computed(() => answer(bench.value));

/** What the player can pick from, one column for each lord. */
const columns = computed(() => {
  const list = choices(bench.value);
  if (bench.value.goal === "breach") return [{ name: "Otherworldly", list }];
  return lords.map(({ id, name }) => ({ name, list: list.filter((n) => mods[n].from === id) }));
});

const recipe = computed(() => {
  const { light, omens, bone, echoes } = result.value;
  const steps: { art: BoneArtName; name: string; why: string; bone?: boolean; maybe?: boolean }[] = [];
  if (light) steps.push({ art: "light", name: light.name, why: light.why });
  for (const { id, name, why } of omens) steps.push({ art: id, name, why });
  steps.push({ art: boneArt[tile.value.bone], ...bone, bone: true });
  if (echoes) steps.push({ art: "echoes", name: echoes.name, why: echoes.why, maybe: !echoes.sure });
  steps.push({ art: "well", name: "Well of Souls", why: "Pick one of three" });
  return steps;
});

function change(to: Partial<Bench>) {
  bench.value = { ...bench.value, ...to };
  pasteNote.value = undefined;
}

/** Another item, kind or level has other modifiers, so the wish starts again. */
function newItem(id: string, from: Partial<Bench>) {
  bench.value = benchFor(id, from);
  pasteNote.value = undefined;
}

function setKind(kind: string) {
  newItem(tile.value.id, { ...bench.value, ...(defencesOf(tile.value).length ? { defence: kind } : { cls: kind }) });
}

function setGoal(goal: Goal) {
  change({ goal, mod: null, side: "" });
}

/** Tapping the last filled slot empties it; any other fills up to there. */
function setSlots(side: Side, slot: number) {
  const count = bench.value[side] === slot ? slot - 1 : slot;
  change({ [side]: count, ...(count === 0 && bench.value.old === side ? { old: "" } : {}) });
}

function setOld(old: Side | "") {
  change({ old, ...(old && !bench.value[old] ? { [old]: 1 } : {}) });
}

function slotState(side: Side, slot: number) {
  const had = bench.value[side] - (bench.value.old === side ? 1 : 0);
  const loses = result.value.loses.includes(side);
  return {
    taken: slot <= bench.value[side],
    risk: loses && slot <= had,
    lands: !loses && result.value.lands.includes(side) && slot === had + 1,
  };
}

function slotNote(side: Side) {
  const { loses, lands } = result.value;
  if (!lands.includes(side)) return "";
  if (loses.includes(side)) return lands.length > 1 ? "one may go" : "one goes, at random";
  return lands.length > 1 && side === "suffix" ? "or here" : "it lands here";
}

function paste(event: ClipboardEvent) {
  event.preventDefault();
  const out = readItem(event.clipboardData?.getData("text") ?? "");
  if (typeof out === "string") {
    pasteNote.value = { text: out, warn: true };
    return;
  }
  bench.value = out.bench;
  const text = out.stop ?? out.note;
  pasteNote.value = text ? { text, warn: !!out.stop, stop: !!out.stop } : undefined;
}
</script>

<template>
  <Group id="bone-picker" title="Bone picker">
    <template #help>Say what you have and what you want. You get the bone and the Omens.</template>
    <template #actions>
      <input
        class="input paste"
        aria-label="Paste an item copied with Ctrl+Alt+C"
        placeholder="Or paste it (Ctrl+Alt+C in game)"
        @paste="paste"
        @input="($event.target as HTMLInputElement).value = ''"
      />
    </template>

    <div class="tiles" role="group" aria-label="Item">
      <button v-for="t in tiles" :key="t.id" type="button" :aria-pressed="t.id === tile.id" @click="newItem(t.id, { high: bench.high })">
        <BoneArt :name="t.glyph" />{{ t.name }}
      </button>
    </div>

    <p v-if="pasteNote" class="note" :class="{ warn: pasteNote.warn }" role="status">
      <Icon :name="pasteNote.warn ? 'warn' : 'info'" />{{ pasteNote.text }}
    </p>

    <div class="bench">
      <div class="have">
        <template v-if="kinds.length">
          <span class="name">Kind</span>
          <Select
            :value="bench.defence || bench.cls"
            aria-label="Kind"
            @change="setKind(($event.target as HTMLSelectElement).value)"
          >
            <option v-for="kind in kinds" :key="kind">{{ kind }}</option>
          </Select>
        </template>
        <template v-if="!oneBone(tile)">
          <span class="name">Item level</span>
          <Segments
            label="Item level"
            :options="levels"
            :model-value="bench.high ? 'high' : 'low'"
            @update:model-value="newItem(tile.id, { ...bench, high: $event === 'high' })"
          />
        </template>
        <template v-for="side in sides" :key="side.id">
          <span class="name">{{ side.name }}</span>
          <div class="slots" role="group" :aria-label="`${side.name} on it: ${bench[side.id]}`">
            <button
              v-for="slot in slotsOf(tile)"
              :key="slot"
              type="button"
              :class="slotState(side.id, slot)"
              :aria-pressed="slot <= bench[side.id]"
              :aria-label="`${side.id} ${slot}`"
              @click="setSlots(side.id, slot)"
            >
              <BoneArt v-if="slotState(side.id, slot).lands" :name="boneArt[tile.bone]" :size="24" />
            </button>
            <span :class="{ warn: result.loses.includes(side.id) }">{{ picking ? "" : slotNote(side.id) }}</span>
          </div>
        </template>
        <span class="name">Desecrated</span>
        <Segments label="Already desecrated" :options="olds" :model-value="bench.old" @update:model-value="setOld" />
      </div>

      <div class="want">
        <template v-if="goals.length > 1">
          <span class="name">You want</span>
          <Segments label="You want" :options="goals" :model-value="bench.goal" @update:model-value="setGoal" />
        </template>
        <template v-if="bench.goal === 'any'">
          <span class="name">On side</span>
          <Segments label="On side" :options="landings" :model-value="bench.side" @update:model-value="change({ side: $event })" />
          <p v-if="hint(bench)" class="faint">{{ hint(bench) }}</p>
        </template>
        <div v-if="picked" class="chosen">
          <span>
            <small>{{ lords.find(({ id }) => id === picked!.from)?.name ?? "Otherworldly" }} {{ picked.side }}</small>
            <strong>{{ picked.text }}</strong>
          </span>
          <button type="button" class="btn btn-sm" @click="change({ mod: null })">Change</button>
        </div>
      </div>
    </div>

    <template v-if="picking">
      <p class="draw">Tap the modifier you want.</p>
      <div class="columns" :class="{ single: columns.length === 1 }">
        <section v-for="{ name, list } in columns" :key="name">
          <h3><BoneArt name="lord" :size="18" />{{ name }}</h3>
          <ul>
            <li v-for="n in list" :key="n">
              <button type="button" @click="change({ mod: n })">
                <b :title="mods[n].side">{{ mods[n].side === "prefix" ? "P" : "S" }}</b>{{ mods[n].text }}
              </button>
            </li>
          </ul>
        </section>
      </div>
    </template>

    <div v-else-if="!pasteNote?.stop" class="answer" aria-live="polite">
      <ol>
        <li v-for="(step, i) in recipe" :key="step.name" :class="{ bone: step.bone, maybe: step.maybe }">
          <BoneArt :name="step.art" :size="38" />
          <strong>{{ step.name }}</strong>
          <span>{{ step.maybe ? "If you like. " : "" }}{{ step.why }}</span>
          <Icon v-if="i < recipe.length - 1" name="right" class="then" />
        </li>
      </ol>
      <p class="draw"><Icon v-if="result.certain" name="check" class="certain" />{{ result.draw }}</p>
      <p v-if="result.ancient" class="ancient">Precious item? {{ result.ancient }}: no modifier below level 40.</p>
    </div>
  </Group>
</template>

<style scoped>
p {
  margin: 0;
}

.paste {
  width: 290px;
  max-width: 100%;
  font-size: var(--text-sm);
}

.tiles {
  display: grid;
  grid-template-columns: repeat(13, minmax(0, 1fr));
  gap: 6px;
}

.tiles button {
  display: grid;
  gap: 5px;
  justify-items: center;
  padding: var(--s2) 0 6px;
  border: 1px solid var(--grain-strong);
  border-radius: var(--radius-sm);
  background: var(--wood-3);
  color: var(--text);
  font: inherit;
  font-size: var(--text-xs);
  cursor: pointer;
}

.tiles :deep(svg) {
  color: var(--text-2);
}

.tiles button:hover {
  border-color: var(--text-3);
  background: var(--wood-4);
}

.tiles button[aria-pressed="true"] {
  border-color: var(--label-edge);
  background: var(--label);
  color: var(--ink);
  font-weight: 600;
}

.tiles button[aria-pressed="true"] :deep(svg) {
  color: var(--ink);
}

.note {
  display: flex;
  gap: var(--s2);
  align-items: center;
  margin-top: var(--s3);
  color: var(--text-2);
  font-size: var(--text-sm);
}

.note.warn,
.slots .warn {
  color: var(--warn);
}

.bench {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: var(--s4) var(--s5);
  align-items: start;
  margin-top: var(--s4);
}

.have,
.want {
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr);
  gap: var(--s2);
  align-items: center;
  justify-items: start;
}

.name {
  color: var(--text-2);
  font-size: var(--text-sm);
}

.faint,
.chosen {
  grid-column: 1 / -1;
}

.faint {
  color: var(--text-3);
  font-size: var(--text-sm);
}

.slots {
  display: flex;
  gap: 6px;
  align-items: center;
}

.slots button {
  display: grid;
  place-items: center;
  width: 52px;
  height: 38px;
  padding: 0;
  border: 1px dashed var(--grain-strong);
  border-radius: var(--radius-sm);
  background: var(--wood-0);
  cursor: pointer;
}

.slots button:hover {
  border-color: var(--text-3);
}

.slots .taken {
  border-style: solid;
  background: var(--wood-4);
}

/* The bar stands for a modifier. */
.slots .taken::after {
  width: 26px;
  height: 4px;
  border-radius: 2px;
  background: var(--text-3);
  content: "";
}

.slots .taken.lands::after {
  content: none;
}

.slots .risk {
  border-color: var(--warn);
}

.slots .taken.risk::after {
  background: var(--warn);
}

.slots .lands {
  border: 1.5px dashed var(--mechanic);
  background: color-mix(in srgb, var(--mechanic) 20%, transparent);
  color: var(--mechanic);
}

.slots span {
  margin-left: var(--s1);
  color: var(--text-2);
  font-size: var(--text-xs);
}

.chosen {
  display: flex;
  gap: var(--s3);
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 10px var(--s3);
  border: 1px solid var(--label-edge);
  border-radius: var(--radius-sm);
  background: var(--label);
  color: var(--ink);
}

.chosen > span {
  display: grid;
  gap: 2px;
}

.chosen small {
  color: var(--ink-2);
  font-size: var(--text-xs);
  font-weight: 600;
}

.chosen strong {
  font-size: var(--text-sm);
  font-weight: 600;
}

.columns {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin: var(--s3) 0 var(--s2);
}

.columns.single {
  grid-template-columns: minmax(0, 1fr);
}

.single ul {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

h3 {
  display: flex;
  gap: 6px;
  align-items: center;
  margin: 0 0 6px;
  font-size: var(--text-sm);
  font-weight: 600;
}

h3 :deep(svg) {
  color: var(--mechanic);
}

ul,
ol {
  margin: 0;
  padding: 0;
  list-style: none;
}

ul {
  display: grid;
  gap: var(--s1);
}

ul button {
  display: grid;
  grid-template-columns: 12px 1fr;
  gap: 6px;
  width: 100%;
  height: 100%;
  padding: 6px var(--s2);
  border: 1px solid transparent;
  border-radius: 4px;
  background: var(--wood-3);
  color: var(--text);
  font: inherit;
  font-size: var(--text-xs);
  text-align: left;
  cursor: pointer;
}

ul button:hover {
  border-color: var(--text-3);
  background: var(--wood-4);
}

ul b {
  color: var(--text-2);
  font-weight: 600;
}

.answer {
  margin: var(--s4) 0 var(--s2);
  padding-top: 14px;
  border-top: 1px solid var(--grain);
}

ol {
  display: grid;
  grid-auto-columns: minmax(0, 1fr);
  grid-auto-flow: column;
  gap: 20px;
}

li {
  position: relative;
}

ol li {
  display: grid;
  gap: var(--s1);
  align-content: start;
  justify-items: center;
  min-height: 128px;
  padding: var(--s3) 6px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: var(--wood-3);
  font-size: var(--text-sm);
  line-height: 1.3;
  text-align: center;
}

ol li > :deep(svg:first-child) {
  margin-bottom: var(--s1);
  color: var(--mechanic);
}

ol strong {
  font-weight: 600;
}

ol span {
  color: var(--text-2);
  font-size: var(--text-xs);
}

ol .bone {
  border-color: var(--label-edge);
  background: var(--label);
  color: var(--ink);
}

ol .bone > :deep(svg:first-child) {
  color: var(--ink);
}

ol .bone span {
  color: var(--ink-2);
}

ol .maybe {
  border: 1px dashed var(--grain-strong);
  background: none;
}

.then {
  position: absolute;
  top: calc(50% - 8px);
  right: -19px;
  color: var(--text-3);
}

.draw {
  display: flex;
  gap: var(--s2);
  align-items: center;
  margin-top: var(--s3);
  font-size: var(--text-sm);
  font-weight: 600;
}

.certain {
  flex: none;
  color: var(--ok);
}

.ancient {
  margin-top: var(--s1);
  color: var(--text-2);
  font-size: var(--text-sm);
}

@container mechanic (max-width: 719px) {
  .paste {
    width: 100%;
  }

  .tiles {
    grid-template-columns: repeat(5, minmax(0, 1fr));
  }

  .bench,
  .columns,
  .single ul {
    grid-template-columns: minmax(0, 1fr);
  }

  ol {
    grid-auto-flow: row;
    gap: var(--s2);
  }

  ol li {
    grid-template-columns: 38px 1fr;
    column-gap: var(--s3);
    justify-items: start;
    min-height: 0;
    padding: var(--s2) var(--s3);
    text-align: left;
  }

  ol li > :deep(svg:first-child) {
    grid-row: 1 / 3;
    margin: 0;
  }

  .then {
    display: none;
  }
}
</style>
