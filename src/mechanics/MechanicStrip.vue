<script setup lang="ts">
// The tabs on top of every mechanic page: back to the overview, then one picture per
// mechanic, with a line between shelves. Its name shows under the mouse or the focus.
import MechanicArt from "./MechanicArt.vue";
import { mechanics, pageOf, shelves } from "./list.ts";

defineProps<{ current: string }>();
const emit = defineEmits<{ navigate: [page: string] }>();
</script>

<template>
  <nav class="strip" aria-label="Mechanics">
    <button type="button" class="tab" aria-label="All mechanics" @click="emit('navigate', 'mechanics')">
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
        <path d="M3 3h5v5H3zM12 3h5v5h-5zM3 12h5v5H3zM12 12h5v5h-5z" fill="none" stroke="currentColor" stroke-width="1.5" />
      </svg>
      <span class="name">All mechanics</span>
    </button>
    <div v-for="shelf in shelves" :key="shelf.id" class="shelf">
      <button
        v-for="entry in mechanics.filter((m) => m.shelf === shelf.id)"
        :key="entry.id"
        type="button"
        class="tab"
        :aria-label="entry.name"
        :aria-current="entry.id === current ? 'page' : undefined"
        @click="emit('navigate', pageOf(entry.id))"
      >
        <MechanicArt :name="entry.id" :size="22" />
        <span class="name">{{ entry.name }}</span>
      </button>
    </div>
  </nav>
</template>

<style scoped>
.strip {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 0;
  margin-bottom: 20px;
}

.shelf {
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
  margin-left: 5px;
  padding-left: 5px;
  background: linear-gradient(var(--grain-strong), var(--grain-strong)) 0 50% / 1px 18px no-repeat;
}

.tab {
  position: relative;
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--text-2);
  cursor: pointer;
}

.tab:hover {
  background: var(--wood-3);
  color: var(--text);
}

.tab[aria-current="page"] {
  border-color: var(--label-edge);
  background: var(--label);
  color: var(--ink);
}

.name {
  position: absolute;
  z-index: 3;
  top: calc(100% + 4px);
  left: 50%;
  display: none;
  padding: 3px var(--s2);
  border: 1px solid var(--grain-strong);
  border-radius: var(--radius-sm);
  background: var(--wood-0);
  color: var(--text);
  font-size: var(--text-xs);
  white-space: nowrap;
  transform: translateX(-50%);
  pointer-events: none;
}

.tab:hover .name,
.tab:focus-visible .name {
  display: block;
}

/* The first ones would leave the window on the left. */
.strip > .tab .name {
  left: 0;
  transform: none;
}
</style>
