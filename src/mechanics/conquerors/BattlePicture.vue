<script setup lang="ts">
// The battlefield in one look: two rows each, the player's way round to the enemy's back row,
// and which troops "adjacent" and "aligned" reach.
import MechanicArt from "../MechanicArt.vue";
import type { GlyphName } from "../glyphs.ts";

const rows: { name: string; who: string; mine: boolean; troops: GlyphName[] }[] = [
  { name: "Their back row", who: "Archers, casters", mine: false, troops: ["bow", "staff", "staff", "bow"] },
  { name: "Their front row", who: "Shields, melee", mine: false, troops: ["sword", "shield", "shield", "sword"] },
  { name: "Your front row", who: "Shields, melee", mine: true, troops: ["sword", "shield", "shield", "sword"] },
  { name: "Your back row", who: "Archers, healers", mine: true, troops: ["bow", "heart", "staff", "bow"] },
];

// Eight places, four to a row; the troop itself stands on the sixth.
const reaches = [
  { name: "Adjacent", text: "The ones touching it", cells: [1, 4, 6] },
  { name: "Aligned", text: "Its whole row and column", cells: [1, 4, 6, 7] },
];
</script>

<template>
  <div class="picture">
    <div class="battle">
      <ol class="rows">
        <li v-for="row in rows" :key="row.name" :class="{ mine: row.mine }">
          <span class="words"><strong>{{ row.name }}</strong><span>{{ row.who }}</span></span>
          <span v-for="(glyph, i) in row.troops" :key="i" class="troop"><MechanicArt :name="glyph" :size="26" /></span>
        </li>
      </ol>
      <div class="way">
        <svg viewBox="0 0 48 200" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 178C54 178 54 22 6 22" />
        </svg>
        <svg class="tip" width="12" height="16" viewBox="0 0 12 16" aria-hidden="true"><path d="M10 1L2 8L10 15" /></svg>
        <strong>You<span class="visually-hidden"> go round to their back row</span></strong>
      </div>
    </div>
    <div class="reach">
      <p>Some troops help or hurt only these:</p>
      <div v-for="reach in reaches" :key="reach.name" class="mini">
        <span class="cells" aria-hidden="true">
          <i v-for="cell in 8" :key="cell" :class="{ self: cell === 6, on: reach.cells.includes(cell - 1) }"></i>
        </span>
        <span class="words"><strong>{{ reach.name }}</strong><span>{{ reach.text }}</span></span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.picture {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: var(--s4) var(--s6);
  padding: var(--s4);
  border: 1px solid var(--grain);
  border-radius: var(--radius);
  background: var(--wood-2);
}

.battle {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 64px;
  gap: 6px;
}

.rows {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.rows li {
  display: grid;
  grid-template-columns: 118px repeat(4, minmax(0, 1fr));
  gap: 6px;
  align-items: center;
  color: var(--text-2);
}

.rows li:nth-child(3) {
  margin-top: 14px;
}

.words {
  display: grid;
  gap: 2px;
  font-size: var(--text-sm);
}

.words strong {
  font-weight: 600;
}

.words span {
  color: var(--text-3);
  font-size: var(--text-xs);
}

.mine strong {
  color: var(--text);
}

.troop {
  display: grid;
  place-items: center;
  height: 44px;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  background: var(--wood-3);
}

.rows li:first-child .troop {
  border-color: var(--label-edge);
}

.mine .troop {
  background: color-mix(in srgb, var(--mechanic) 16%, transparent);
  color: var(--mechanic);
}

.way {
  position: relative;
}

.way svg:first-child {
  width: 48px;
  height: 100%;
}

.way path {
  fill: none;
  stroke: var(--label);
  stroke-width: 2.5;
  stroke-linecap: round;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
}

.way svg:first-child path {
  stroke-dasharray: 7 8;
}

.way .tip {
  position: absolute;
  top: calc(11% - 8px);
  left: 0;
}

.way strong {
  position: absolute;
  top: 50%;
  left: 20px;
  padding: 3px 9px;
  border-radius: var(--radius-sm);
  background: var(--label);
  color: var(--ink);
  font-size: var(--text-sm);
  font-weight: 600;
  transform: translateY(-50%);
}

.reach {
  display: grid;
  gap: var(--s4);
  align-content: center;
}

.reach p {
  margin: 0;
  color: var(--text-2);
  font-size: var(--text-sm);
}

.mini {
  display: flex;
  gap: var(--s4);
  align-items: center;
}

.mini strong {
  font-size: var(--text-md);
}

.cells {
  display: grid;
  flex: none;
  grid-template-columns: repeat(4, 26px);
  gap: 4px;
}

.cells i {
  height: 26px;
  border-radius: 4px;
  background: var(--wood-3);
}

.cells .on {
  background: color-mix(in srgb, var(--mechanic) 75%, transparent);
}

.cells .self {
  background: var(--label);
}

@container mechanic (max-width: 759px) {
  .picture {
    grid-template-columns: minmax(0, 1fr);
  }
}

@container mechanic (max-width: 479px) {
  .rows li {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }

  .rows .words {
    display: flex;
    grid-column: 1 / -1;
    gap: var(--s2);
    align-items: baseline;
  }

  .way .tip {
    top: calc(11% + 6px);
  }
}
</style>
