<script setup lang="ts">
// The Temple Console drawn as the game shows it: a 9 by 9 diamond in a stone wall, the
// Entrance in the lower-left wall and Atziri's door in the upper-right wall. Rooms take
// their wing's colour; the planned cards are ivory labels with their step number (the
// Label Rule: what to take into the game).
import { computed } from "vue";
import { cardName, colOf, isPath, pathArms, place, rowOf, tileName, type Board, type Card, type RoomState } from "../../temple/board.ts";
import { ROMAN, ROOM, SIZE, tierTitle, type RoomId } from "../../temple/rules.ts";
import RoomIcon from "./RoomIcon.vue";

const props = defineProps<{
  board: Board;
  power: Set<number>;
  editing: boolean;
  states: Map<number, RoomState>;
  plan: Map<number, { n: number; card: Card }>;
  open: Set<number>;
  road: Set<number>;
  showRoad: boolean;
  picked: number | null;
  pinned: number | null;
  /** The tile of the card to play now. */
  current: number | null;
  targets: number[];
  route: number[];
}>();
const emit = defineEmits<{ draw: [i: number]; clear: [i: number]; point: [i: number | null] }>();

/** Width of one diamond tile, point to point. */
const D = 58;
const W = SIZE * D;

function at(r: number, c: number) {
  return { left: `${((c - r + SIZE - 1) * D) / 2 + D / 2}px`, top: `${((c + r) * D) / 2 + D / 2}px` };
}

/** Atziri's door sits in the wall, one step outside the edge tile in front of it. */
const door = computed(() => {
  const i = props.board.atziri;
  const [r, c] = [rowOf(i), colOf(i)];
  if (r === 0) return at(-1, c);
  if (c === SIZE - 1) return at(r, SIZE);
  if (r === SIZE - 1) return at(SIZE, c);
  return at(r, -1);
});

function wing(i: number): string | undefined {
  const tile = props.board.tiles[i];
  return tile.kind === "room" ? ROOM.get(tile.room)!.wing : undefined;
}

function label(i: number): string {
  const tile = props.board.tiles[i];
  const where = tileName(i);
  if (props.targets.includes(i)) return where + ", reward option " + (props.targets.indexOf(i)+1);
  if (props.route.includes(i)) return where + ", suggested Path";
  const plan = props.plan.get(i);
  if (plan?.card === "sacrifice") return `${where}: step ${plan.n}, sacrifice this with the Sacrifice Room card`;
  if (plan) return `${where}: step ${plan.n}, place ${cardName(plan.card)}`;
  // Name first, then the line the game shows under it: "Chamber of Iron, Smithy Tier 2".
  switch (tile.kind) {
    case "empty":
      return `${where}: empty${i === props.board.atziri ? ", in front of Atziri's door" : ""}`;
    case "off":
      return `${where}: not part of the board`;
    case "entrance":
      return `${where}: Entrance`;
    case "path":
      return `${where}: ${props.power.has(i) ? "Powered Path" : "Path"}`;
    case "architect":
      return `${where}: the Architect`;
    case "room": {
      const state = props.states.get(i);
      const room = ROOM.get(tile.room)!;
      return `${state?.name ?? room.tiers[0]}, ${tierTitle(room, state?.tier ?? 1)} (${where})`;
    }
  }
}
</script>

<template>
  <div class="console" :style="{ width: `${W}px`, height: `${W}px` }" @mouseleave="emit('point', null)">
    <svg class="wall" :width="W" :height="W" :viewBox="`0 0 ${W} ${W}`" aria-hidden="true">
      <polygon :points="`${W / 2},-12 ${W + 12},${W / 2} ${W / 2},${W + 12} -12,${W / 2}`" />
    </svg>
    <div class="door" :style="door" aria-hidden="true">
      <span>Atziri</span>
    </div>
    <div class="grid" role="group" aria-label="Temple Console board">
      <button
        v-for="(tile, i) in board.tiles"
        :key="i"
        type="button"
        class="tile"
        :class="[
          tile.kind,
          wing(i) ? `wing-${wing(i)}` : '',
          {
            powered: power.has(i),
            editing,
            open: open.has(i),
            road: showRoad && road.has(i) && tile.kind === 'empty',
            doorstep: i === board.atziri,
            broken: states.get(i)?.broken,
            cut: states.get(i)?.cut,
            planned: plan.has(i) && plan.get(i)!.card !== 'sacrifice',
            doomed: plan.get(i)?.card === 'sacrifice',
            now: current === i,
            later: plan.has(i) && current !== i,
            picked: picked === i,
            pinned: pinned === i,
          },
        ]"
        :style="at(rowOf(i), colOf(i))"
        :aria-label="label(i)"
        :title="label(i)"
        @click="emit('draw', i)"
        @contextmenu.prevent="emit('clear', i)"
        @focus="emit('point', i)"
        @mouseenter="emit('point', i)"
      >
        <span v-if="tile.kind === 'path' || tile.kind === 'entrance'" class="arms" aria-hidden="true">
          <i class="hub" />
          <i v-for="(on, side) in pathArms(board, i)" v-show="on" :key="side" :class="['arm', side]" />
        </span>
        <span v-else-if="plan.has(i) && isPath(plan.get(i)!.card)" class="arms planned-arms" aria-hidden="true">
          <i class="hub" />
          <i
            v-for="(on, side) in pathArms(place(board, i, plan.get(i)!.card), i)"
            v-show="on"
            :key="side"
            :class="['arm', side]"
          />
        </span>
        <span class="face">
          <strong v-if="targets.includes(i)">{{ targets.indexOf(i)+1 }}</strong>
          <span v-else-if="route.includes(i)" class="route-dot" aria-hidden="true"></span>
          <template v-else-if="plan.get(i)?.card === 'sacrifice' && tile.kind === 'room'">
            <span class="step doom">✕ {{ plan.get(i)!.n }}</span>
            <RoomIcon :room="tile.room" :size="15" />
          </template>
          <template v-else-if="plan.get(i)?.card === 'sacrifice'">
            <span class="step doom">✕ {{ plan.get(i)!.n }}</span>
          </template>
          <template v-else-if="plan.has(i)">
            <span class="step">{{ plan.get(i)!.n }}</span>
            <RoomIcon
              v-if="!isPath(plan.get(i)!.card)"
              :room="plan.get(i)!.card === 'sacrifice' ? 'sacrificial' : (plan.get(i)!.card as RoomId)"
              :size="15"
            />
          </template>
          <template v-else-if="tile.kind === 'room'">
            <RoomIcon :room="tile.room" :size="20" />
            <span v-if="tile.protected || tile.boosted" class="medal">{{ tile.protected ? "◆" : "" }}{{ tile.boosted ? "+" : "" }}</span>
            <span class="tier" :class="{ fixed: states.get(i)?.fixed }">{{ ROMAN[(states.get(i)?.tier ?? 1) - 1] }}</span>
          </template>
          <span v-else-if="tile.kind === 'entrance'" class="name small entrance-mark">In</span>
          <span v-else-if="tile.kind === 'architect'" class="name small">Arch</span>
        </span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.console {
  position: relative;
  flex: none;
  /* Wing colours: only on the temple board, its legend and lists (DESIGN.md). */
}
.wall {
  position: absolute;
  inset: 0;
  overflow: visible;
}
.wall polygon {
  fill: var(--wood-0);
  stroke: var(--grain-strong);
  stroke-width: 8;
  stroke-linejoin: round;
}
.grid {
  position: absolute;
  inset: 0;
}
.door {
  position: absolute;
  transform: translate(-50%, -50%) rotate(45deg);
  width: 36px;
  height: 36px;
  border: 2px solid var(--text-2);
  border-radius: 4px;
  background: var(--wood-3);
  display: grid;
  place-items: center;
}
.door span {
  transform: rotate(-45deg);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: var(--text);
}
.tile {
  --wing: var(--text-3);
  position: absolute;
  width: 38px;
  height: 38px;
  padding: 0;
  transform: translate(-50%, -50%) rotate(45deg);
  border: 1px solid var(--grain);
  border-radius: 4px;
  background: var(--wood-1);
  color: var(--text);
  cursor: pointer;
  transition: border-color var(--fast) var(--ease), background var(--fast) var(--ease);
}
.tile:hover,
.tile.picked {
  border-color: var(--brass);
}
.tile.pinned {
  border-color: var(--brass);
  box-shadow: inset 0 0 0 2px var(--brass);
}
.tile:focus-visible {
  outline: 2px solid var(--brass);
  outline-offset: 1px;
}
.face {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 2px;
  transform: rotate(-45deg);
  line-height: 1;
}
.name {
  font-size: 11px;
  font-weight: 650;
  letter-spacing: 0.01em;
}
.name.small {
  font-size: 10px;
}
.tile.off:not(.editing) {
  visibility: hidden;
}
.tile.road {
  border-color: var(--grain-strong);
  background: var(--wood-3);
}
.tile.open {
  border: 1px dashed var(--text-3);
}
.tile.doorstep {
  border: 2px solid var(--text-2);
}
.tile.path {
  border-color: var(--grain-strong);
  background: var(--wood-2);
}
/* Corridors: a hub and one arm toward each built neighbour, as the game draws Paths. */
.arms {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.arms i {
  position: absolute;
  background: var(--brass);
}
.hub {
  inset: 32%;
}
.arm.up,
.arm.down {
  left: 32%;
  right: 32%;
}
.arm.left,
.arm.right {
  top: 32%;
  bottom: 32%;
}
.arm.up {
  top: -2px;
  bottom: 50%;
}
.arm.down {
  top: 50%;
  bottom: -2px;
}
.arm.left {
  left: -2px;
  right: 50%;
}
.arm.right {
  left: 50%;
  right: -2px;
}
.planned-arms i {
  background: var(--label-edge);
}
.entrance-mark {
  position: relative;
  padding: 1px 3px;
  border-radius: 3px;
  background: var(--wood-4);
}
.tile.entrance {
  border: 2px solid var(--text-2);
  background: var(--wood-4);
}
.tile.architect {
  border: 2px solid var(--text-2);
  background: var(--wood-3);
}
.tile.room {
  border-color: color-mix(in srgb, var(--wing) 75%, var(--wood-2));
  background: color-mix(in srgb, var(--wing) 30%, var(--wood-2));
}
.tile.cut {
  border-style: dashed;
  border-color: var(--warn);
  opacity: 0.7;
}
.tile.broken {
  border-color: var(--avoid-edge);
  background: var(--avoid-fill);
  color: var(--avoid);
}
.tile.planned {
  border: 1px solid var(--label-edge);
  background: var(--label);
  color: var(--ink);
}
.tile.later {
  opacity: 0.55;
}
.tile.now {
  z-index: 2;
  opacity: 1;
  box-shadow:
    0 0 0 2px var(--brass),
    0 0 18px 4px color-mix(in srgb, var(--brass) 60%, transparent);
  animation: glow 1.4s ease-in-out infinite alternate;
}
@keyframes glow {
  from {
    box-shadow:
      0 0 0 2px var(--brass),
      0 0 6px 1px color-mix(in srgb, var(--brass) 40%, transparent);
  }
  to {
    box-shadow:
      0 0 0 2px var(--brass),
      0 0 20px 6px color-mix(in srgb, var(--brass) 70%, transparent);
  }
}
@media (prefers-reduced-motion: reduce) {
  .tile.now {
    animation: none;
  }
}
.tile.doomed {
  border: 2px solid var(--avoid);
}
.step.doom {
  padding: 0 3px;
  background: var(--avoid);
  color: var(--wood-0, #111);
}
.tier.fixed {
  text-decoration: underline;
  text-underline-offset: 2px;
}
.tier {
  font-family: Georgia, "Times New Roman", serif;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.04em;
  line-height: 1;
}
.step {
  display: grid;
  place-items: center;
  min-width: 15px;
  height: 15px;
  border-radius: 8px;
  background: var(--ink);
  color: var(--label);
  font-size: 10px;
  font-weight: 700;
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
.tile.powered .arms i { background: var(--avoid); }
.tile.open { border: 2px dashed var(--ok); background: var(--ok-fill); }
.tile.open:not(.empty) { outline: 2px solid var(--ok); }
.tile.off.editing { border-style: dotted; opacity: .5; }
.tile.pinned, .tile:hover { border-color: var(--label); }
.medal { position: absolute; right: -3px; top: 8px; color: var(--label); font-weight: bold; font-size: 12px; }
.tile.room .face { gap: 0; }
.tile.room .face svg { color: color-mix(in srgb, var(--wing) 60%, white); }
.route-dot { width:10px; height:10px; background:var(--brass); border:2px solid var(--wood-0); border-radius:50%; }
</style>
