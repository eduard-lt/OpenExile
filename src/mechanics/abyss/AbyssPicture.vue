<script setup lang="ts">
// The picture of an Abyss: the pit and its cracks, and what comes back for what dies there.
import Icon from "../../ui/Icon.vue";
import BoneArt from "./BoneArt.vue";
import { boneGlyphs } from "./glyphs.ts";
import { beside, fissures, marks, order, pit, pitInner, returns } from "./scene.ts";
</script>

<template>
  <div class="picture">
    <svg class="scene" viewBox="0 0 400 210" aria-hidden="true" focusable="false">
      <path v-for="d in fissures" :key="d" class="fissure" :d="d" />
      <path class="pit" :d="pit" />
      <path class="deep" :d="pitInner" />
      <g v-for="({ glyph, x, y }, i) in beside" :key="i" class="beside" :transform="`translate(${x} ${y}) scale(1.0625)`">
        <path class="soft" :d="boneGlyphs[glyph].fill" />
        <path class="line" :d="boneGlyphs[glyph].line" />
      </g>
      <g class="trove" :transform="`translate(${marks[2][0] + 14} ${marks[2][1] - 17})`">
        <path class="soft" :d="boneGlyphs.trove.fill" />
        <path class="line" :d="boneGlyphs.trove.line" />
      </g>
      <g v-for="([x, y], i) in marks" :key="i">
        <circle class="mark" :cx="x" :cy="y" r="11" />
        <text class="number" :x="x" :y="y + 4">{{ i + 1 }}</text>
      </g>
    </svg>

    <table>
      <thead>
        <tr><th scope="col">Dies beside a crack</th><th scope="col">Climbs out of the pit</th></tr>
      </thead>
      <tbody>
        <tr v-for="{ glyph, dies, comes, good } in returns" :key="dies">
          <td><span class="dies"><BoneArt :name="glyph" :size="24" />{{ dies }}</span></td>
          <td :class="{ good }"><span class="comes"><Icon name="right" />{{ comes }}</span></td>
        </tr>
      </tbody>
    </table>

    <ol>
      <li v-for="({ name, text }, i) in order" :key="name">
        <span class="badge" aria-hidden="true">{{ i + 1 }}</span>
        <span class="words"><strong>{{ name }}</strong><span>{{ text }}</span></span>
      </li>
    </ol>
  </div>
</template>

<style scoped>
.picture {
  display: grid;
  grid-template-columns: minmax(0, 400px) minmax(0, 1fr);
  gap: var(--s3) 28px;
  padding: 14px var(--s4) var(--s4);
  border: 1px solid var(--grain);
  border-radius: var(--radius);
  background: var(--wood-2);
}

.scene {
  width: 100%;
  max-width: 400px;
  margin: auto;
}

.fissure {
  fill: var(--mechanic);
  fill-opacity: 0.55;
  stroke: var(--mechanic);
  stroke-linejoin: round;
}

.pit {
  fill: color-mix(in srgb, var(--mechanic) 22%, var(--wood-2));
  stroke: var(--mechanic);
  stroke-width: 1.6;
}

.deep {
  fill: var(--wood-0);
}

.beside {
  color: var(--text-2);
}

.trove {
  color: var(--mechanic);
}

.soft {
  fill: currentColor;
  opacity: 0.28;
}

.line {
  fill: none;
  stroke: currentColor;
  stroke-width: 1.5;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.mark {
  fill: var(--wood-4);
  stroke: var(--mechanic);
  stroke-width: 1.5;
}

.number {
  fill: var(--text);
  font-size: 12px;
  font-weight: 600;
  text-anchor: middle;
}

table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0 5px;
  font-size: var(--text-sm);
  text-align: left;
}

th {
  color: var(--text-2);
  font-size: var(--text-xs);
  font-weight: 600;
}

th:first-child {
  width: 43%;
}

td {
  height: 36px;
  padding: 2px var(--s2);
  background: var(--wood-3);
}

td:first-child {
  border-radius: var(--radius-sm) 0 0 var(--radius-sm);
}

td:last-child {
  border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
  color: var(--text-2);
}

td.good {
  color: var(--text);
  font-weight: 600;
}

.dies,
.comes {
  display: flex;
  gap: var(--s2);
  align-items: center;
}

.dies :deep(svg) {
  color: var(--text-2);
}

.comes :deep(svg) {
  flex: none;
  color: var(--text-3);
}

ol {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  grid-column: 1 / -1;
  gap: var(--s3);
  margin: 0;
  padding: 0;
  list-style: none;
}

li {
  display: flex;
  gap: var(--s2);
  align-items: center;
}

.badge {
  display: grid;
  flex: none;
  place-items: center;
  width: 24px;
  height: 24px;
  border: 1.5px solid var(--mechanic);
  border-radius: 50%;
  background: var(--wood-4);
  font-size: var(--text-xs);
  font-weight: 600;
}

.words {
  display: grid;
}

.words strong {
  font-weight: 600;
}

.words span {
  color: var(--text-2);
  font-size: var(--text-xs);
}

@container mechanic (max-width: 719px) {
  .picture {
    grid-template-columns: minmax(0, 1fr);
  }

  ol {
    grid-row: 2;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--s2);
  }
}
</style>
