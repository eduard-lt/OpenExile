<script setup lang="ts">
// From a mechanic to its boss, one stop under the other.
import MechanicArt from "./MechanicArt.vue";

defineProps<{ stops: string[] }>();
</script>

<template>
  <ol>
    <li v-for="(stop, i) in stops" :key="stop" :class="{ boss: i === stops.length - 1 }">
      <MechanicArt v-if="i === stops.length - 1" name="bosses" :size="20" />
      <span v-else class="dot"></span>
      {{ stop }}
    </li>
  </ol>
</template>

<style scoped>
ol {
  display: grid;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

li {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 30px;
  padding: 0 var(--s2);
  border-radius: var(--radius-sm);
  background: var(--wood-3);
}

/* The thread that joins two stops. */
li + li::before {
  position: absolute;
  bottom: 100%;
  left: 17px;
  width: 2px;
  height: 10px;
  background: var(--grain-strong);
  content: "";
}

.dot {
  flex: none;
  width: 8px;
  height: 8px;
  margin: 0 6px;
  border-radius: 50%;
  background: var(--mechanic);
}

.boss {
  font-weight: 600;
}

.boss .art {
  color: var(--mechanic);
}
</style>
