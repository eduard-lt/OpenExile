<script setup lang="ts">
// Where each Master is met, seen from the start of the Atlas, and what they are good for.
import MechanicArt from "../MechanicArt.vue";
import { masters } from "./masters.ts";
</script>

<template>
  <div class="map">
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <path d="M50 52L50 18M50 52L36 80M50 52L64 80" />
    </svg>
    <span class="start">Start</span>
    <div v-for="master in masters" :key="master.id" class="master" :class="master.id">
      <span class="back"><span class="ground"><MechanicArt :name="master.glyph" :size="36" /></span></span>
      <span class="words">
        <strong>{{ master.name }}</strong>
        <span>{{ master.meet }}</span>
        <span class="good">{{ master.good }}</span>
      </span>
    </div>
  </div>
</template>

<style scoped>
.map {
  position: relative;
  height: 224px;
  border: 1px solid var(--grain);
  border-radius: var(--radius);
  background: var(--wood-2);
}

svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.map > svg path {
  fill: none;
  stroke: var(--grain-strong);
  stroke-dasharray: 8 7;
  stroke-width: 2;
  vector-effect: non-scaling-stroke;
}

.start {
  position: absolute;
  top: 52%;
  left: 50%;
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  border: 1px solid var(--text-3);
  border-radius: 50%;
  background: var(--wood-3);
  font-size: var(--text-sm);
  font-weight: 600;
  transform: translate(-50%, -50%);
}

/* The picture stands on its spot; the words hang beside it. */
.master {
  position: absolute;
  width: 56px;
  height: 56px;
  transform: translate(-50%, -50%);
}

.jado {
  top: 20%;
  left: 50%;
}

.hilda {
  top: 80%;
  left: 36%;
}

.doryani {
  top: 80%;
  left: 64%;
}

.back {
  display: block;
  border-radius: var(--radius-lg);
  background: var(--wood-2);
}

.ground {
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  border-radius: var(--radius-lg);
  background: color-mix(in srgb, var(--mechanic) 13%, transparent);
  color: var(--mechanic);
}

.ground :deep(svg) {
  position: static;
  width: 36px;
  height: 36px;
}

.words {
  position: absolute;
  top: 50%;
  left: 68px;
  display: grid;
  width: max-content;
  font-size: var(--text-sm);
  line-height: 1.4;
  transform: translateY(-50%);
}

.hilda .words {
  right: 68px;
  left: auto;
  text-align: right;
}

.words strong {
  font-size: var(--text-md);
  font-weight: 600;
}

.good {
  color: var(--text-2);
}

@container mechanic (max-width: 719px) {
  .map {
    height: 330px;
  }

  .map > svg {
    height: 230px;
  }

  .start {
    top: 120px;
  }

  .jado {
    top: 50px;
  }

  .jado .words {
    width: 160px;
  }

  .hilda,
  .doryani {
    top: 190px;
  }

  .hilda .words,
  .doryani .words {
    top: 64px;
    width: 170px;
    text-align: center;
    transform: none;
  }

  .hilda .words {
    right: -14px;
  }

  .doryani .words {
    left: -14px;
  }
}
</style>
