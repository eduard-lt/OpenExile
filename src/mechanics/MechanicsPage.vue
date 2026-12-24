<script setup lang="ts">
// The Mechanics overview: every mechanic as a picture, on four shelves.
import PageHeader from "../ui/PageHeader.vue";
import PinButton from "../ui/PinButton.vue";
import MechanicArt from "./MechanicArt.vue";
import { mechanics, pageOf, shelves } from "./list.ts";

const emit = defineEmits<{ navigate: [page: string] }>();
</script>

<template>
  <div class="overview">
    <PageHeader title="Mechanics">
      Pick what you found. Every page starts with a picture, then what to do.
    </PageHeader>

    <section v-for="shelf in shelves" :key="shelf.id" :aria-labelledby="`shelf-${shelf.id}`">
      <h2 :id="`shelf-${shelf.id}`">{{ shelf.name }}</h2>
      <ul>
        <li v-for="entry in mechanics.filter((m) => m.shelf === shelf.id)" :key="entry.id">
          <button
            type="button"
            class="tile"
            :style="{ '--mechanic': entry.colour }"
            @click="emit('navigate', pageOf(entry.id))"
          >
            <span class="ground">
              <MechanicArt :name="entry.id" :size="56" />
              <span v-if="entry.tool" class="tool">{{ entry.tool }}</span>
            </span>
            <strong>{{ entry.name }}</strong>
            <span class="line">{{ entry.line }}</span>
          </button>
          <PinButton :id="pageOf(entry.id)" :name="entry.name" class="tile-pin" />
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.overview {
  max-width: 1100px;
}

section + section {
  margin-top: var(--s5);
}

h2 {
  margin: 0 0 var(--s2);
  font-size: var(--text-lg);
  font-weight: 600;
  line-height: 1.3;
}

ul {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(196px, 1fr));
  gap: var(--s3);
  margin: 0;
  padding: 0;
  list-style: none;
}

li {
  position: relative;
}

/* Like the rail: the pin shows once it is set, or when the tile is pointed at. */
.tile-pin {
  position: absolute;
  top: 6px;
  left: 6px;
}

li:not(:hover, :focus-within) .tile-pin[aria-pressed="false"] {
  opacity: 0;
}

.tile {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  padding: 0 0 var(--s3);
  overflow: hidden;
  border: 1px solid var(--grain);
  border-radius: var(--radius);
  background: var(--wood-2);
  color: var(--text);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition:
    background var(--fast) var(--ease),
    border-color var(--fast) var(--ease);
}

.tile:hover {
  border-color: var(--text-3);
  background: var(--wood-3);
}

.ground {
  position: relative;
  display: grid;
  place-items: end center;
  height: 100px;
  padding-bottom: 10px;
  margin-bottom: 10px;
  background: color-mix(in srgb, var(--mechanic) 12%, transparent);
  color: var(--mechanic);
  transition: background var(--fast) var(--ease);
}

.tile:hover .ground {
  background: color-mix(in srgb, var(--mechanic) 20%, transparent);
}

.tool {
  position: absolute;
  top: var(--s2);
  right: var(--s2);
  padding: 1px 7px;
  border-radius: 4px;
  background: var(--wood-0);
  color: var(--text-2);
  font-size: var(--text-xs);
}

strong,
.line {
  padding: 0 var(--s3);
}

strong {
  font-weight: 600;
}

.line {
  color: var(--text-2);
  font-size: var(--text-xs);
}
</style>
