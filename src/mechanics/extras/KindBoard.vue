<script setup lang="ts">
// Every kind of a thing, sorted into lanes by what to do with it. `columns` is how many tiles
// a lane has side by side in a wide window; the lane is that much wider too.
import type { Lane } from "./boards.ts";
import ExtraArt from "./ExtraArt.vue";

defineProps<{ id: string; lanes: Lane[]; columns: number[] }>();
</script>

<template>
  <div class="lanes" :style="{ '--lanes': columns.map((n) => `minmax(0, ${n}fr)`).join(' ') }">
    <section v-for="(lane, i) in lanes" :key="lane.id" :class="lane.tone" :aria-labelledby="`${id}-${lane.id}`">
      <h3 :id="`${id}-${lane.id}`"><ExtraArt :name="lane.art" :size="20" />{{ lane.name }}</h3>
      <ul :style="{ '--columns': columns[i] }">
        <li v-for="kind in lane.kinds" :key="kind.name">
          <ExtraArt :name="kind.art" />
          <div><strong>{{ kind.name }}</strong><span>{{ kind.gives }}</span></div>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.lanes {
  display: grid;
  gap: var(--s4) 14px;
  margin-bottom: var(--s2);
}

section {
  border-top: 3px solid var(--text-2);
}

.ok {
  border-color: var(--ok);
}

.avoid {
  border-color: var(--avoid);
}

h3 {
  display: flex;
  gap: var(--s2);
  align-items: center;
  margin: var(--s2) 0;
  color: var(--text-2);
  font-size: var(--text-md);
  font-weight: 600;
}

.ok h3 {
  color: var(--ok);
}

.avoid h3 {
  color: var(--avoid);
}

ul {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

li {
  display: flex;
  gap: 10px;
  align-items: center;
  min-height: 48px;
  padding: 5px 10px;
  border-radius: var(--radius-sm);
  background: var(--wood-3);
}

li svg {
  color: var(--text-2);
}

li div {
  display: grid;
  min-width: 0;
}

strong {
  font-weight: 600;
  line-height: 1.3;
}

li span {
  color: var(--text-2);
  font-size: var(--text-xs);
}

@container mechanic (min-width: 640px) {
  .lanes {
    grid-template-columns: var(--lanes);
  }

  ul {
    grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
  }
}
</style>
