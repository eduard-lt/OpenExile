<script setup lang="ts">
// Temple Console planner (roadmap part 4a). The player copies the board and the Room Cards
// in hand from the game by hand; plain rules rank where each card should go. Nothing is
// read from the game or the screen, and nothing is placed in the game. A guide teaches
// the temple and the rush to Atziri, step by step.
import { computed, reactive, ref, watch } from "vue";
import {
  bestSpots,
  cardName,
  HAND_PATHS,
  SACRIFICE_NAME,
  PATH_CARDS,
  emptyBoard,
  forms,
  isPath,
  place,
  shapeOf,
  isEdge,
  legalSpots,
  loadBoard,
  openTiles,
  planHand,
  roadTiles,
  roomStates,
  rushScore,
  saveBoard,
  tileName,
  type Board,
  type Card,
  type Options,
  type PathCard,
  type Tile,
  neighbours,
} from "../temple/board.ts";
import { CHAPTERS } from "../temple/guide.ts";
import {
  GOALS,
  ROOM,
  ROOMS,
  TO_CHECK,
  WINGS,
  ROMAN,
  findRoom,
  joinsText,
  tierTitle,
  upgradeText,
  type GoalId,
  type RoomId,
} from "../temple/rules.ts";
import Group from "../ui/Group.vue";
import Icon from "../ui/Icon.vue";
import PageHeader from "../ui/PageHeader.vue";
import Select from "../ui/Select.vue";
import Toggle from "../ui/Toggle.vue";
import RoomGuide from "./temple/RoomGuide.vue";
import PathGlyph from "./temple/PathGlyph.vue";
import RoomIcon from "./temple/RoomIcon.vue";
import TempleBoard from "./temple/TempleBoard.vue";
import TempleGuide from "./temple/TempleGuide.vue";

const STORE = "openexile.temple.v1";

type Marker = "look" | "entrance" | "door" | "architect" | "off" | "empty";
type Tool = Marker | RoomId | PathCard;

interface Saved {
  board: string;
  hand: Card[];
  goal: GoalId;
  tier4: boolean;
  arteries: boolean;
  guide: { open: boolean; chapter: number; step: number };
}

function restore(): Saved {
  const fresh: Saved = {
    board: saveBoard(emptyBoard()),
    hand: [],
    goal: "balanced",
    tier4: false,
    arteries: false,
    // The guide is open the first time, so new players start with the basics.
    guide: { open: true, chapter: 0, step: 0 },
  };
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) ?? "null") as Partial<Saved> | null;
    if (!saved) return fresh;
    const guide = saved.guide;
    return {
      board: saved.board ?? fresh.board,
      hand: (saved.hand ?? []).filter((card) => isPath(card) || card === "sacrifice" || ROOM.has(card as RoomId)),
      goal: GOALS.some((goal) => goal.id === saved.goal) ? saved.goal! : "balanced",
      tier4: !!saved.tier4,
      arteries: !!saved.arteries,
      guide:
        guide && CHAPTERS[guide.chapter]?.steps[guide.step]
          ? { open: !!guide.open, chapter: guide.chapter, step: guide.step }
          : { ...fresh.guide, open: !!guide?.open || !saved.board },
    };
  } catch {
    return fresh;
  }
}

const first = restore();
const board = ref<Board>(loadBoard(first.board));
const hand = ref<Card[]>(first.hand);
const options = reactive<Options>({ goal: first.goal, tier4: first.tier4, arteries: first.arteries });
const guide = reactive({ ...first.guide });
const tool = ref<Tool>("path");
const manualTier = ref(1);
/** The tile under the pointer, and the tile last clicked, whose details stay open. */
const hovered = ref<number | null>(null);
const pinned = ref<number | null>(null);
const picked = computed(() => hovered.value ?? pinned.value);
const note = ref("");
const lookup = ref("");

/** A name typed as the game shows it ("Chamber of Iron") picks that room to draw. */
const found = computed(() => findRoom(lookup.value));
watch(found, (hit) => {
  if (!hit) return;
  tool.value = hit.room.id;
  if (hit.room.upgrade.kind === "manual") manualTier.value = hit.tier;
});
const lookupText = computed(() => {
  const hit = found.value;
  if (!lookup.value.trim()) return "";
  if (lookup.value.trim().toLowerCase() === "sacrifice room") {
    return "Sacrifice Room is a card, not a room: add it under Your Room Cards. It removes a dead end anywhere in the temple to raise the Sacrificial Chamber's tier.";
  }
  if (!hit) return "No room has that name. Try the name on the card or in the room's tooltip.";
  const room = hit.room;
  const own =
    room.upgrade.kind === "manual"
      ? "Drawing it at that tier."
      : room.tiers.length > 1
        ? "Its tier on this board comes from its neighbours."
        : "";
  return `${room.tiers[hit.tier - 1]} is ${tierTitle(room, hit.tier)} (card: ${room.tiers[0]}). ${own}`;
});

watch(
  [board, hand, options, guide],
  () => {
    const saved: Saved = { board: saveBoard(board.value), hand: hand.value, ...options, guide: { ...guide } };
    localStorage.setItem(STORE, JSON.stringify(saved));
  },
  { deep: true },
);

const states = computed(() => roomStates(board.value, options));
const open = computed(() => new Set(openTiles(board.value)));
const road = computed(() => roadTiles(board.value));
const rush = computed(() => rushScore(board.value));
const plan = computed(() => (hand.value.length ? planHand(board.value, hand.value, { ...options }) : null));
/** Step number and card per tile. A tile freed by a Sacrifice Room and filled later shows the earlier step. */
const planAt = computed(() => {
  const at = new Map<number, { n: number; card: Card }>();
  (plan.value?.steps ?? []).forEach((step, n) => at.has(step.index) || at.set(step.index, { n: n + 1, card: step.card }));
  return at;
});
const hasEntrance = computed(() => board.value.tiles.some((tile) => tile.kind === "entrance"));
const broken = computed(() => [...states.value.values()].filter((state) => state.broken));
const goal = computed(() => GOALS.find((g) => g.id === options.goal)!);
const shows = computed(() => (guide.open ? CHAPTERS[guide.chapter]?.steps[guide.step]?.shows : undefined));

/** A line or two about the board as it stands, for the strip above it. */
const summary = computed(() => {
  const list = [...states.value.values()];
  return {
    rooms: list.length,
    high: list.filter((s) => s.tier >= 3).length,
    unpowered: list.filter((s) => s.unpowered).length,
    cut: list.filter((s) => s.cut).length,
  };
});

/** Cards in hand that the plan could not place. */
const unplaced = computed(() => {
  const left = hand.value.slice();
  for (const step of plan.value?.steps ?? []) {
    const k = left.findIndex((card) => forms(card).includes(step.card));
    if (k >= 0) left.splice(k, 1);
  }
  return plan.value ? left : [];
});

/** The one card to play now: always the first step of the plan, worked out again after each. */
const next = computed(() => plan.value?.steps[0] ?? null);

/** For a Sacrifice Room step: what goes, and what the Altar of Sacrifice becomes. */
const sacrificeInfo = computed(() => {
  const step = next.value;
  if (!step || step.card !== "sacrifice") return null;
  const tile = board.value.tiles[step.index];
  const victim = tile.kind === "room" ? (states.value.get(step.index)?.name ?? ROOM.get(tile.room)!.tiers[0]) : "Path";
  const altar = board.value.tiles.findIndex((t) => t.kind === "room" && t.room === "sacrificial");
  const room = ROOM.get("sacrificial")!;
  const tier = Math.min(room.tiers.length, (states.value.get(altar)?.tier ?? 1) + 1);
  return { victim, tier, name: room.tiers[tier - 1] };
});

/** The player played the card in the game: put it on the board, take it from the hand. */
function doNext() {
  const step = next.value;
  if (!step) return;
  board.value = place(board.value, step.index, step.card);
  const k = hand.value.findIndex((card) => forms(card).includes(step.card));
  if (k >= 0) hand.value = hand.value.filter((_, j) => j !== k);
  pinned.value = null;
}

/** What a planned tile touches, as the game shows it: rooms by name, earlier steps by number. */
function nextTo(n: number): string {
  const steps = plan.value?.steps ?? [];
  const names: string[] = [];
  let paths = 0;
  for (const j of neighbours(steps[n].index)) {
    const k = steps.findIndex((s, m) => m < n && s.index === j);
    const tile = board.value.tiles[j];
    if (k >= 0) names.push(`step ${k + 1}`);
    else if (tile.kind === "room") names.push(states.value.get(j)?.name ?? ROOM.get(tile.room)!.tiers[0]);
    else if (tile.kind === "entrance") names.push("the Entrance");
    else if (tile.kind === "architect") names.push("the Architect");
    else if (tile.kind === "path") paths++;
  }
  if (paths) names.push(paths === 1 ? "a Path" : `${paths} Paths`);
  if (!names.length) return "";
  return names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** Other good tiles for each distinct card in hand, against today's board. */
const perCard = computed(() => {
  const seen = new Set<Card>();
  return hand.value
    .filter((card) => !seen.has(card) && seen.add(card))
    .map((card) => ({ card, spots: bestSpots(board.value, card, options, 3) }));
});

const wings = WINGS.map((wing) => ({ ...wing, rooms: ROOMS.filter((room) => room.wing === wing.id) }));
const MARKERS: { id: Marker; name: string; help: string }[] = [
  { id: "look", name: "Look", help: "Click a tile to keep its details open, without changing it." },
  { id: "entrance", name: "Entrance", help: "Where you come in. Only one." },
  { id: "door", name: "Atziri's door", help: "The edge tile in front of Atziri's door." },
  { id: "architect", name: "Architect", help: "Where the Architect waits this run." },
  { id: "off", name: "Not on the board", help: "A tile your Console does not have." },
  { id: "empty", name: "Eraser", help: "Clears a tile." },
];

const manualRoom = computed(() => {
  const room = ROOM.get(tool.value as RoomId);
  return room?.upgrade.kind === "manual" ? room : null;
});

/** A click draws with the tool in hand (Look draws nothing), then keeps that tile's details open. */
function clickTile(i: number) {
  if (tool.value === "look") pinned.value = pinned.value === i ? null : i;
  else {
    setTile(i);
    pinned.value = i;
  }
}

function unpin() {
  pinned.value = null;
}

function setTile(i: number) {
  note.value = "";
  const t = tool.value;
  if (t === "look") return;
  if (t === "door") {
    if (!isEdge(i)) {
      note.value = "Atziri's door is in the wall: pick a tile on the edge of the board.";
      return;
    }
    board.value = { ...board.value, atziri: i };
    return;
  }
  const tiles = board.value.tiles.slice();
  const now = tiles[i];
  let next: Tile;
  if (t === "empty") next = { kind: "empty" };
  else if (isPath(t)) {
    const shape = shapeOf(t);
    next = now.kind === "path" && (now.shape ?? "cross") === shape ? { kind: "empty" } : shape === "cross" ? { kind: "path" } : { kind: "path", shape };
  } else if (t === "off") next = now.kind === t ? { kind: "empty" } : { kind: t };
  else if (t === "entrance" || t === "architect") {
    for (let k = 0; k < tiles.length; k++) if (tiles[k].kind === t) tiles[k] = { kind: "empty" };
    next = { kind: t };
  } else if (now.kind === "room" && now.room === t && !manualRoom.value) next = { kind: "empty" };
  else next = manualRoom.value ? { kind: "room", room: t, tier: manualTier.value } : { kind: "room", room: t };
  tiles[i] = next;
  board.value = { ...board.value, tiles };
}

function clearTile(i: number) {
  if (board.value.tiles[i].kind === "entrance") return;
  const tiles = board.value.tiles.slice();
  tiles[i] = { kind: "empty" };
  board.value = { ...board.value, tiles };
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
  let next = board.value;
  for (const step of plan.value.steps) next = place(next, step.index, step.card);
  board.value = next;
  hand.value = [];
}

/** Set a room's tier to what the game shows, or back to Auto (worked out by the planner). */
function setTier(i: number, value: string) {
  const tile = board.value.tiles[i];
  if (tile.kind !== "room") return;
  const tiles = board.value.tiles.slice();
  tiles[i] = value === "auto" ? { kind: "room", room: tile.room } : { kind: "room", room: tile.room, tier: Number(value) };
  board.value = { ...board.value, tiles };
}

function resetBoard() {
  board.value = emptyBoard();
  hand.value = [];
}

function goGuide(chapter: number, step: number) {
  guide.chapter = chapter;
  guide.step = step;
  guide.open = true;
}

function gain(value: number): string {
  return value >= 0.05 ? `+${value.toFixed(1)}` : value <= -0.05 ? value.toFixed(1) : "±0";
}

/** What the tile under the pointer holds, and for an empty tile, which cards in hand fit. */
const info = computed(() => {
  const i = picked.value;
  if (i === null) return null;
  const tile = board.value.tiles[i];
  const where = tileName(i);
  if (tile.kind === "room") {
    const room = ROOM.get(tile.room)!;
    const state = states.value.get(i);
    return {
      where,
      title: state?.name ?? room.tiers[0],
      sub: `${tierTitle(room, state?.tier ?? 1)}${state?.becomes ? `, becomes ${state.becomes}` : ""}${state?.tier !== 1 ? ` · card: ${room.tiers[0]}` : ""}`,
      room: room.id,
      index: i,
      fixed: !!state?.fixed,
      manual: room.upgrade.kind === "manual",
      tier: state?.tier ?? 1,
      top: room.tiers.length,
      lines: [`Joins: ${joinsText(room)}.`, upgradeText(room), room.needsPower ? `Generators in range: ${state?.power ?? 0}.` : ""].filter(Boolean),
      warn: state?.broken ?? (state?.cut ? "Not joined to the Entrance: nothing here can be reached." : state?.unpowered ? "No Generator in range." : ""),
      wing: room.wing,
    };
  }
  const kinds: Record<Exclude<Tile["kind"], "room">, string> = {
    empty: i === board.value.atziri ? "Empty, in front of Atziri's door" : "Empty",
    off: "Not part of the board",
    entrance: "Entrance",
    path: "Path",
    architect: "The Architect",
  };
  const fits =
    tile.kind === "empty" && open.value.has(i)
      ? [...new Set(hand.value)].filter((card) => legalSpots(board.value, card).includes(i)).map(cardName)
      : [];
  return {
    where,
    title: kinds[tile.kind],
    sub: tile.kind === "empty" ? (open.value.has(i) ? "A card can go here." : "Not next to the temple yet.") : "",
    lines: [
      ...(planAt.value.has(i) ? [`Step ${planAt.value.get(i)!.n} of the plan: ${cardName(planAt.value.get(i)!.card)} goes here.`] : []),
      ...(fits.length ? [`From your hand: ${fits.join(", ")}.`] : []),
    ],
    warn: "",
    wing: "",
    room: undefined as RoomId | undefined,
    index: i,
    fixed: false,
    manual: false,
    tier: 0,
    top: 0,
  };
});
</script>

<template>
  <div class="temple">
    <PageHeader title="Temple planner">
      Copy your Temple Console, add the Room Cards you hold, and see where each one does the most.
      New to the temple? The guide walks you through it, including the rush to Atziri.
      <template #actions>
        <button type="button" class="btn btn-sm" :aria-pressed="guide.open" @click="guide.open = !guide.open">
          <Icon name="book" /> {{ guide.open ? "Hide guide" : "Guide" }}
        </button>
        <button type="button" class="btn btn-sm" @click="resetBoard"><Icon name="trash" /> New board</button>
      </template>
    </PageHeader>

    <TempleGuide
      v-if="guide.open"
      :chapter="guide.chapter"
      :step="guide.step"
      @go="goGuide"
      @close="guide.open = false"
    />

    <div class="work">
      <div class="main-col">
      <section class="board-panel" :class="{ spot: shows === 'board' }" aria-labelledby="temple-board-title">
        <header class="strip">
          <h2 id="temple-board-title">Your Console</h2>
          <p v-if="options.goal === 'rush'" class="stats">
            <span v-if="rush.reached" class="ok">Atziri's door reached</span>
            <span v-else-if="rush.toGo > 0"><strong>{{ rush.toGo }}</strong> {{ rush.toGo === 1 ? "tile" : "tiles" }} to Atziri</span>
            <span v-else class="warning">No way through to Atziri</span>
            <span><strong>{{ rush.road }}</strong> on the road</span>
            <span>Architect {{ rush.architect ? "reached" : board.tiles.some((t) => t.kind === "architect") ? "not reached" : "not marked" }}</span>
          </p>
          <p v-else class="stats">
            <span><strong>{{ summary.rooms }}</strong> rooms</span>
            <span><strong>{{ summary.high }}</strong> at Tier 3 or more</span>
            <span v-if="summary.unpowered" class="warning"><strong>{{ summary.unpowered }}</strong> without power</span>
            <span v-if="summary.cut" class="warning"><strong>{{ summary.cut }}</strong> not joined</span>
          </p>
        </header>
        <div class="next" :class="{ idle: !next }" aria-live="polite">
          <template v-if="next">
            <p class="next-kicker">Your next move · {{ plan!.steps.length === 1 ? "last card" : `1 of ${plan!.steps.length}` }}</p>
            <p class="next-what">
              <PathGlyph v-if="isPath(next.card)" :shape="shapeOf(next.card)" class="next-icon" />
              <RoomIcon v-else :room="next.card === 'sacrifice' ? 'sacrificial' : next.card" :size="20" class="next-icon" />
              <span v-if="sacrificeInfo">
                Play <strong>Sacrifice Room</strong> on the <strong>{{ sacrificeInfo.victim }}</strong> marked
                <span class="doom-mark">✕</span> on the board.
              </span>
              <span v-else>
                Place <strong>{{ cardName(next.card) }}</strong> on the glowing tile<template v-if="next.card === 'path-ns'">, turned ╱</template
                ><template v-else-if="next.card === 'path-ew'">, turned ╲</template>.
              </span>
            </p>
            <p v-if="sacrificeInfo" class="next-why">
              It is removed, and your Altar of Sacrifice goes to Tier {{ sacrificeInfo.tier }} ({{ sacrificeInfo.name }}). The game
              lights the rooms it may take in green: this is the one you miss least.
            </p>
            <p v-else-if="nextTo(0)" class="next-why">Next to {{ nextTo(0) }}.</p>
            <p v-if="next.reasons[0] && !sacrificeInfo" class="next-why faint">{{ next.reasons.slice(0, 2).join(" ") }}</p>
            <div class="next-actions">
              <button type="button" class="btn btn-primary" @click="doNext"><Icon name="check" /> Done in the game, next card</button>
              <a class="btn btn-quiet btn-sm" href="#temple-plan">All steps</a>
            </div>
          </template>
          <p v-else-if="hand.length && plan && !plan.steps.length" class="warning">
            None of your cards fits this board yet. Check that the Entrance and the rooms match the game.
          </p>
          <p v-else-if="hand.length && unplaced.length" class="warning">
            No tile left for: {{ unplaced.map(cardName).join(", ") }}.
          </p>
          <p v-else class="faint">
            <strong>How it works:</strong> copy your Console (1, on the right), add the Room Cards you hold (2). This box then
            tells you which card to play next and lights its tile. Play it in the game, press Done, and it moves on.
          </p>
        </div>
        <div class="board-scroll">
          <TempleBoard
            :board="board"
            :states="states"
            :plan="planAt"
            :open="open"
            :road="road"
            :show-road="options.goal === 'rush'"
            :picked="picked"
            :pinned="pinned"
            :current="next?.index ?? null"
            @draw="clickTile"
            @clear="clearTile"
            @point="hovered = $event"
          />
        </div>
        <div class="info" :class="{ kept: pinned !== null && picked === pinned }" aria-live="polite" @keydown.esc="unpin">
          <template v-if="info">
            <p class="info-title">
              <span v-if="info.room" class="info-icon" :class="`wing-${info.wing}`"><RoomIcon :room="info.room" /></span>
              <strong>{{ info.title }}</strong> <span class="faint">{{ info.where }}</span>
              <button
                v-if="pinned !== null && picked === pinned"
                type="button"
                class="btn btn-quiet btn-sm unpin"
                title="Stop keeping this tile open"
                @click="unpin"
              >
                Kept open <Icon name="close" />
              </button>
            </p>
            <p v-if="info.sub" class="faint">{{ info.sub }}</p>
            <p v-for="line in info.lines" :key="line">{{ line }}</p>
            <p v-if="info.warn" class="warning">{{ info.warn }}</p>
            <label v-if="info.room && !info.manual && info.top > 1" class="tier-set">
              <span>Tier in the game</span>
              <select
                class="input input-sm"
                :value="info.fixed ? String(info.tier) : 'auto'"
                @change="setTier(info.index, ($event.target as HTMLSelectElement).value)"
              >
                <option value="auto">Auto (from neighbours)</option>
                <option v-for="t in Math.min(info.top, options.tier4 ? 4 : 3)" :key="t" :value="String(t)">{{ ROMAN[t - 1] }}, set by you</option>
              </select>
            </label>
            <p v-if="info.fixed" class="faint">Set by you: the planner uses this tier instead of its own rules.</p>
          </template>
          <p v-else class="faint">Point at a tile to see what it is, what it joins and what raises it. Click a tile to keep its details here, with the Look tool if you don't want to change it.</p>
        </div>
        <ul class="legend" aria-label="Legend">
          <li v-for="wing in WINGS" :key="wing.id" :title="wing.help">
            <span class="swatch" :class="`wing-${wing.id}`" aria-hidden="true" />{{ wing.name }}
          </li>
          <li><span class="key path" aria-hidden="true" />Path</li>
          <li><span class="key open" aria-hidden="true" />A card can go here</li>
          <li><span class="key planned" aria-hidden="true" />Plan</li>
          <li v-if="options.goal === 'rush'"><span class="key road" aria-hidden="true" />The road</li>
        </ul>
      </section>
          <Group title="3. Where to place them" id="temple-plan" :class="{ spot: shows === 'plan' }">
            <template #help>Place them in the game in this order. Each number on the board is a step; point at a step to light its tile. Ranked for: {{ goal.name }}.</template>
            <p v-if="!plan" class="faint small empty">Add your Room Cards and the plan shows up here.</p>
            <template v-else>
              <p v-if="!plan.steps.length" class="warning small">No legal tile for these cards. Check the Entrance and the board.</p>
              <ol class="plan">
                <li
                  v-for="(step, n) in plan.steps"
                  :key="n"
                  :class="{ lit: picked === step.index }"
                  @mouseenter="hovered = step.index"
                  @mouseleave="hovered = null"
                >
                  <span class="step-num">{{ n + 1 }}</span>
                  <div>
                    <div class="plan-head">
                      <PathGlyph v-if="isPath(step.card)" :shape="shapeOf(step.card)" class="plan-icon" />
                      <RoomIcon v-else :room="step.card === 'sacrifice' ? 'sacrificial' : step.card" :size="14" class="plan-icon" />
                      <strong>{{ cardName(step.card) }}</strong>
                      <span class="faint small">{{ tileName(step.index) }}</span>
                      <span class="score">{{ gain(step.gain) }}</span>
                    </div>
                    <p v-if="nextTo(n)" class="next-to small">Next to {{ nextTo(n) }}.</p>
                    <ul class="reasons small">
                      <li v-for="reason in step.reasons" :key="reason">{{ reason }}</li>
                    </ul>
                  </div>
                </li>
              </ol>
              <p v-if="unplaced.length" class="warning small">
                No legal tile after the others for: {{ unplaced.map(cardName).join(", ") }}.
                <template v-if="unplaced.includes('sacrifice')">
                  Sacrifice Room needs an Altar of Sacrifice on the board and a dead end (a room or Path joined to one tile only).
                </template>
              </p>
              <button type="button" class="btn btn-sm btn-primary" :disabled="!plan.steps.length" @click="applyPlan">
                <Icon name="check" /> I placed them: put them on the board
              </button>
              <details class="alts">
                <summary>Other good tiles for each card, one at a time</summary>
                <div v-for="entry in perCard" :key="entry.card" class="alt">
                  <strong>{{ cardName(entry.card) }}</strong>
                  <ol>
                    <li v-for="spot in entry.spots" :key="spot.index" class="small">
                      {{ tileName(spot.index) }} <span class="score">{{ gain(spot.gain) }}</span>:
                      {{ spot.reasons.join(" ") }}
                    </li>
                  </ol>
                </div>
              </details>
            </template>
          </Group>
      </div>

      <div class="side">
        <Group title="1. Copy the board" id="temple-mark">
          <template #help>Pick what to draw, then click tiles. Click again or right-click to clear.</template>
          <div class="wings">
            <div v-for="wing in wings" :key="wing.id" class="wing-row">
              <span class="wing-name"><span class="swatch" :class="`wing-${wing.id}`" aria-hidden="true" />{{ wing.name }}</span>
              <div class="chips" role="toolbar" :aria-label="`${wing.name} rooms`">
                <button
                  v-for="room in wing.rooms"
                  :key="room.id"
                  type="button"
                  class="chip"
                  :class="{ on: tool === room.id }"
                  :aria-pressed="tool === room.id"
                  :title="`${room.family}: ${room.tiers.join(', ')}`"
                  @click="tool = room.id"
                >
                  <RoomIcon :room="room.id" :size="14" />
                  {{ room.id === "other" ? "Other room" : room.tiers[0] }}
                </button>
              </div>
            </div>
            <div class="wing-row">
              <span class="wing-name">Board</span>
              <div class="chips" role="toolbar" aria-label="Paths and markers">
                <button
                  v-for="p in PATH_CARDS"
                  :key="p.card"
                  type="button"
                  class="chip"
                  :class="{ on: tool === p.card }"
                  :aria-pressed="tool === p.card"
                  @click="tool = p.card"
                >
                  <PathGlyph :shape="p.shape" /> {{ p.name }}
                </button>
                <button
                  v-for="marker in MARKERS"
                  :key="marker.id"
                  type="button"
                  class="chip"
                  :class="{ on: tool === marker.id }"
                  :aria-pressed="tool === marker.id"
                  :title="marker.help"
                  @click="tool = marker.id"
                >
                  {{ marker.name }}
                </button>
              </div>
            </div>
          </div>
          <label class="field">
            <span>Or type a name from the game, any tier</span>
            <input v-model="lookup" class="input" type="search" placeholder="Chamber of Iron" list="temple-names" />
          </label>
          <datalist id="temple-names">
            <template v-for="room in ROOMS" :key="room.id">
              <option v-for="name in room.tiers" :key="name" :value="name" />
            </template>
          </datalist>
          <p v-if="lookupText" class="small" :class="found || lookup.trim().toLowerCase() === 'sacrifice room' ? 'faint' : 'warning'">{{ lookupText }}</p>
          <label v-if="manualRoom" class="field">
            <span>{{ manualRoom.family }} tier (raised by {{ (manualRoom.upgrade as { how: string }).how }})</span>
            <Select :value="manualTier" @change="manualTier = Number(($event.target as HTMLSelectElement).value)">
              <option v-for="t in options.tier4 ? 4 : 3" :key="t" :value="t">Tier {{ t }}: {{ manualRoom.tiers[t - 1] }}</option>
            </Select>
          </label>
          <p v-if="note" class="warning small">{{ note }}</p>
          <p v-if="!hasEntrance" class="warning small">Mark the Entrance: cards can only join what is joined to it.</p>
          <p v-for="state in broken" :key="state.index" class="error small">
            {{ state.name }} ({{ tileName(state.index) }}): {{ state.broken }}
          </p>
        </Group>

        <Group title="2. Your Room Cards" id="temple-hand" :class="{ spot: shows === 'cards' || shows === 'goal' }">
          <template #help>Add each card you hold, by the name on the card.</template>
          <div class="chips add" role="toolbar" aria-label="Add a card">
            <button v-for="p in HAND_PATHS" :key="p.card" type="button" class="chip" @click="addCard(p.card)">
              <PathGlyph :shape="p.shape" /> {{ p.name }}
            </button>
            <button
              type="button"
              class="chip wing-arcane"
              title="Granted by the Sacrificial Chamber: removes a dead end of the temple to raise the Chamber's tier"
              @click="addCard('sacrifice')"
            >
              <RoomIcon room="sacrificial" :size="14" class="tinted" /> {{ SACRIFICE_NAME }}
            </button>
            <button
              v-for="room in ROOMS.filter((r) => r.id !== 'other')"
              :key="room.id"
              type="button"
              class="chip"
              :title="room.family"
              :class="`wing-${room.wing}`"
              @click="addCard(room.id)"
            >
              <RoomIcon :room="room.id" :size="14" class="tinted" />{{ room.tiers[0] }}
            </button>
          </div>
          <ul v-if="hand.length" class="hand" aria-label="Cards in hand">
            <li v-for="(card, k) in hand" :key="k">
              <PathGlyph v-if="isPath(card)" :shape="shapeOf(card)" />
              <RoomIcon v-else :room="card === 'sacrifice' ? 'sacrificial' : card" :size="14" />
              {{ cardName(card) }}
              <button type="button" class="btn btn-quiet btn-icon btn-sm" :aria-label="`Remove ${cardName(card)}`" @click="removeCard(k)">
                <Icon name="close" :size="12" />
              </button>
            </li>
          </ul>
          <p v-else class="faint small empty">No cards yet. Add the ones on the left of your Console.</p>

          <fieldset class="goals">
            <legend>Goal</legend>
            <label v-for="g in GOALS" :key="g.id" class="goal" :class="{ on: options.goal === g.id }">
              <input v-model="options.goal" type="radio" name="temple-goal" :value="g.id" />
              <span>
                <strong>{{ g.name }}</strong>
                <span class="faint small">{{ g.help }}</span>
              </span>
            </label>
          </fieldset>
          <div class="toggles">
            <Toggle :checked="options.tier4" label="Tier 4 rooms (Temple Atlas: Transcendent Progress)" @change="options.tier4 = $event" />
            <Toggle :checked="options.arteries" label="Efficient Arteries (Temple Atlas)" @change="options.arteries = $event" />
          </div>
        </Group>

      </div>
    </div>

    <Group title="Room guide" id="temple-rooms" :class="{ spot: shows === 'rooms' }">
      <template #help>What each Room Card is, what it may be placed next to, and what raises its tier. The planner uses exactly these rules.</template>
      <RoomGuide />
    </Group>

    <Group id="temple-rules">
      <details class="rules">
        <summary>Rules to check in the game ({{ TO_CHECK.length }})</summary>
        <p class="faint small">
          Gathered from guides, a community planner and the patch notes up to 0.5; PoE2 1.0 may
          have changed some. If one is wrong, tell us: each is a one-line fix.
        </p>
        <ul class="small">
          <li v-for="rule in TO_CHECK" :key="rule">{{ rule }}</li>
        </ul>
        <p class="faint small">
          Not planned yet: which rooms the temple removes when it destabilises (the game picks at
          random), Medallions, and reward rooms (mark them as "Other room").
        </p>
      </details>
    </Group>
  </div>
</template>

<style scoped>
.temple {
  container: temple / inline-size;
  /* Wing colours: only on the temple board, its legend and lists (see DESIGN.md). */
  --wing-barracks: #7f9bb8;
  --wing-forge: #c28752;
  --wing-flesh: #c47b8c;
  --wing-arcane: #9c87cf;
  --wing-power: #67aba1;
  --wing-special: #a99f8c;
  --wing-path: var(--grain-strong);
}
.work {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--s4);
  align-items: start;
  margin-bottom: var(--s4);
}
@container temple (min-width: 980px) {
  .work {
    grid-template-columns: auto minmax(340px, 1fr);
  }
}
.next {
  display: grid;
  gap: var(--s1);
  padding: var(--s3);
  border: 1px solid var(--label-edge);
  border-radius: var(--radius-sm);
  background: color-mix(in srgb, var(--label) 8%, var(--wood-1));
}
.next.idle {
  border-color: var(--grain);
  background: var(--wood-1);
}
.next p {
  margin: 0;
}
.next-kicker {
  color: var(--text-faint, var(--text));
  font-size: 11px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.next-what {
  display: flex;
  align-items: center;
  gap: var(--s2);
  font-size: 16px;
}
.next-icon {
  flex: none;
}
.doom-mark {
  color: var(--avoid);
  font-weight: 700;
}
.next-actions {
  display: flex;
  align-items: center;
  gap: var(--s2);
  margin-top: var(--s1);
}
.main-col {
  display: grid;
  gap: var(--s4);
  min-width: 0;
}
.plan li.lit .step-num {
  outline: 2px solid var(--brass);
}
.next-to {
  margin: 2px 0 0;
  color: var(--text);
}
.board-panel {
  display: grid;
  gap: var(--s3);
  padding: var(--s4);
  border: 1px solid var(--grain);
  border-radius: var(--radius);
  background: var(--wood-2);
}
.spot {
  outline: 2px solid var(--label-edge);
  outline-offset: 2px;
  transition: outline-color var(--medium) var(--ease);
}
.strip {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--s2) var(--s4);
}
.strip h2 {
  margin: 0;
  font-size: var(--text-lg);
  font-weight: 600;
}
.stats {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s1) var(--s4);
  margin: 0;
  font-size: var(--text-sm);
  color: var(--text-2);
}
.stats strong {
  color: var(--text);
}
.board-scroll {
  overflow-x: auto;
  padding: var(--s5) var(--s5) var(--s4);
  display: flex;
  justify-content: center;
}
.info {
  min-height: 74px;
  padding: var(--s2) var(--s3);
  border-radius: var(--radius-sm);
  background: var(--wood-1);
  font-size: var(--text-sm);
}
.info p {
  margin: 0;
}
.info p + p {
  margin-top: 2px;
}
.info-icon {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: var(--radius-sm);
  background: color-mix(in srgb, var(--wing) 30%, var(--wood-2));
  border: 1px solid color-mix(in srgb, var(--wing) 75%, var(--wood-2));
}
.tinted {
  color: var(--wing);
}
.plan-icon {
  align-self: center;
}
.tier-set {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--s2);
  margin-top: var(--s2);
  color: var(--text-2);
}
.tier-set .input {
  width: auto;
  height: 28px;
}
.unpin {
  margin-left: auto;
}
.info-title {
  display: flex;
  align-items: center;
  gap: var(--s2);
}
.legend {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s1) var(--s3);
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: var(--text-xs);
  color: var(--text-2);
}
.legend li {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.swatch {
  flex: none;
  display: inline-block;
  width: 9px;
  height: 9px;
  border-radius: 2px;
  transform: rotate(45deg);
  background: var(--wing, var(--text-3));
}
.key {
  display: inline-block;
  width: 12px;
  height: 12px;
  border-radius: 2px;
  transform: rotate(45deg);
  border: 1px solid var(--grain-strong);
  background: var(--wood-1);
}
.key.path {
  background:
    linear-gradient(90deg, transparent 36%, var(--text-3) 36%, var(--text-3) 64%, transparent 64%),
    linear-gradient(0deg, transparent 36%, var(--text-3) 36%, var(--text-3) 64%, transparent 64%),
    var(--wood-3);
}
.key.open {
  border-style: dashed;
  border-color: var(--text-3);
}
.key.planned {
  background: var(--label);
  border-color: var(--label-edge);
}
.key.road {
  background: var(--wood-3);
}
.wing-barracks {
  --wing: var(--wing-barracks);
}
.wing-forge {
  --wing: var(--wing-forge);
}
.wing-flesh {
  --wing: var(--wing-flesh);
}
.wing-arcane {
  --wing: var(--wing-arcane);
}
.wing-power {
  --wing: var(--wing-power);
}
.wing-special {
  --wing: var(--wing-special);
}
.wing-path {
  --wing: var(--wing-path);
}
.side {
  min-width: 0;
}
.wings {
  display: grid;
  gap: var(--s2);
  margin-bottom: var(--s2);
}
.wing-row {
  display: grid;
  grid-template-columns: 88px 1fr;
  gap: var(--s2);
  align-items: start;
}
.wing-name {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding-top: 4px;
  font-size: var(--text-xs);
  font-weight: 600;
  color: var(--text-2);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s1);
}
.chips.add {
  margin-bottom: var(--s3);
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 26px;
  padding: 2px var(--s2);
  border: 1px solid var(--grain-strong);
  border-radius: var(--radius-sm);
  background: var(--wood-3);
  color: var(--text);
  font: inherit;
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
.field .input {
  width: min(100%, 320px);
}
.field {
  display: grid;
  justify-items: start;
  gap: var(--s1);
  margin: var(--s2) 0;
  font-size: var(--text-sm);
  color: var(--text-2);
}
.hand {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s1);
  margin: 0 0 var(--s4);
  padding: 0;
  list-style: none;
}
.hand li {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 2px 2px var(--s2);
  border: 1px solid var(--label-edge);
  border-radius: var(--radius-sm);
  background: var(--label);
  color: var(--ink);
  font-size: var(--text-sm);
}
.hand .btn {
  color: var(--ink-2);
}
.empty {
  margin: 0 0 var(--s4);
}
.goals {
  display: grid;
  gap: var(--s1);
  margin: 0 0 var(--s3);
  padding: 0;
  border: 0;
}
.goals legend {
  margin-bottom: var(--s1);
  padding: 0;
  font-size: var(--text-sm);
  font-weight: 600;
}
.goal {
  display: flex;
  gap: var(--s2);
  align-items: flex-start;
  padding: var(--s2);
  border: 1px solid var(--grain);
  border-radius: var(--radius-sm);
  cursor: pointer;
}
.goal:hover {
  background: var(--wood-3);
}
.goal.on {
  border-color: var(--label-edge);
  background: var(--wood-3);
}
.goal input {
  margin-top: 3px;
  accent-color: var(--label);
}
.goal strong {
  display: block;
  font-size: var(--text-sm);
}
.goal .faint {
  display: block;
}
.toggles {
  display: grid;
  gap: var(--s2);
}
.plan {
  display: grid;
  gap: var(--s3);
  margin: 0 0 var(--s3);
  padding: 0;
  list-style: none;
}
.plan > li {
  display: grid;
  grid-template-columns: 22px 1fr;
  gap: var(--s2);
}
.step-num {
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--label);
  color: var(--ink);
  font-size: var(--text-xs);
  font-weight: 700;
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
  margin: 2px 0 0;
  padding-left: var(--s4);
  color: var(--text-2);
}
.alts {
  margin-top: var(--s3);
}
.alts summary,
.rules summary {
  cursor: pointer;
  color: var(--text-2);
  font-size: var(--text-sm);
}
.rules summary {
  font-size: var(--text-md);
  font-weight: 600;
  color: var(--text);
}
.alt {
  margin-top: var(--s2);
}
.alt ol {
  margin: var(--s1) 0 0;
  padding-left: var(--s5);
  color: var(--text-2);
}
.rules ul {
  margin: var(--s2) 0;
  padding-left: var(--s4);
  color: var(--text-2);
}
.rules li + li {
  margin-top: var(--s1);
}
.faint {
  color: var(--text-3);
}
.small {
  font-size: var(--text-sm);
}
.ok {
  color: var(--ok);
}
.warning {
  color: var(--warn);
  margin: var(--s1) 0;
}
.error {
  color: var(--avoid);
  margin: var(--s1) 0;
}
</style>
