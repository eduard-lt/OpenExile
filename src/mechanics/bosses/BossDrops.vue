<script setup lang="ts">
// "Worth money" for bosses: the dearest things only a boss drops, and which boss.
import { computed } from "vue";
import { formatPrice } from "../../economy/format.ts";
import Group from "../../ui/Group.vue";
import MechanicArt from "../MechanicArt.vue";
import { mechanic } from "../list.ts";
import { dearestDrops } from "./bosses.ts";
import { failed, league, loading, prices, source } from "./state.ts";

const drops = computed(() => dearestDrops(prices.value));
</script>

<template>
  <Group v-if="!failed || drops.length" id="boss-drops" title="Worth money">
    <h3>Dearest boss drops today</h3>
    <p v-if="!drops.length">{{ loading ? "Loading today's prices…" : "No prices for boss drops today." }}</p>
    <ol v-else>
      <li v-for="{ name, boss, price } in drops" :key="name">
        <MechanicArt :name="boss.glyph" :size="22" :style="{ color: mechanic(boss.mechanic ?? 'bosses')!.colour }" />
        <span>{{ name }}</span>
        <span class="boss">{{ boss.name }}</span>
        <strong v-if="league">{{ formatPrice(price, league).main }}</strong>
      </li>
    </ol>
    <p v-if="drops.length" class="faint">{{ source }}</p>
  </Group>
</template>

<style scoped>
h3 {
  margin: 0 0 var(--s2);
  color: var(--text-3);
  font-size: var(--text-xs);
  font-weight: 600;
}

ol {
  display: grid;
  gap: var(--s2);
  margin: 0;
  padding: 0;
  list-style: none;
}

li {
  display: grid;
  grid-template-columns: 22px minmax(0, 200px) 1fr auto;
  align-items: center;
  gap: var(--s3);
}

.boss {
  color: var(--text-2);
  font-size: var(--text-sm);
}

strong {
  font-weight: 600;
}

p {
  margin: var(--s2) 0;
  color: var(--text-2);
}

.faint {
  color: var(--text-3);
  font-size: var(--text-xs);
}

@container mechanic (max-width: 639px) {
  li {
    grid-template-columns: 22px 1fr auto;
    gap: 0 var(--s3);
  }

  .boss {
    grid-row: 2;
    grid-column: 2;
  }
}
</style>
