<script setup lang="ts">
import type { ItemCheck, Outcome } from "./regex/item-verdict.ts";
import Icon from "./ui/Icon.vue";

// Whether the hovered waystone, tablet or relic fits the player's saved searches, over its
// price. Read-only: it only describes; the player decides.
defineProps<{ check: ItemCheck }>();

const MOST = 5;
const looks: Record<Outcome, { icon: "check" | "warn" | "info"; label: string }> = {
  fits: { icon: "check", label: "Fits" },
  avoid: { icon: "warn", label: "Avoid" },
  missing: { icon: "info", label: "Not wanted" },
  unsure: { icon: "warn", label: "Check it" },
};
const pages = { waystones: "Waystones", tablets: "Tablets", relics: "Relics" };
</script>

<template>
  <section class="verdicts" aria-label="Your saved searches">
    <p v-if="!check.verdicts.length" class="none">
      Save a search on the {{ pages[check.kind] }} page to see here if an item fits it.
    </p>
    <ul v-else>
      <li v-for="verdict in check.verdicts.slice(0, MOST)" :key="verdict.name" :class="verdict.outcome">
        <span class="mark"><Icon :name="looks[verdict.outcome].icon" /> {{ looks[verdict.outcome].label }}</span>
        <span class="name">{{ verdict.name }}</span>
        <span class="reason">{{ verdict.reason }}</span>
      </li>
    </ul>
    <p v-if="check.verdicts.length > MOST" class="none">{{ check.verdicts.length - MOST }} more saved searches</p>
  </section>
</template>

<style scoped>
ul {
  display: grid;
  gap: var(--s2);
  margin: 0;
  padding: 0;
  list-style: none;
}

li {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  column-gap: var(--s2);
  align-items: baseline;
  font-size: var(--text-sm);
}

.mark {
  display: inline-flex;
  align-items: center;
  gap: var(--s1);
  color: var(--text-2);
  font-weight: 600;
}

.name {
  overflow-wrap: anywhere;
  font-weight: 600;
}

.reason {
  grid-column: 2;
  overflow-wrap: anywhere;
  color: var(--text-2);
}

.fits .mark {
  color: var(--ok);
}

.avoid .mark {
  color: var(--avoid);
}

.unsure .mark {
  color: var(--warn);
}

.none {
  margin: 0;
  color: var(--text-3);
  font-size: var(--text-sm);
}

ul + .none {
  margin-top: var(--s2);
}
</style>
