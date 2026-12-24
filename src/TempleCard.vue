<script setup lang="ts">
import { loadBoard, cardName, isPath, openTiles, poweredPaths, roadTiles, roomStates, shapeOf } from "./temple/board.ts";
import { importReading, nextMove, type TempleReading } from "./temple/import.ts";
import { restorePlanner } from "./temple/saved.ts";
import { ROOM, type RoomId } from "./temple/rules.ts";
import PathGlyph from "./pages/temple/PathGlyph.vue";
import RoomIcon from "./pages/temple/RoomIcon.vue";
import TempleBoard from "./pages/temple/TempleBoard.vue";

// The Temple Console reading in the overlay: the board as the app read it, so the player can
// see it is right, and the first card to play. The planner in the main window has the rest.
// Read-only; the player places the card in the game. Made anew for every reading.
const props = defineProps<{ reading: TempleReading }>();

const saved = restorePlanner();
const read = importReading({ ...saved, board: loadBoard(saved.board) }, props.reading);
const options = { goal: saved.goal, tier4: read.tier4, arteries: saved.arteries };
const states = roomStates(read.board, options);
const next = nextMove(read, options);
const plan = new Map(next ? [[next.index, { n: 1, card: next.card }]] : []);
const wing = (card: string) => `wing-${ROOM.get(card as RoomId)?.wing ?? "special"}`;
</script>

<template>
  <section class="temple-card" aria-label="Your temple">
    <div class="board">
      <TempleBoard
        :board="read.board"
        :power="poweredPaths(read.board, states)"
        :editing="false"
        :states="states"
        :plan="plan"
        :open="next ? new Set() : new Set(openTiles(read.board))"
        :road="roadTiles(read.board)"
        :show-road="false"
        :picked="null"
        :pinned="null"
        :current="next?.index ?? null"
        :targets="[]"
        :route="[]"
      />
    </div>
    <div v-if="next" class="next">
      <strong>Next: {{ cardName(next.card) }}</strong>
      <span v-if="next.reasons[0]">{{ next.reasons[0] }}</span>
    </div>
    <ul v-if="read.hand.length" class="chips" aria-label="Room Cards">
      <li v-for="(card, k) in read.hand" :key="k" :class="wing(card)" :title="cardName(card)">
        <PathGlyph v-if="isPath(card)" :shape="shapeOf(card)" :size="16" />
        <RoomIcon v-else :room="card === 'sacrifice' ? 'sacrificial' : card" :size="18" />
      </li>
    </ul>
    <ul v-if="read.medals.length" class="chips" aria-label="Medallions">
      <li v-for="(drop, k) in read.medals" :key="k" :class="wing(drop.room ?? '')">
        <RoomIcon v-if="drop.room" :room="drop.room" />
        {{ drop.room ? ROOM.get(drop.room)!.tiers[0] : drop.medal }}
      </li>
    </ul>
    <p v-for="note in read.notes" :key="note" class="note">{{ note }}</p>
  </section>
</template>

<style scoped>
.temple-card {
  display: grid;
  gap: var(--s2);
  /* Wing colours: only on the temple board and its cards (see DESIGN.md). */
  --wing-barracks: #7f9bb8;
  --wing-forge: #c28752;
  --wing-flesh: #c47b8c;
  --wing-arcane: #9c87cf;
  --wing-power: #67aba1;
  --wing-special: #a99f8c;
}

/* The planner's board, smaller. */
.board {
  zoom: 0.62;
  display: grid;
  justify-content: center;
  padding: 16px 0 20px;
}

.next {
  display: grid;
  padding: var(--s2) var(--s3);
  border-radius: var(--radius-sm);
  background: var(--label);
  color: var(--ink);
}

.next span {
  color: var(--ink-2);
  font-size: var(--text-xs);
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.chips li {
  display: flex;
  gap: 6px;
  align-items: center;
  min-height: 28px;
  padding: 0 var(--s2);
  border: 1px solid var(--grain-strong);
  border-radius: var(--radius-sm);
  background: var(--wood-3);
  font-size: var(--text-xs);
}

.chips :deep(svg) {
  color: var(--wing, var(--text-2));
}

.wing-barracks { --wing: var(--wing-barracks); }
.wing-forge { --wing: var(--wing-forge); }
.wing-flesh { --wing: var(--wing-flesh); }
.wing-arcane { --wing: var(--wing-arcane); }
.wing-power { --wing: var(--wing-power); }
.wing-special { --wing: var(--wing-special); }

.note {
  margin: 0;
  padding: var(--s2) var(--s3);
  border-radius: var(--radius-sm);
  background: var(--warn-fill);
  color: var(--warn);
  font-size: var(--text-sm);
}
</style>
