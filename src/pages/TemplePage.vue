<script setup lang="ts">
// Temple Console planner (roadmap part 4a). The check key with the Temple Console open fills
// in the board, the Room Cards and the Medallions (src/temple/import.ts); the player can
// also copy them by hand. Plain rules rank where each card should go. Nothing is placed in
// the game. A guide teaches
// the temple and the rush to Atziri, step by step. Shown as the tool of the Temple tab
// (src/mechanics/MechanicPage.vue).
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch, toRaw } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import {
  bestSpots,
  cardName,
  poweredPaths,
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
  GENERATOR_RANGE,
  roomModifier,
  GARRISON_TURNS,
  joinsText,
  tierTitle,
  upgradeText,
  type GoalId,
  type RoomId,
} from "../temple/rules.ts";
import { CAPACITY, MEDALLIONS, useOnRoom, roomTargetError, type Drop, type Medal } from "../temple/medallions.ts";
import { medallionAdvice, type Advice } from "../temple/advice.ts";
import Group from "../ui/Group.vue";
import Icon from "../ui/Icon.vue";
import Keys from "../ui/Keys.vue";

import Toggle from "../ui/Toggle.vue";
import RoomGuide from "./temple/RoomGuide.vue";
import PathGlyph from "./temple/PathGlyph.vue";
import RoomIcon from "./temple/RoomIcon.vue";
import TempleBoard from "./temple/TempleBoard.vue";
import TempleGuide from "./temple/TempleGuide.vue";

import { chooseOffer, hasRoyal, newConsole, placeReward, rankTargets, remaining } from "../temple/architect.ts";
import { importReading, isReading, type Imported } from "../temple/import.ts";
import { restorePlanner, STORE, type Saved } from "../temple/saved.ts";

const props = defineProps<{ /** The check key, as stored; empty when the player set none. */ checkKey: string }>();

type Marker = "look" | "entrance" | "door" | "architect" | "off" | "empty";
type Tool = Marker | RoomId | PathCard;

const first = restorePlanner();
const board = ref<Board>(loadBoard(first.board));
const hand = ref<Card[]>(first.hand);
const options = reactive<Options>({ goal: first.goal, tier4: first.tier4, arteries: first.arteries });
const guide = reactive({ ...first.guide });
const tool = ref<Tool>("path");
const manualTier = ref(1);
/** The tile under the pointer, and the tile last clicked, whose details stay open. */
const hovered = ref<number | null>(null);
const pinned = ref<number | null>(null);
const picked = computed(() => pinned.value ?? hovered.value);
const note = ref("");
const lookup = ref("");

const selectedCard = ref<number | null>(null);
const selected = computed(() => selectedCard.value === null ? undefined : hand.value[selectedCard.value]);
const mode = ref<"copy" | "hand" | "architect">("copy");
const architect = ref(first.architect);
const offer = computed(() => architect.value.offers[architect.value.selected]);
const left = computed(() => remaining(architect.value));
const special = ROOMS.filter(r => r.restricted);
const ranked = computed(() => left.value > 0 ? rankTargets(board.value, offer.value) : []);
const target = ref<number | null>(null);
const pendingReward = computed(() => {
  const i = pinned.value ?? architect.value.offers.find(o => o.room === "royal" && o.placed !== undefined)?.placed;
  if (i === undefined) return;
  const tile = board.value.tiles[i];
  if (tile.kind !== "room" || !ROOM.get(tile.room)?.restricted || !states.value.get(i)?.cut) return;
  const tiles = board.value.tiles.slice();
  tiles[i] = { kind:"empty" };
  return rankTargets({ ...board.value, tiles }, { room:tile.room, targets:[i] })[0];
});
const recommendation = computed(() => ranked.value.find(t => t.index === target.value) ?? ranked.value[0]);
const copyingRewards = ref(false);
function selectOffer(k: number, room: string) {
  closeMedal();
  architect.value = chooseOffer(architect.value, k, room as RoomId || null);
  target.value = null;
  note.value = "";
}
function confirmReward() {
  const best = recommendation.value;
  if (!best) return;
  const result = placeReward(board.value, architect.value, best.index);
  if (!result) return;
  board.value = result.board;
  architect.value = result.state;
  pinned.value = best.index;
  note.value = "";
  target.value = null;
}
const medals = ref(first.medals);
const modifiers = ref(first.modifiers);
const slot = ref(-1);
const adding = ref(false);
const medal = computed<Medal | undefined>(() => medals.value[slot.value]?.medal);
const reward = ref<RoomId | "">("");
const rewards = computed(() => ROOMS.filter(r => medal.value === "Hayoxi" ? r.restricted : !r.restricted && r.id !== "other"));
const actions: Record<Medal, string> = {
  Quipolatl: "Upgrade", Juatalotli: "Protect", Uromoti: "Add to hand", Hayoxi: "Replace",
  Estazunti: "Extra reward", Puhuarte: "Reroll hand", Zantipi: "Add modifier",
  Xopec: "Mark used", Azcapa: "Mark used",
};
const roomAction = computed(() => medal.value === "Quipolatl" || medal.value === "Juatalotli" || medal.value === "Hayoxi");
function closeMedal() {
  slot.value = -1;
  adding.value = false;
  note.value = "";
}
function selectDrop(k: number) {
  if (slot.value === k) { closeMedal(); return; }
  adding.value = false;
  selectedCard.value = null;
  slot.value = k;
  reward.value = medals.value[k].room ?? "";
  note.value = "";
}
function recordDrop(m: Medal) {
  if (medals.value.length >= CAPACITY) return;
  medals.value.push({ medal:m });
  if (medals.value.length === CAPACITY && m !== "Uromoti") closeMedal();
  else selectDrop(medals.value.length - 1);
}
function removeDrop() {
  if (slot.value >= 0) medals.value.splice(slot.value, 1);
  closeMedal();
}
function chooseReward(room: RoomId | "") {
  reward.value = room;
  if (medal.value === "Uromoti") medals.value[slot.value].room = room || undefined;
  note.value = "";
}
function extraReward() {
  if (architect.value.extra >= 5) return;
  architect.value.extra++;
  removeDrop();
  mode.value = "architect";
}
const usedPlacements = computed(() => 1 + architect.value.extra - left.value);
watch(hand, () => { selectedCard.value = null; });
watch(mode, () => { closeMedal(); copyingRewards.value = false; target.value = null; selectedCard.value = null; lookup.value = ""; note.value = ""; });
const matches = computed(() => ROOMS.filter(r =>
  (mode.value === "copy" ? (lookup.value.trim() || !!r.restricted === copyingRewards.value) : !r.restricted && r.id !== "other") &&
  [r.family, ...r.tiers].some(name => name.toLowerCase().includes(lookup.value.trim().toLowerCase()))));

const snapshot = computed(() => JSON.stringify({
  architect: architect.value, board: saveBoard(board.value), hand: hand.value, medals: medals.value, modifiers: modifiers.value,
}));
const history = ref<string[]>([]);
let restoring = false;
watch(snapshot, (_, previous) => {
  if (!restoring) history.value = [...history.value.slice(-39), previous];
  restoring = false;
});
function undo() {
  const prior = history.value.pop();
  if (!prior) return;
  closeMedal();
  if (prior === filled.value?.before) filled.value = null;
  restoring = prior !== snapshot.value;
  const saved = JSON.parse(prior) as Saved;
  if (JSON.stringify(architect.value) !== JSON.stringify(saved.architect)) mode.value = "architect";
  architect.value = saved.architect;
  board.value = loadBoard(saved.board);
  hand.value = saved.hand;
  medals.value = saved.medals;
  modifiers.value = saved.modifiers;
  pinned.value = null;
  note.value = "";
}
function save() {
  localStorage.setItem(STORE, JSON.stringify({ ...JSON.parse(snapshot.value), ...options, guide, read: lastRead }));
}
watch([snapshot, options, guide], save, { deep: true });

/** The reading that filled the planner in last, and what the planner held before it. */
const filled = ref<(Imported & { before: string }) | null>(null);
/** When the last reading that was used was taken: the app offers it again on every visit. */
let lastRead = first.read;
function fillIn(reading: unknown) {
  if (!isReading(reading) || reading.at <= lastRead) return;
  lastRead = reading.at;
  const read = importReading(
    { board: board.value, hand: hand.value, medals: medals.value, architect: architect.value, tier4: options.tier4 },
    reading,
  );
  const before = snapshot.value;
  closeMedal();
  board.value = read.board;
  hand.value = read.hand;
  medals.value = read.medals;
  architect.value = read.architect;
  options.tier4 = read.tier4;
  pinned.value = null;
  target.value = null;
  // Straight to the next move; after the Architect, to the rewards.
  const rewards = read.architect.offers.some((o) => o.room && o.placed === undefined);
  mode.value = read.hand.length ? "hand" : rewards ? "architect" : "copy";
  filled.value = { ...read, before };
  save();
}
/** Back to before the reading, with anything the player changed since. */
function undoFill() {
  if (!filled.value) return;
  const { before } = filled.value;
  const at = history.value.lastIndexOf(before);
  history.value = [...history.value.slice(0, Math.max(at, 0)), before];
  undo();
  mode.value = "copy";
}
let stopListening: (() => void) | undefined;
let gone = false;
onMounted(async () => {
  try {
    stopListening = await listen("temple://read", (event) => fillIn(event.payload));
    if (gone) stopListening();
    else fillIn(await invoke("temple_reading"));
  } catch (error) {
    // The planner works by hand without it.
    console.error("Could not get the Temple reading:", error);
  }
});
onBeforeUnmount(() => {
  gone = true;
  stopListening?.();
});

function useMedal() {
  const m = medal.value;
  if (!m || !canUse.value) return;
  const i = pinned.value ?? -1;
  const tile = board.value.tiles[i];
  note.value = "";
  if (m === "Estazunti") { extraReward(); return; }
  if (m === "Quipolatl" || m === "Juatalotli") {
    const result = useOnRoom(board.value, i, m, options);
    if (typeof result === "string") { note.value = result; return; }
    board.value = result;
  } else if (m === "Hayoxi") {
    if (tile?.kind !== "room" || !ROOM.get(tile.room)?.restricted) {
      note.value = "Select a restricted room on the board.";
      return;
    }
    if (reward.value === "royal" && hasRoyal(board.value) && tile.room !== "royal") {
      note.value = "Royal Access is already on the board.";
      return;
    }
    board.value = place(board.value, i, reward.value as RoomId);
  } else if (m === "Puhuarte") {
    hand.value = hand.value.filter(c => ROOM.get(c as RoomId)?.restricted);
    mode.value = "hand";
  } else if (m === "Zantipi") {
    if (modifiers.value >= 8) { note.value = "Already at eight modifiers."; return; }
    modifiers.value++;
  } else if (m === "Uromoti") {
    addCard(reward.value as RoomId);
    mode.value = "hand";
  }
  removeDrop();
}
function choose(card: RoomId | PathCard) {
  if (medal.value === "Uromoti" && !isPath(card) && rewards.value.some(r => r.id === card)) {
    chooseReward(card);
    return;
  }
  closeMedal();
  if (mode.value === "hand") addCard(card);
  else {
    tool.value = card;
    const tier = ROOM.get(card as RoomId)?.tiers.findIndex(name => name.toLowerCase() === lookup.value.trim().toLowerCase()) ?? -1;
    manualTier.value = Math.min(options.tier4 ? 4 : 3, Math.max(1, tier + 1));
    note.value = "";
  }
}

const states = computed(() => roomStates(board.value, options));
const mods = computed(() => [...states.value.values()].map(s => ({
  index: s.index, name: s.name, value: roomModifier(s.room, s.tier, s.becomes),
})).filter(m => m.value));
const power = computed(() => poweredPaths(board.value, states.value));
const activeCard = computed(() => selected.value ?? (mode.value === "copy" && (isPath(tool.value) || ROOM.has(tool.value as RoomId)) ? tool.value as Card : null));
const medalTargets = computed(() => {
  const m = medal.value;
  if (m === "Uromoti" && reward.value) return new Set(legalSpots(board.value, reward.value));
  const result = new Set<number>();
  if (m && roomAction.value) {
    for (const [i,s] of states.value) {
      if (m === "Hayoxi" ? ROOM.get(s.room)?.restricted : !roomTargetError(board.value,i,m,states.value,options)) result.add(i);
    }
  }
  return result;
});
const bonusSpot = computed(() => medal.value === "Uromoti" && reward.value
  ? bestSpots(board.value, reward.value, options, 1)[0] : undefined);
const canUse = computed(() => {
  switch (medal.value) {
    case "Uromoti": return !!reward.value;
    case "Puhuarte": return hand.value.length > 0;
    case "Estazunti": return architect.value.extra < 5;
    case "Zantipi": return modifiers.value < 8;
    case "Xopec": case "Azcapa": return true;
    case "Hayoxi": if (!reward.value || (reward.value === "royal" && hasRoyal(board.value))) return false;
  }
  return medalTargets.value.has(pinned.value ?? -1);
});
const preview = computed(() => {
  const i = pinned.value;
  if (i === null || !roomAction.value || !medalTargets.value.has(i)) return "";
  const s = states.value.get(i)!;
  if (medal.value !== "Quipolatl") return s.name + " · " + tileName(i);
  const upgraded = useOnRoom(board.value, i, medal.value, options);
  if (typeof upgraded === "string") return upgraded;
  const updated = roomStates(upgraded, options);
  const after = updated.get(i)!;
  const changes = [...updated.values()].filter(r => r.index !== i && r.tier > states.value.get(r.index)!.tier);
  return [s.name + " " + ROMAN[s.tier-1] + " → " + after.name + " " + ROMAN[after.tier-1],
    ...changes.map(r => r.name + " → " + ROMAN[r.tier-1])].join(" · ");
});
const open = computed(() => medal.value ? medalTargets.value : new Set(mode.value === "architect" ? ranked.value.map(t => t.index) : activeCard.value ? legalSpots(board.value, activeCard.value) : openTiles(board.value)));
const road = computed(() => roadTiles(board.value));
const rush = computed(() => rushScore(board.value));
const plan = computed(() => (mode.value === "hand" && !medal.value && !selected.value && hand.value.length ? planHand(toRaw(board.value), hand.value, { ...options }) : null));
/** Step number and card per tile. A tile freed by a Sacrifice Room and filled later shows the earlier step. */
const planAt = computed(() => {
  const at = new Map<number, { n: number; card: Card }>();
  (plan.value?.steps ?? []).forEach((step, n) => at.has(step.index) || at.set(step.index, { n: n + 1, card: step.card }));
  return at;
});
const hasEntrance = computed(() => board.value.tiles.some((tile) => tile.kind === "entrance"));
const broken = computed(() => [...states.value.values()].filter((state) => state.broken));
const goal = computed(() => GOALS.find((g) => g.id === options.goal)!);
const advice = computed(() => medallionAdvice({
  board: toRaw(board.value), options: { ...options }, drops: medals.value.map(d => ({ ...d })),
  hand: [...hand.value], modifiers: modifiers.value, architect: architect.value, atArchitect: mode.value === "architect",
}));
const tip = computed(() => slot.value < 0 ? advice.value[0] : advice.value.find(a => a.slot === slot.value));
function reviewTip(item: Advice) {
  if (slot.value !== item.slot) selectDrop(item.slot);
  if (item.target !== undefined) pinned.value = item.target;
}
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
  const tier = Math.min(options.tier4 ? 4 : 3, (states.value.get(altar)?.tier ?? 1) + 1);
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


const MARKERS: { id: Marker; name: string; help: string }[] = [
  { id: "look", name: "Inspect", help: "Click a tile to keep its details open, without changing it." },
  { id: "entrance", name: "Entrance", help: "Where you come in. Only one." },
  { id: "door", name: "Atziri's door", help: "The edge tile in front of Atziri's door." },
  { id: "architect", name: "Architect", help: "Where the Architect waits this run." },
  { id: "off", name: "Hide tile", help: "A tile your Console does not have." },
  { id: "empty", name: "Eraser", help: "Clears a tile." },
];

const manualRoom = computed(() => {
  const room = ROOM.get(tool.value as RoomId);
  return room?.upgrade.kind === "manual" ? room : null;
});

/** A click draws with the tool in hand (Look draws nothing), then keeps that tile's details open. */
function clickTile(i: number) {
  note.value = "";
  if (medal.value) {
    if (medal.value === "Uromoti" && reward.value && medalTargets.value.has(i)) {
      board.value = place(board.value, i, reward.value);
      pinned.value = i;
      removeDrop();
    } else if (roomAction.value) {
      pinned.value = i;
      if (!medalTargets.value.has(i)) note.value = medal.value === "Hayoxi" ? "Select a restricted room." :
        roomTargetError(board.value,i,medal.value,states.value,options) ?? "";
    } else if (medal.value === "Uromoti") {
      note.value = reward.value ? "Choose a highlighted tile or add the room to your hand." : "Choose the room printed on Uromoti first.";
    }
    return;
  }
  if (mode.value === "architect") {
    if (board.value.tiles[i].kind !== "empty" || !left.value) { pinned.value = i; return; }
    if (!offer.value.room) { note.value = "Choose a reward first."; return; }
    if (offer.value.room === "royal" && hasRoyal(board.value)) { note.value = "Royal Access is already placed."; return; }
    const tiles = offer.value.targets;
    offer.value.targets = tiles.includes(i) ? tiles.filter(n => n !== i) : [...tiles, i];
    target.value = null;
    return;
  }
  if (selected.value && selectedCard.value !== null) {
    const form = forms(selected.value).find(c => legalSpots(board.value, c).includes(i));
    if (!form) { note.value = "Choose a highlighted tile or deselect this card."; return; }
    board.value = place(board.value, i, form);
    removeCard(selectedCard.value);
    pinned.value = i;
    return;
  }
  if (mode.value === "hand" && next.value?.index === i) { doNext(); return; }
  if (mode.value !== "copy" || tool.value === "look" || (board.value.tiles[i].kind !== "empty" && activeCard.value)) pinned.value = pinned.value === i ? null : i;
  else {
    setTile(i);
    pinned.value = i;
  }
}

const inspectedRoom = computed(() => {
  const tile = board.value.tiles[picked.value ?? -1];
  return tile?.kind === "room" ? tile : null;
});
function clearProtection() {
  if (!inspectedRoom.value || picked.value === null) return;
  const tiles = board.value.tiles.slice();
  const tile = { ...inspectedRoom.value };
  delete tile.protected;
  tiles[picked.value] = tile;
  board.value = { ...board.value, tiles };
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
  if (now.kind === "entrance" && t !== "entrance") { note.value = "Use Entrance to move the start first."; return; }
  let next: Tile;
  if (t === "empty") { clearTile(i); return; }
  else if (isPath(t)) {
    next = { kind: "path", shape: shapeOf(t) };
  } else if (t === "off") next = now.kind === t ? { kind: "empty" } : { kind: t };
  else if (t === "entrance" || t === "architect") {
    for (let k = 0; k < tiles.length; k++) if (tiles[k].kind === t) tiles[k] = { kind: "empty" };
    next = { kind: t };
  }
  else next = manualRoom.value ? { kind: "room", room: t, tier: manualTier.value } : { kind: "room", room: t };
  tiles[i] = next;
  board.value = { ...board.value, tiles };
}

function clearTile(i: number) {
  if (medal.value || mode.value !== "copy" || board.value.tiles[i].kind === "entrance") return;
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
  hand.value = unplaced.value;
  board.value = next;
}

/** Set a room's tier to what the game shows, or back to Auto (worked out by the planner). */
function setTier(i: number, value: string) {
  const tile = board.value.tiles[i];
  if (tile.kind !== "room") return;
  const tiles = board.value.tiles.slice();
  tiles[i] = { ...tile, tier: value === "auto" ? undefined : Number(value) - Number(!!tile.boosted) };
  board.value = { ...board.value, tiles };
}

function resetBoard() {
  closeMedal();
  filled.value = null;
  mode.value = "copy";
  tool.value = "path";
  note.value = "";
  pinned.value = null;
  medals.value = [];
  modifiers.value = 0;
  architect.value = newConsole();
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
    const turn = GARRISON_TURNS.find(t => t.into === state?.becomes);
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
      lines: [
        turn ? turn.into : room.effect, room.restricted ? joinsText(room) : "Connects to " + joinsText(room) + ".",
        upgradeText(turn ? { ...room, upgrade: turn.upgrade } : room),
        room.id === "generator" ? "Estimated reach · " + GENERATOR_RANGE[(state?.tier ?? 1) - 1] + " steps" : "",
        room.needsPower || turn?.near === "synthflesh" ? "Power sources · " + state?.power : "",
        tile.boosted ? "Quipolatl · +1 tier" : "", tile.protected ? "Protected from the next destabilisation" : "",
      ].filter(Boolean),
      warn: state?.broken ?? (state?.cut ? (room.restricted ? "Awaiting a Path from the Entrance." : "Disconnected from the Entrance.") : state?.unpowered ? "No Generator in range." : ""),
      wing: room.wing,
    };
  }
  const kinds: Record<Exclude<Tile["kind"], "room">, string> = {
    empty: i === board.value.atziri ? "Empty, in front of Atziri's door" : "Empty",
    off: "Not part of the board",
    entrance: "Entrance",
    path: power.value.has(i) ? "Powered Path" : "Path",
    architect: "The Architect",
  };
  const fits =
    tile.kind === "empty" && open.value.has(i)
      ? [...new Set(hand.value)].filter((card) => legalSpots(board.value, card).includes(i)).map(cardName)
      : [];
  return {
    where,
    title: kinds[tile.kind],
    sub: mode.value === "architect" ? "" : tile.kind === "empty" ? (open.value.has(i) ? "Available for placement." : "Outside the highlighted placements.") : "",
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
  <div class="temple" @keydown.esc="closeMedal(); selectedCard = null; unpin()">
    <header class="planner-head">
      <h2>Temple planner</h2>
      <p class="muted">Read or copy your layout, plan your hand or place an Architect reward.</p>
      <div class="planner-actions">
        <button class="btn btn-sm" :disabled="!history.length" @click="undo">Undo</button>
        <button type="button" class="btn btn-sm" :aria-pressed="guide.open" @click="guide.open = !guide.open">
          <Icon name="book" /> {{ guide.open ? "Hide guide" : "Guide" }}
        </button>
        <button type="button" class="btn btn-sm" @click="resetBoard"><Icon name="trash" /> New board</button>
      </div>
    </header>

    <TempleGuide
      v-if="guide.open"
      :chapter="guide.chapter"
      :step="guide.step"
      @go="goGuide"
      @close="guide.open = false"
    />

    <section class="from-game" aria-live="polite">
      <template v-if="filled">
        <div class="from-game-line">
          <strong>Filled in from your game</strong>
          <button v-if="filled.before !== snapshot" class="btn btn-sm" @click="undoFill">Put back what I had</button>
        </div>
        <p class="muted">{{ filled.found.join(" · ") }}</p>
        <p v-for="text in filled.notes" :key="text" class="from-game-note">{{ text }}</p>
      </template>
      <template v-else>
        <strong><Keys :keys="props.checkKey" size="sm" empty="The check key (not set)" /> in the Temple Console fills this in for you</strong>
        <p class="muted small">Your board, Room Cards and Medallions, from one picture. Move the mouse off the board first.</p>
      </template>
    </section>

    <div class="work">
      <aside class="palette" id="temple-mark">
        <nav class="modes" aria-label="Planner mode">
          <button :aria-pressed="mode === 'copy'" @click="mode = 'copy'">Board</button>
          <button :aria-pressed="mode === 'hand'" @click="mode = 'hand'">Cards {{ hand.length || '' }}</button>
        </nav>
        <button class="architect-mode" :aria-pressed="mode === 'architect'" @click="mode = 'architect'">
          <RoomIcon room="royal" :size="19"/> Architect defeated
          <span>{{ left }} left</span>
        </button>
        <template v-if="mode === 'architect'">
          <div class="strip">
            <h3>Xipocado’s Console</h3>
            <button class="btn btn-sm" @click="architect = newConsole(); target = null; note = ''">New kill</button>
          </div>
          <p class="small faint">Choose the reward you want. Enter every Terraforming Research on offer: each adds a placement.</p>
          <label class="placement-count">Total placements this kill
            <select class="input" :value="architect.extra + 1" @change="architect.extra = Number(($event.target as HTMLSelectElement).value) - 1">
              <option v-for="n in 6" :key="n" :value="n" :disabled="n < usedPlacements">{{ n }}</option>
            </select>
          </label>
          <div class="offers">
            <div v-for="(o,k) in architect.offers" :key="k" class="offer" :class="{active: architect.selected === k && left}">
              <button :disabled="!left || o.placed !== undefined" :aria-label="'Select offer '+(k+1)"
                :aria-pressed="architect.selected === k" @click="selectOffer(k,o.room ?? '')">
                <Icon v-if="o.placed !== undefined" name="check"/>
                <RoomIcon v-else-if="o.room" :room="o.room" :size="20"/>
                <template v-else>{{ k+1 }}</template>
              </button>
              <select class="input" :aria-label="'Reward '+(k+1)" :disabled="!left || o.placed !== undefined"
                :value="o.room ?? ''" @focus="selectOffer(k,o.room ?? '')" @change="selectOffer(k,($event.target as HTMLSelectElement).value)">
                <option value="">Choose reward {{ k+1 }}</option>
                <option v-for="r in special" :key="r.id" :value="r.id" :disabled="r.id === 'royal' && hasRoyal(board)">{{ r.family }}</option>
              </select>
            </div>
          </div>
          <template v-if="left && offer.room">
            <p class="small">{{ ROOM.get(offer.room)?.effect }}</p>
            <p v-if="offer.room === 'royal' && hasRoyal(board)" class="warning">Royal Access is already placed. Pick another reward.</p>
            <template v-else-if="recommendation">
              <strong>Compare green tiles</strong>
              <p class="small faint">Estimated new Paths with ideal exits{{ offer.room === 'royal' ? ', plus distance to Atziri’s door' : '' }}. Select any marked tile below.</p>
              <button v-for="(t,k) in ranked" :key="t.index" class="candidate" :aria-pressed="recommendation.index === t.index" @click="target = t.index">
                <strong>{{ k+1 }} · {{ tileName(t.index) }}</strong>
                <span v-if="!k && Number.isFinite(t.paths)">Best route</span>
                <small>{{ Number.isFinite(t.paths) ? t.paths+' new Paths' : 'No clear path route' }}{{ offer.room === 'royal' ? ' · '+t.door+' to door' : '' }}</small>
              </button>
              <button class="btn btn-primary" @click="confirmReward">Place {{ ROOM.get(offer.room)?.family }}</button>
            </template>
          </template>
          <p v-if="!left" class="ok">Reward recorded. Check which Paths survive and connect the room on your next visit.</p>
          <button class="btn" @click="mode = 'copy'; tool = 'path'">Back to board</button>
        </template>
        <template v-else>
          <template v-if="mode === 'hand'">
            <select v-model="options.goal" class="input" aria-label="Goal">
              <option v-for="g in GOALS" :key="g.id" :value="g.id">{{ g.name }}</option>
            </select>
          <p v-if="hand.length" class="small faint">Select a card to place it yourself.</p>
          <ul v-if="hand.length" class="hand" aria-label="Cards in hand">
            <li v-for="(card, k) in hand" :key="k">
              <button class="pick" :aria-pressed="selectedCard === k" @click="closeMedal(); selectedCard = selectedCard === k ? null : k">
              <PathGlyph v-if="isPath(card)" :shape="shapeOf(card)" />
              <RoomIcon v-else :room="card === 'sacrifice' ? 'sacrificial' : card" :size="14" />
              {{ cardName(card) }}
              </button>
              <button type="button" class="btn btn-quiet btn-icon btn-sm" :aria-label="`Remove ${cardName(card)}`" @click="removeCard(k)">
                <Icon name="close" :size="12" />
              </button>
            </li>
          </ul>
          <p v-else class="faint small empty">No cards yet. Add the ones on the left of your Console.</p>


          </template>
          <div v-else class="chips markers">
            <button v-for="m in MARKERS" :key="m.id" class="chip" :class="{on: tool === m.id}" :title="m.help" @click="closeMedal(); tool = m.id">
              <Icon v-if="m.id === 'look'" name="eye" />{{ m.name }}
            </button>
          </div>
          <h3>Paths</h3>
          <div class="paths">
            <button v-for="p in PATH_CARDS" :key="p.card" class="chip" :class="{on: !medal && mode === 'copy' && tool === p.card}"
              :title="p.name" :aria-label="p.name" @click="choose(p.card)">
              <PathGlyph :shape="p.shape" :size="21"/>
            </button>
          </div>
          <div class="strip">
            <h3 id="temple-hand">{{ copyingRewards ? 'Placed rewards' : 'Room cards' }}</h3>
            <button v-if="mode === 'copy'" class="btn btn-sm" @click="copyingRewards = !copyingRewards; lookup = ''">{{ copyingRewards ? 'Show rooms' : 'Copy rewards' }}</button>
          </div>
          <input v-model="lookup" class="input" type="search" aria-label="Search rooms" placeholder="Search any tier or family" />
          <select v-if="manualRoom && mode === 'copy'" v-model.number="manualTier" class="input" aria-label="Room tier">
            <option v-for="t in options.tier4 ? 4 : 3" :key="t" :value="t">{{ ROMAN[t-1] }} · {{ manualRoom.tiers[t-1] }}</option>
          </select>
          <div class="room-list">
            <button v-if="mode === 'hand' && 'sacrifice room'.includes(lookup.toLowerCase())" class="card" @click="closeMedal(); addCard('sacrifice')">
              <RoomIcon room="sacrificial"/> {{ SACRIFICE_NAME }}
            </button>
            <button v-for="r in matches" :key="r.id" :class="['card','wing-'+r.wing,{on: medal === 'Uromoti' ? reward === r.id : !medal && mode === 'copy' && tool === r.id}]"
              :title="r.tiers.join(' · ')" @click="choose(r.id)">
              <RoomIcon :room="r.id" :size="22" />
              <span>{{ r.tiers[0] }}</span>
            </button>
            <p v-if="!matches.length && !(mode === 'hand' && 'sacrifice room'.includes(lookup.toLowerCase()))">No matching rooms</p>
          </div>
        </template>
      </aside>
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
        <div class="inventory" aria-label="Medallions">
          <div class="belt">
            <strong :class="{warning: medals.length === CAPACITY}">Medallions {{ medals.length }}/{{ CAPACITY }}{{ medals.length === CAPACITY ? ' · Full' : '' }}</strong>
            <button v-for="(drop,k) in medals" :key="k" class="chip" :class="{on:slot === k}" :aria-pressed="slot === k"
              :title="drop.medal + ' · ' + MEDALLIONS[drop.medal]" @click="selectDrop(k)">
              <RoomIcon v-if="drop.room" :room="drop.room" />
              <Icon v-else :name="drop.medal === 'Quipolatl' ? 'up' : drop.medal === 'Puhuarte' ? 'trade' : drop.medal === 'Zantipi' ? 'waystone' : drop.medal === 'Estazunti' ? 'temple' : 'relic'"/>
              {{ drop.room ? ROOM.get(drop.room)?.tiers[0] : drop.medal }}
            </button>
            <button v-if="medals.length < CAPACITY" class="btn btn-sm" :aria-expanded="adding" @click="slot = -1; adding = !adding; note = ''">
              <Icon :name="adding ? 'close' : 'plus'"/> {{ adding ? 'Close' : 'Record drop' }}
            </button>
          </div>
          <div v-if="adding" class="drops">
            <button v-for="(action,m) in actions" :key="m" :title="MEDALLIONS[m]" @click="recordDrop(m)">
              <strong>{{ m }}</strong> {{ action }}
            </button>
          </div>
          <div v-if="tip && !adding && !(mode === 'hand' && !medal && tip.when === 'Play first' && !selected)" class="advice" aria-live="polite">
            <div>
              <span class="timing">{{ tip.when }} · {{ medals[tip.slot].medal }} · {{ goal.name }}</span>
              <strong>{{ tip.action }}</strong>
              <p>{{ tip.reason }}</p>
              <p v-if="medals.length === CAPACITY && !medal" class="capacity">
                {{ tip.when === 'Before opening' || tip.when === 'After the Architect' ? 'Using one frees a slot for your next drop.' : 'No free slots. Check your options before spending.' }}
              </p>
            </div>
            <button v-if="tip.target !== undefined && (!medal || pinned !== tip.target)" class="btn btn-sm" @click="reviewTip(tip)">Show tile</button>
            <button v-else-if="!medal && tip.when !== 'Save' && tip.when !== 'Play first'" class="btn btn-sm" @click="reviewTip(tip)">Review</button>
            <button v-else-if="tip.when === 'Play first' || (!medal && !hand.length && medals[tip.slot].medal === 'Puhuarte')" class="btn btn-sm" @click="closeMedal(); mode = 'hand'">View cards</button>
          </div>
          <div v-if="medal" class="medal-use">
            <div class="belt">
              <strong>{{ medal }}</strong>
              <span class="faint">{{ MEDALLIONS[medal] }}</span>
              <button v-if="advice[0]?.slot !== slot" class="btn btn-sm" @click="reviewTip(advice[0])">Top suggestion</button>
              <button class="btn btn-quiet btn-sm" @click="removeDrop">Remove</button>
              <button class="btn btn-quiet btn-sm" aria-label="Cancel medallion" @click="closeMedal"><Icon name="close"/></button>
            </div>
            <div class="belt">
              <select v-if="medal === 'Uromoti' || medal === 'Hayoxi'" class="input" aria-label="Room shown in game"
                :value="reward" @change="chooseReward(($event.target as HTMLSelectElement).value as RoomId)">
                <option value="">Choose room shown in game</option>
                <option v-for="r in rewards" :key="r.id" :value="r.id" :disabled="r.id === 'royal' && hasRoyal(board)">{{ r.tiers[0] }}</option>
              </select>
              <span v-if="roomAction">{{ preview || (open.size ? 'Select a highlighted room.' : 'No eligible rooms on this board.') }}</span>
              <span v-else-if="medal === 'Uromoti'">{{ !reward ? 'Pick the printed room.' : bonusSpot ? 'Click a green tile. Gold marks the suggested spot.' : 'No open tile yet. Save the card for later.' }}</span>
              <span v-else-if="medal === 'Puhuarte'">{{ hand.length ? 'Clear '+hand.length+' cards and enter the new draw.' : 'Add cards before rerolling.' }}</span>
              <span v-else-if="medal === 'Zantipi'">{{ modifiers }}/8 modifiers</span>
              <span v-else-if="medal === 'Estazunti'">{{ left }} placements remaining</span>
              <button class="btn btn-primary btn-sm" :disabled="!canUse" @click="useMedal">{{ actions[medal] }}</button>
            </div>
          </div>
        </div>
        <p v-if="note" role="status" class="warning">{{ note }}</p>
        <p v-if="!hasEntrance" class="warning">Mark the Entrance to start planning.</p>
        <div v-if="!medal && mode === 'hand' && hand.length" class="next" :class="{ idle: !next }" aria-live="polite">
          <template v-if="selected">
            <strong>{{ cardName(selected) }}</strong>
            <p>{{ open.size ? 'Click a highlighted tile to play this card.' : 'No available targets for this card.' }}</p>
            <button class="btn" @click="selectedCard = null">Return to suggestions</button>
          </template>
          <template v-else-if="next">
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
              <button type="button" class="btn btn-primary" @click="doNext"><Icon name="check" /> Apply next move</button>
              <a class="btn btn-quiet btn-sm" href="#temple-plan">All steps</a>
            </div>
          </template>
          <p v-else-if="hand.length && plan && !plan.steps.length" class="warning">
            None of your cards fits this board yet. Check that the Entrance and the rooms match the game.
          </p>
          <p v-else-if="hand.length && unplaced.length" class="warning">
            No tile left for: {{ unplaced.map(cardName).join(", ") }}.
          </p>
        </div>
        <div v-else-if="!medal" class="hint">
          <template v-if="mode === 'copy'"><strong>{{ activeCard ? cardName(activeCard) : MARKERS.find(m => m.id === tool)?.name }}</strong>
            {{ activeCard ? ' · Click an empty tile to draw or a room to inspect. Right-click to erase.' : MARKERS.find(m => m.id === tool)?.help }}</template>
          <template v-else-if="mode === 'hand'">Add the cards in your hand to see suggested placements.</template>
          <template v-else-if="mode === 'architect'">
            <strong>{{ left ? 'Architect rewards' : 'Placement complete' }}</strong>
            {{ left ? ' · Click each green tile shown in the game for this offer. Click again to unmark.' : ' · Royal Access must be connected and completed to unlock Atziri.' }}
          </template>

        </div>
        <div class="board-scroll">
          <TempleBoard
            :board="board" :power="power" :editing="mode === 'copy' && tool === 'off'"
            :states="states"
            :plan="planAt"
            :open="open"
            :road="road"
            :show-road="options.goal === 'rush' && mode !== 'architect'"
            :picked="picked"
            :pinned="pinned"
            :route="medal ? [] : (mode === 'architect' && left ? recommendation : pendingReward)?.route ?? []"
            :targets="!medal && mode === 'architect' ? ranked.map(t => t.index) : []"
            :current="medal ? bonusSpot?.index ?? (roomAction && pinned !== null && medalTargets.has(pinned) ? pinned : tip?.target ?? null) : mode === 'architect' ? recommendation?.index ?? null : next?.index ?? null"
            @draw="clickTile"
            @clear="clearTile"
            @point="hovered = $event"
          />
        </div>
        <ul class="legend" aria-label="Legend">
          <li v-if="!medal && (mode === 'architect' && left ? recommendation : pendingReward)?.route.length"><span class="dot-key"/>Suggested Path</li>
          <li v-for="wing in WINGS" :key="wing.id" :title="wing.help">
            <span class="swatch" :class="`wing-${wing.id}`" aria-hidden="true" />{{ wing.name }}
          </li>
          <li><span class="key path" aria-hidden="true" />Path</li>
          <li><span class="swatch powered" />Powered Path</li>
          <li><span class="key open" aria-hidden="true" />{{ medal ? 'Medallion targets' : mode === 'architect' ? 'Marked reward tiles' : 'Suggested openings' }}</li>
          <li v-if="plan"><span class="key planned" aria-hidden="true" />Plan</li>
          <li v-if="options.goal === 'rush'"><span class="key road" aria-hidden="true" />The road</li>
        </ul>
      </section>
          <Group v-if="plan" title="Placement order" id="temple-plan" :class="{ spot: shows === 'plan' }">
            <template #help>Place them in the game in this order. Each number on the board is a step; point at a step to light its tile. Ranked for: {{ goal.name }}.</template>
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
                <Icon name="check" /> Apply all moves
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
          </Group>
      </div>

      <aside class="inspector">
        <div class="info" :class="{ kept: pinned !== null && picked === pinned }" aria-live="polite" @keydown.esc="unpin">
          <template v-if="info">
            <p class="info-title">
              <span v-if="info.room" class="info-icon" :class="`wing-${info.wing}`"><RoomIcon :room="info.room" /></span>
              <strong>{{ info.title }}</strong> <span class="faint">{{ info.where }}</span>
              <button
                v-if="pinned !== null && picked === pinned"
                type="button"
                class="btn btn-quiet btn-sm unpin"
                title="Close tile details" aria-label="Close tile details"
                @click="unpin"
              >
                <Icon name="close" />
              </button>
            </p>
            <p v-if="pendingReward && pendingReward.route.length" class="ok">Follow the gold dots with {{ pendingReward.paths }} Path cards if the exits match.</p>
            <p v-if="info.sub" class="faint">{{ info.sub }}</p>
            <p v-for="line in info.lines" :key="line">{{ line }}</p>
            <p v-if="info.warn" class="warning">{{ info.warn }}</p>
            <label v-if="info.room && info.top > 1" class="tier-set">
              <span>Tier in the game</span>
              <select
                class="input input-sm"
                :value="info.fixed || info.manual ? String(info.tier) : 'auto'"
                @change="setTier(info.index, ($event.target as HTMLSelectElement).value)"
              >
                <option v-if="!info.manual" value="auto">Automatic</option>
                <option v-for="t in Math.min(info.top, options.tier4 ? 4 : 3)" :key="t" :disabled="t === 1 && inspectedRoom?.boosted" :value="String(t)">{{ ROMAN[t - 1] }}, set by you</option>
              </select>
            </label>
            <button v-if="inspectedRoom?.protected" class="btn btn-sm" @click="clearProtection">Mark protection used</button>
            <p v-if="info.fixed" class="faint">Set by you: the planner uses this tier instead of its own rules.</p>
          </template>
          <p v-else class="faint">Select a tile to see its connections, power and tier.</p>
        </div>

        <details class="settings">
          <summary>Temple mods · {{ mods.length }}</summary>
          <p v-if="!mods.length" class="small faint">Add rooms to see their effects.</p>
          <template v-else>
            <p class="small faint">Base effects per room, before stacking or Atlas bonuses.</p>
            <button v-for="m in mods" :key="m.index" class="mod" @click="pinned = m.index">
              <small>{{ m.name }}</small>{{ m.value }}
            </button>
          </template>
        </details>
        <details class="settings">
          <summary>Temple Atlas · {{ modifiers }} Waystone mods</summary>
          <label class="placement-count">Waystone modifiers
            <select v-model.number="modifiers" class="input"><option v-for="n in 9" :key="n" :value="n-1">{{ n-1 }}</option></select>
          </label>
          <Toggle :checked="options.tier4" label="Tier IV · Transcendent Progress" @change="options.tier4 = $event" />
          <Toggle :checked="options.arteries" label="Efficient Arteries" @change="options.arteries = $event" />
        </details>
        <p v-for="state in broken" :key="state.index" class="warning small">{{ state.name }} · {{ state.broken }}</p>
      </aside>
    </div>

    <details class="settings" :open="shows === 'rooms'">
      <summary>Room guide</summary>
    <Group id="temple-rooms" :class="{ spot: shows === 'rooms' }">
      <template #help>What each Room Card is, what it may be placed next to, and what raises its tier. The planner uses exactly these rules.</template>
      <RoomGuide />
    </Group>

    </details>
    <Group id="temple-rules">
      <details class="rules">
        <summary>Planner assumptions and limits</summary>
        <ul class="small">
          <li v-for="rule in TO_CHECK" :key="rule">{{ rule }}</li>
        </ul>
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
.planner-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--s1) var(--s3);
  margin-bottom: var(--s3);
}
.planner-head h2 {
  margin: 0;
  font-size: var(--text-lg);
  font-weight: 600;
}
.planner-head p {
  margin: 0;
}
.planner-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s2);
  margin-left: auto;
}
.from-game {
  display: grid;
  gap: var(--s1);
  margin-bottom: var(--s3);
  padding: 12px var(--s4);
  border: 1px solid var(--grain);
  border-radius: var(--radius);
  background: var(--wood-2);
}
.from-game p {
  margin: 0;
}
.from-game-line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--s3);
}
.from-game .from-game-note {
  padding: var(--s2) var(--s3);
  border-radius: var(--radius-sm);
  background: var(--warn-fill);
  color: var(--warn);
  font-size: var(--text-sm);
}
.work {
  display:grid;
  grid-template-columns: 276px minmax(0,1fr);
  gap: var(--s3);
  align-items:start;
  margin-bottom:var(--s4);
}
.palette,.inspector {
  display:grid;
  gap:10px;
  min-width:0;
  background:var(--wood-2);
  padding:12px;
  border:1px solid var(--grain);
  border-radius:var(--radius);
}
.palette { grid-row:1 / span 2; align-self:start; }
.inspector { grid-column:2; }
.palette h3,.palette p { margin:0; }
.palette h3 { font-size:14px; margin-top:4px; }
.modes,.paths { display:grid; gap:4px; }
.modes { grid-template-columns:1fr 1fr; position:sticky; top:-12px; z-index:1; background:var(--wood-0); padding:3px; border-radius:6px; }
.modes button { border:0; background:none; padding:7px; color:var(--text-2); cursor:pointer; font:inherit; font-size:13px; border-radius:4px; }
.modes button:hover,.card:hover { background:var(--wood-4); }
.modes button[aria-pressed=true],.card.on { background:var(--label); color:var(--ink); }
.paths { grid-template-columns:repeat(6,1fr); }
.paths .chip { justify-content:center; padding:0; height:36px; }
.markers .chip { min-height:30px; }
.room-list { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:2px 6px; }
.card {
  display:flex; text-align:left; gap:6px; align-items:center;
  font:inherit; font-size:14px; line-height:1.3; color:var(--text); background:transparent;
  min-height:38px; padding:3px 4px; cursor:pointer; border:0; border-top:1px solid var(--grain);
}
.card span { flex:1; font-size:13px; overflow-wrap:anywhere; }
.card svg { flex:none; }
.architect-mode, .candidate, .offer button {
  display:flex; gap:8px; align-items:center; padding:7px 10px; cursor:pointer;
  border:1px solid var(--grain-strong); border-radius:var(--radius-sm);
  background:var(--wood-3); color:var(--text); font:inherit; font-size:13px;
}
.architect-mode span, .candidate span { margin-left:auto; font-size:12px; }
.architect-mode svg, .offer button { color:var(--brass); }
.architect-mode:hover, .candidate:hover, .offer button:hover { background:var(--wood-4); }
.architect-mode[aria-pressed=true], .candidate[aria-pressed=true], .offer.active button {
  border-color:var(--brass); background:var(--wood-4);
}
.offers { display:grid; gap:5px; }
.offer { display:grid; grid-template-columns:36px minmax(0,1fr); gap:5px; }
.offer button { justify-content:center; padding:0; }
.offer.active select { border-color:var(--brass); }
.offer button:disabled { cursor:default; }
.candidate { flex-wrap:wrap; gap:4px; }
.candidate small { width:100%; text-align:left; font-size:12px; color:var(--text-2); }
@container temple (min-width:1250px) {
  .paths { grid-template-columns:repeat(11,1fr); }
}
@container temple (min-width:711px) and (max-width:1099px) {
  .room-list { grid-template-columns:repeat(4,minmax(0,1fr)); }
  .card { justify-content:center; }
  .card span { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); }
}

.card small { display:block; color:var(--text-2); font-size:12px; }
.card:not(.on) svg:first-child { color:var(--wing); }
.card.on small { color:var(--ink-2); }
.hint { color:var(--text-2); font-size:13px; }
.hint strong { color:var(--text); }
.settings summary { cursor:pointer; padding:6px 0; }
.powered { background:var(--avoid); }
@container temple (min-width:1100px) {
  .work { grid-template-columns:clamp(320px, 28cqw, 410px) minmax(0,1fr) 245px; }
  .inspector { grid-column:3; align-self:start; }
}
@container temple (max-width:860px) {
  .work { grid-template-columns:252px minmax(0,1fr); }
  .modes button { padding:7px 3px; font-size:12px; }

}
@container temple (max-width:710px) {
  .work { grid-template-columns:minmax(0,1fr); }
  .palette { position:static; grid-row:auto; }
  .inspector { grid-column:1; }
  .room-list { grid-template-columns:repeat(7,minmax(0,1fr)); }
  .card { justify-content:center; }
  .card span { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); }
  .palette { gap:6px; }
  .paths { grid-template-columns:repeat(11,minmax(0,1fr)); }
  .palette .paths button { min-width:0; }
  .palette .architect-mode { padding-block:5px; }
  .card:nth-child(7n):is(:hover,:focus-visible) span { left:auto; right:0; }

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
  overflow: auto;
  padding: 18px 0;
  display: flex;
  justify-content: safe center;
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
.mod { display:grid; background:none; color:var(--rarity-magic); cursor:pointer; padding:6px 0; border:0; border-bottom:1px solid var(--grain); width:100%; text-align:left; font:inherit; font-size:13px; }
.mod small { color:var(--text-2); font-size:12px; }
.mod:hover { background:var(--wood-3); }
.inspector, .palette, .board-panel { grid-template-columns:minmax(0,1fr); }
.info-title { flex-wrap:wrap; }
.info-title strong { max-width:100%; overflow-wrap:anywhere; }
.info-title .faint { order:3; width:100%; }
.info { min-width:0; color:var(--text-2); }
.info strong { color:var(--text); }
.input { max-width:100%; }
.pick { background:none; border:0; font:inherit; color:inherit; display:flex; gap:5px; align-items:center; padding:4px; cursor:pointer; }
.pick[aria-pressed=true] { background:var(--ink); color:var(--label); }
.swatch.powered { background:var(--avoid); }
.key.open { border-color:var(--ok); background:var(--ok-fill); }
.hand { margin-bottom:0; }
.board-scroll { container-type:inline-size; }
.board-scroll :deep(.console) { zoom:clamp(.5, min(calc(100cqw / 560px), calc((100vh - 260px) / 522px)), 1); }
.dot-key { width:8px; height:8px; border-radius:50%; background:var(--brass); }
@media (max-height:850px) {
  .palette { gap:6px; padding:9px; }
  .board-panel { gap:6px; padding:10px; }
  .card { min-height:32px; }
  .offers { gap:3px; }
  .offer select { height:30px; }

}
@container temple (max-width:1099px) {
  .card:hover,.card:focus-visible { position:relative; }
  .card:hover span,.card:focus-visible span {
    clip-path:none; width:max-content; max-width:130px; height:auto;
    padding:4px 6px; border-radius:4px; background:var(--label); color:var(--ink);
    z-index:5; bottom:100%; pointer-events:none; left:0;
  }
  .card:nth-child(4n):hover span, .card:nth-child(4n):focus-visible span { left:auto; right:0; }
}
.inventory {
  display:grid; gap:8px; padding:8px 0; border-block:1px solid var(--grain); font-size:13px;
}
.belt,.placement-count { display:flex; flex-wrap:wrap; gap:6px; align-items:center; }
.belt strong { margin-right:4px; }
.belt .chip { min-height:30px; }
.belt .chip:not(.on) svg { color:var(--brass); }
.belt .btn-primary,.inventory > .belt .btn,.placement-count select { margin-left:auto; }
.belt .input,.placement-count select { width:auto; min-width:0; max-width:100%; }
.belt .faint { flex:1 1 160px; color:var(--text-2); }
.drops { display:grid; grid-template-columns:repeat(auto-fit,minmax(124px,1fr)); gap:4px; }
.drops button { text-align:left; font:inherit; border:1px solid var(--grain); border-radius:4px; padding:6px 9px; background:var(--wood-3); color:var(--text-2); cursor:pointer; }
.drops button:hover { background:var(--wood-4); }
.drops strong { display:block; color:var(--text); }
.medal-use { display:grid; gap:6px; }
.advice {
  display:flex;
  align-items:center;
  gap:10px;
  padding:8px 10px;
  background:var(--wood-1);
  border-left:3px solid var(--brass);
}
.advice > div { flex:1; }
.advice strong,.timing { display:block; }
.timing { color:var(--brass); font-size:12px; }
.advice p { color:var(--text-2); margin:2px 0 0; }
.advice .capacity { color:var(--text); }
.board-panel:has(.advice) .board-scroll :deep(.console) {
  zoom:clamp(.55, min(calc(100cqw / 560px), calc((100vh - 465px) / 522px)), 1);
}
.placement-count { font-size:13px; }
</style>
