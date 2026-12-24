<script setup lang="ts">
// The two kinds of Breach side by side: in one the monsters come from a growing ring, in the
// other they run to its centre.
import MechanicArt from "../MechanicArt.vue";

/** Points on a circle around the centre of an 128 by 128 picture. */
const around = (count: number, radius: number, turn = 0) =>
  Array.from({ length: count }, (_, i) => {
    const angle = ((i + turn) * 2 * Math.PI) / count;
    return { x: 64 + radius * Math.cos(angle), y: 64 + radius * Math.sin(angle), degrees: (angle * 180) / Math.PI };
  });
</script>

<template>
  <div class="picture">
    <div class="kinds">
      <figure>
        <div class="scene">
          <svg viewBox="0 0 128 128" aria-hidden="true">
            <circle class="ring open" cx="64" cy="64" r="62" />
            <path
              v-for="p in around(4, 32, 0.5)"
              :key="p.degrees"
              class="arrow own"
              d="M0 0H17M11 -6L17 0L11 6"
              :transform="`translate(${p.x} ${p.y}) rotate(${p.degrees})`"
            />
            <circle v-for="p in around(8, 55)" :key="p.degrees" class="monster" :cx="p.x" :cy="p.y" r="4" />
          </svg>
          <MechanicArt name="hand" :size="32" class="centre" />
          <span class="bar" aria-hidden="true"><i /></span>
        </div>
        <figcaption>
          <strong>Unstable Breach</strong>
          <span>The ring grows. Kill to hold it open.</span>
          <span>Bar full: Rares come to the centre, sometimes with Vruun.</span>
        </figcaption>
      </figure>
      <figure>
        <div class="scene">
          <svg viewBox="0 0 128 128" aria-hidden="true">
            <circle class="ring wall" cx="64" cy="64" r="54" />
            <path
              v-for="p in around(4, 41)"
              :key="p.degrees"
              class="arrow"
              d="M0 0H17M11 -6L17 0L11 6"
              :transform="`translate(${p.x} ${p.y}) rotate(${p.degrees + 180})`"
            />
            <circle v-for="p in around(8, 38, 0.5)" :key="p.degrees" class="monster" :cx="p.x" :cy="p.y" r="4" />
          </svg>
          <MechanicArt name="shield" :size="30" class="centre ally" />
        </div>
        <figcaption>
          <strong>Breach Hive</strong>
          <span>Run through the walls to Ailith.</span>
          <span>Waves run at Ailith from every side. Keep Ailith alive until it closes.</span>
        </figcaption>
      </figure>
    </div>
    <p class="feeds">
      <MechanicArt name="tree" :size="32" />
      <span>
        <strong>Both feed the Genesis Tree: Hiveblood, Wombgifts and Splinters</strong>
        <small>Monastery of the Keepers, south on the Atlas</small>
      </span>
    </p>
  </div>
</template>

<style scoped>
.picture {
  border: 1px solid var(--grain);
  border-radius: var(--radius);
  background: var(--wood-2);
}

.kinds {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
  gap: var(--s4) var(--s5);
  padding: var(--s4);
}

figure {
  display: grid;
  grid-template-columns: 128px 1fr;
  gap: var(--s5);
  margin: 0;
}

.scene {
  position: relative;
  display: grid;
  align-content: start;
  gap: var(--s2);
}

.ring {
  fill: color-mix(in srgb, var(--mechanic) 12%, var(--wood-1));
  stroke: var(--mechanic);
  stroke-width: 2;
}

.wall {
  fill: var(--wood-1);
  stroke-width: 16;
  stroke-opacity: 0.45;
}

.arrow {
  fill: none;
  stroke: var(--text);
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.own {
  stroke: var(--mechanic);
}

.monster {
  fill: var(--text);
}

.centre {
  position: absolute;
  top: 64px;
  left: 64px;
  color: var(--text);
  transform: translate(-50%, -50%);
}

.ally {
  color: var(--ok);
}

.bar {
  height: 8px;
  margin: 0 var(--s3);
  overflow: hidden;
  border-radius: 4px;
  background: var(--wood-4);
}

.bar i {
  display: block;
  width: 72%;
  height: 100%;
  background: var(--label);
}

figcaption {
  display: grid;
  align-content: start;
  gap: 6px;
  padding-top: var(--s3);
  color: var(--text-2);
}

figcaption strong {
  color: var(--text);
  font-size: var(--text-lg);
  font-weight: 600;
}

.feeds {
  display: flex;
  align-items: center;
  gap: var(--s3);
  margin: 0 var(--s4);
  padding: 10px 0;
  border-top: 1px solid var(--grain);
}

.feeds .art {
  color: var(--mechanic);
}

.feeds span {
  display: grid;
}

.feeds strong {
  font-weight: 600;
}

small {
  color: var(--text-2);
  font-size: var(--text-xs);
}
</style>
