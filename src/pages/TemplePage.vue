<script setup lang="ts">
// Temple Console planner (roadmap part 4a). The player copies the board and the Room Cards
// in hand from the game by hand; plain rules rank where each card should go. Nothing is
// read from the game or the screen, and nothing is placed in the game.
import { computed, reactive, ref, watch } from "vue";
import {
  bestSpots,
  cardName,
  emptyBoard,
  loadBoard,
  openTiles,
  planHand,
  roomStates,
  saveBoard,
  tileName,
  type Board,
  type Card,
  type Options,
  type Tile,
} from "../temple/board.ts";
import { GOALS, ROOM, ROOMS, SIZE, TO_CHECK, type GoalId, type RoomId } from "../temple/rules.ts";
import Group from "../ui/Group.vue";
import Icon from "../ui/Icon.vue";
import PageHeader from "../ui/PageHeader.vue";
import Select from "../ui/Select.vue";
import Toggle from "../ui/Toggle.vue";

const STORE = "openexile.temple.v1";

const SHORT: Record<RoomId, string> = {
  garrison: "Gar",
  commander: "Cmd",
  armoury: "Arm",
  generator: "Gen",
  synthflesh: "Lab",
  surgeon: "Srg",
  golem: "Glm",
  smithy: "Smi",
  alchemy: "Alc",
  thaumaturge: "Thm",
  corruption: "Cor",
  sacrificial: "Sac",
  spymaster: "Spy",
  other: "•",
};

type Tool = "path" | "entrance" | "off" | "empty" | RoomId;

interface Saved {
  board: string;
  hand: Card[];
  goal: GoalId;
  tier4: boolean;
  arteries: boolean;
}

function restore(): Saved {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) ?? "null") as Partial<Saved> | null;
    return {
      board: saved?.board ?? saveBoard(emptyBoard()),
      hand: (saved?.hand ?? []).filter((card) => card === "path" || ROOM.has(card as RoomId)),
      goal: GOALS.some((goal) => goal.id === saved?.goal) ? saved!.goal! : "balanced",
      tier4: !!saved?.tier4,
      arteries: !!saved?.arteries,
    };
  } catch {
    return { board: saveBoard(emptyBoard()), hand: [], goal: "balanced", tier4: false, arteries: false };
  }
}

const first = restore();
const board = ref<Board>(loadBoard(first.board));
const hand = ref<Card[]>(first.hand);
const options = reactive<Options>({ goal: first.goal, tier4: first.tier4, arteries: first.arteries });
const tool = ref<Tool>("path");
const manualTier = ref(1);
const picked = ref<number | null>(null);

watch(
  [board, hand, options],
  () => {
    const saved: Saved = { board: saveBoard(board.value), hand: hand.value, ...options };
    localStorage.setItem(STORE, JSON.stringify(saved));
  },
  { deep: true },
);

const states = computed(() => roomStates(board.value, options));
const open = computed(() => new Set(openTiles(board.value)));
const plan = computed(() => (hand.value.length ? planHand(board.value, hand.value, { ...options }) : null));
const planAt = computed(() => new Map((plan.value?.steps ?? []).map((step, n) => [step.index, { n: n + 1, step }])));
const hasEntrance = computed(() => board.value.tiles.some((tile) => tile.kind === "entrance"));
const broken = computed(() => [...states.value.values()].filter((state) => state.broken));

/** Other good tiles for each distinct card in hand, against today's board. */
const perCard = computed(() => {
  const seen = new Set<Card>();
  return hand.value
    .filter((card) => !seen.has(card) && seen.add(card))
    .map((card) => ({ card, spots: bestSpots(board.value, card, options, 3) }));
});

const palette = computed(() => [
  { id: "path" as Tool, name: "Path" },
  ...ROOMS.map((room) => ({ id: room.id as Tool, name: room.id === "other" ? "Other room" : room.tiers[0] })),
]);
const manualRoom = computed(() => {
  const room = ROOM.get(tool.value as RoomId);
  return room?.upgrade.kind === "manual" ? room : null;
});

function setTile(i: number) {
  const tiles = board.value.tiles.slice();
  const now = tiles[i];
  let next: Tile;
  const t = tool.value;
  if (t === "empty") next = { kind: "empty" };
  else if (t === "path" || t === "off") next = now.kind === t ? { kind: "empty" } : { kind: t };
  else if (t === "entrance") {
    for (let k = 0; k < tiles.length; k++) if (tiles[k].kind === "entrance") tiles[k] = { kind: "empty" };
    next = { kind: "entrance" };
  } else if (now.kind === "room" && now.room === t && !manualRoom.value) next = { kind: "empty" };
  else next = manualRoom.value ? { kind: "room", room: t, tier: manualTier.value } : { kind: "room", room: t };
  tiles[i] = next;
  board.value = { tiles };
}

function clearTile(i: number) {
  if (board.value.tiles[i].kind === "entrance") return;
  const tiles = board.value.tiles.slice();
  tiles[i] = { kind: "empty" };
  board.value = { tiles };
}

function addCard(card: Card) {
  hand.value = [...hand.value, card];
}
function removeCard(k: number) {
  hand.value = hand.value.filter((_, j) => j !== k);
}

/** Put the planned cards on the board, after the player placed them in the game. */
function applyPlan() {
  if (!plan.value) return;
  const tiles = board.value.tiles.slice();
  for (const step of plan.value.steps) {
    tiles[step.index] = step.card === "path" ? { kind: "path" } : { kind: "room", room: step.card };
  }
  board.value = { tiles };
  hand.value = [];
}

function resetBoard() {
  board.value = emptyBoard();
  hand.value = [];
}

function label(i: number): string {
  const tile = board.value.tiles[i];
  const where = tileName(i);
  switch (tile.kind) {
    case "empty":
      return `${where}: empty`;
    case "off":
      return `${where}: not part of the board`;
    case "entrance":
      return `${where}: Entrance`;
    case "path":
      return `${where}: Path`;
    case "room": {
      const state = states.value.get(i);
      const room = ROOM.get(tile.room)!;
      return `${where}: ${state?.name ?? room.family}, ${room.family} Tier ${state?.tier ?? 1}`;
    }
  }
}

function short(i: number): string {
  const tile = board.value.tiles[i];
  if (tile.kind === "room") return SHORT[tile.room];
  if (tile.kind === "entrance") return "In";
  return "";
}

function stepText(card: Card): string {
  return cardName(card);
}
function gain(value: number): string {
  return value >= 0.05 ? `+${value.toFixed(1)}` : value <= -0.05 ? value.toFixed(1) : "±0";
}
</script>

<template>
  <PageHeader title="Temple planner">
    Copy your Temple Console here, add the Room Cards you hold, and see where each card does the
    most. Plain rules, no AI, nothing read from the game. Room rules change between patches: check
    the list at the bottom in the game.
    <template #actions>
      <button type="button" class="btn btn-sm" @click="resetBoard">
        <Icon name="trash" /> New board
      </button>
    </template>
  </PageHeader>

  <div class="layout">
    <div class="board-wrap">
      <div class="diamond" :style="{ '--n': SIZE }" role="grid" aria-label="Temple Console board">
        <button
          v-for="(tile, i) in board.tiles"
          :key="i"
          type="button"
          class="tile"
          :class="[
            tile.kind,
            tile.kind === 'room' ? `room-${tile.room}` : '',
            {
              open: tile.kind === 'empty' && open.has(i),
              broken: states.get(i)?.broken,
              planned: planAt.has(i),
              picked: picked === i,
            },
          ]"
          :aria-label="label(i)"
          :title="label(i)"
          @click="setTile(i)"
          @contextmenu.prevent="clearTile(i)"
          @focus="picked = i"
          @mouseenter="picked = i"
        >
          <span class="tile-face">
            <template v-if="planAt.has(i)">
              <span class="step">{{ planAt.get(i)!.n }}</span>
              <span class="ghost">{{ planAt.get(i)!.step.card === "path" ? "Path" : SHORT[planAt.get(i)!.step.card as RoomId] }}</span>
            </template>
            <template v-else>
              <span class="abbr">{{ short(i) }}</span>
              <span v-if="states.get(i)" class="tier">{{ states.get(i)!.tier }}</span>
            </template>
          </span>
        </button>
      </div>
      <p class="faint small hover-line" aria-live="polite">
        {{ picked !== null ? label(picked) : "Point at a tile to see what it holds." }}
      </p>
    </div>

    <div class="side">
      <Group title="1. Copy the board" id="temple-mark">
        <template #help>
          Pick what to draw, then click tiles. Click again to clear, or right-click. The top of the
          diamond here is the top of the Console in the game.
        </template>
        <div class="palette" role="toolbar" aria-label="What to draw">
          <button
            v-for="item in palette"
            :key="item.id"
            type="button"
            class="chip"
            :class="{ on: tool === item.id }"
            :aria-pressed="tool === item.id"
            @click="tool = item.id"
          >
            {{ item.name }}
          </button>
          <button type="button" class="chip" :class="{ on: tool === 'entrance' }" :aria-pressed="tool === 'entrance'" @click="tool = 'entrance'">
            Entrance
          </button>
          <button type="button" class="chip" :class="{ on: tool === 'off' }" :aria-pressed="tool === 'off'" @click="tool = 'off'">
            Not on the board
          </button>
          <button type="button" class="chip" :class="{ on: tool === 'empty' }" :aria-pressed="tool === 'empty'" @click="tool = 'empty'">
            Clear
          </button>
        </div>
        <label v-if="manualRoom" class="field">
          <span>{{ manualRoom.family }} tier (raised by {{ (manualRoom.upgrade as { how: string }).how }})</span>
          <Select :value="manualTier" @change="manualTier = Number(($event.target as HTMLSelectElement).value)">
            <option v-for="t in options.tier4 ? 4 : 3" :key="t" :value="t">Tier {{ t }}: {{ manualRoom.tiers[t - 1] }}</option>
          </Select>
        </label>
        <p v-if="!hasEntrance" class="warn small">Mark the Entrance: cards can only join what is joined to it.</p>
        <p v-for="state in broken" :key="state.index" class="warn small">
          {{ state.name }} ({{ tileName(state.index) }}): {{ state.broken }}
        </p>
      </Group>

      <Group title="2. Your Room Cards" id="temple-hand">
        <template #help>Add each card you hold. The names are the ones on the cards.</template>
        <div class="palette" role="toolbar" aria-label="Add a card">
          <button
            v-for="item in palette.filter((p) => p.id !== 'other')"
            :key="item.id"
            type="button"
            class="chip"
            @click="addCard(item.id as Card)"
          >
            <Icon name="plus" :size="12" /> {{ item.name }}
          </button>
        </div>
        <ul v-if="hand.length" class="hand">
          <li v-for="(card, k) in hand" :key="k">
            {{ stepText(card) }}
            <button type="button" class="btn btn-quiet btn-icon" :aria-label="`Remove ${stepText(card)}`" @click="removeCard(k)">
              <Icon name="close" :size="12" />
            </button>
          </li>
        </ul>
        <div class="goal">
          <label class="field">
            <span>Goal</span>
            <Select :value="options.goal" @change="options.goal = ($event.target as HTMLSelectElement).value as GoalId">
              <option v-for="goal in GOALS" :key="goal.id" :value="goal.id">{{ goal.name }}</option>
            </Select>
          </label>
          <p class="faint small">{{ GOALS.find((g) => g.id === options.goal)?.help }}</p>
          <Toggle :checked="options.tier4" label="Tier 4 rooms (Temple Atlas: Transcendent Progress)" @change="options.tier4 = $event" />
          <Toggle :checked="options.arteries" label="Efficient Arteries (Temple Atlas)" @change="options.arteries = $event" />
        </div>
      </Group>

      <Group v-if="plan" title="3. Where to place them" id="temple-plan">
        <template #help>
          Place them in this order. The numbers on the board show the tiles. Ranked for
          {{ GOALS.find((g) => g.id === options.goal)?.name.toLowerCase() }}.
        </template>
        <p v-if="!plan.steps.length" class="warn small">No legal tile for these cards. Check the Entrance and the board.</p>
        <ol class="plan">
          <li v-for="(step, n) in plan.steps" :key="n">
            <div class="plan-head">
              <strong>{{ stepText(step.card) }}</strong>
              <span class="faint small">{{ tileName(step.index) }}</span>
              <span class="score">{{ gain(step.gain) }}</span>
            </div>
            <ul class="reasons small">
              <li v-for="reason in step.reasons" :key="reason">{{ reason }}</li>
            </ul>
          </li>
        </ol>
        <p v-if="plan.steps.length < hand.length" class="warn small">
          {{ hand.length - plan.steps.length }} card(s) have no legal tile after the others.
        </p>
        <p>
          <button type="button" class="btn btn-sm btn-primary" :disabled="!plan.steps.length" @click="applyPlan">
            <Icon name="check" /> I placed them: put them on the board
          </button>
        </p>
        <details class="alts">
          <summary>Other good tiles for each card, one at a time</summary>
          <div v-for="entry in perCard" :key="entry.card" class="alt">
            <strong>{{ stepText(entry.card) }}</strong>
            <ol>
              <li v-for="spot in entry.spots" :key="spot.index" class="small">
                {{ tileName(spot.index) }} <span class="score">{{ gain(spot.gain) }}</span>:
                {{ spot.reasons.join(" ") }}
              </li>
            </ol>
          </div>
        </details>
      </Group>
    </div>
  </div>

  <Group title="Rules to check in the game" id="temple-rules">
    <template #help>
      Gathered from guides and the patch notes in December 2026; they disagree in places. If one is
      wrong, tell us and it is a one-line fix.
    </template>
    <ul class="limits small">
      <li v-for="rule in TO_CHECK" :key="rule">{{ rule }}</li>
    </ul>
    <p class="faint small">
      Not planned yet: which rooms the temple removes when it destabilises (the game picks at
      random; rooms that would cut the temple apart become Paths), Medallions, vaults and reward
      rooms (mark them as "Other room").
    </p>
  </Group>
</template>

<style scoped>
.layout {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s5);
  align-items: flex-start;
  margin-bottom: var(--s4);
}
.board-wrap {
  flex: 0 0 auto;
  display: grid;
  justify-items: center;
  gap: 90px;
  /* A 9 x 9 diamond of 40 px tiles is about 530 px across once turned. */
  padding: 80px 80px var(--s4);
}
.diamond {
  --tile: 40px;
  display: grid;
  grid-template-columns: repeat(var(--n), var(--tile));
  grid-template-rows: repeat(var(--n), var(--tile));
  gap: 2px;
  transform: rotate(45deg);
}
.tile {
  position: relative;
  padding: 0;
  border: 1px solid var(--grain);
  border-radius: 3px;
  background: var(--wood-2);
  color: var(--text);
  cursor: pointer;
}
.tile:hover,
.tile.picked {
  border-color: var(--brass);
}
.tile:focus-visible {
  outline: 2px solid var(--brass);
  outline-offset: 1px;
}
.tile-face {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  transform: rotate(-45deg);
  font-size: var(--text-xs);
  line-height: 1;
}
.tile.off {
  background: transparent;
  border-style: dashed;
  border-color: var(--wood-3);
}
.tile.open {
  background: var(--ok-fill);
}
.tile.path {
  background: var(--brass-soft);
  border-color: var(--brass);
}
.tile.entrance {
  background: var(--brass);
  color: var(--ink);
  font-weight: 600;
}
.tile.room {
  background: var(--label);
  border-color: var(--label-edge);
  color: var(--ink);
  font-weight: 600;
}
.tile.broken {
  background: var(--avoid-fill);
  border-color: var(--avoid-edge);
  color: var(--avoid);
}
.tile.planned {
  background: var(--wood-3);
  border: 2px dashed var(--brass);
}
.tier {
  position: absolute;
  right: 4px;
  bottom: 2px;
  font-size: 10px;
  color: var(--ink-2);
}
.step {
  position: absolute;
  top: 2px;
  left: 4px;
  font-size: 10px;
  color: var(--brass);
  font-weight: 700;
}
.ghost {
  color: var(--brass);
}
.hover-line {
  margin: 0;
  min-height: 1.4em;
}
.side {
  flex: 1 1 340px;
  min-width: 0;
}
.palette {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s1);
  margin-bottom: var(--s3);
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: var(--s1);
  padding: 3px var(--s2);
  border: 1px solid var(--grain-strong);
  border-radius: var(--radius-sm);
  background: var(--wood-3);
  color: var(--text);
  font-size: var(--text-sm);
  cursor: pointer;
}
.chip:hover {
  background: var(--wood-4);
}
.chip.on {
  background: var(--label);
  border-color: var(--label-edge);
  color: var(--ink);
}
.field {
  display: grid;
  justify-items: start;
  gap: var(--s1);
  margin-bottom: var(--s3);
  font-size: var(--text-sm);
  color: var(--text-2);
}
.hand {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s1);
  margin: 0 0 var(--s3);
  padding: 0;
  list-style: none;
}
.hand li {
  display: inline-flex;
  align-items: center;
  gap: var(--s1);
  padding: 2px 2px 2px var(--s2);
  border-radius: var(--radius-sm);
  background: var(--label);
  color: var(--ink);
  font-size: var(--text-sm);
}
.hand .btn {
  color: var(--ink-2);
}
.goal {
  display: grid;
  gap: var(--s2);
  margin-bottom: var(--s3);
}
.goal p {
  margin: 0;
}
.plan {
  margin: 0 0 var(--s3);
  padding-left: var(--s5);
}
.plan > li + li {
  margin-top: var(--s3);
}
.plan-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--s2);
}
.score {
  color: var(--ok);
  font-variant-numeric: tabular-nums;
}
.reasons {
  margin: var(--s1) 0 0;
  padding-left: var(--s4);
  color: var(--text-2);
}
.alts summary {
  cursor: pointer;
  color: var(--text-2);
  font-size: var(--text-sm);
}
.alt {
  margin-top: var(--s2);
}
.alt ol {
  margin: var(--s1) 0 0;
  padding-left: var(--s5);
  color: var(--text-2);
}
.warn {
  color: var(--warn);
  margin: var(--s1) 0;
}
.small {
  font-size: var(--text-sm);
}
.limits {
  margin: 0 0 var(--s3);
  padding-left: var(--s4);
  color: var(--text-2);
}
.limits li + li {
  margin-top: var(--s1);
}
</style>
