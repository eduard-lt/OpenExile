<script setup lang="ts">
// Three round-10 bosses, three Fates, one door.
import TrialArt from "./TrialArt.vue";

const FATES = [
  { boss: "Uxmal", fate: "Cowardly Fate" },
  { boss: "Bahlak", fate: "Deadly Fate" },
  { boss: "Chetza", fate: "Victorious Fate" },
];
</script>

<template>
  <ul class="fates" aria-label="Round 10 bosses and their Fates open the Trialmaster">
    <li v-for="each in FATES" :key="each.boss"><strong>{{ each.boss }}</strong><span>{{ each.fate }}</span></li>
    <li class="door"><TrialArt name="door" :size="28" /><strong>The Trialmaster</strong><span>Points 7 and 8</span></li>
  </ul>
</template>

<style scoped>
.fates {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  margin: 0 0 var(--s2);
  padding: 0;
  list-style: none;
}

li {
  position: relative;
  display: grid;
  align-content: center;
  padding: 6px 10px;
  border-radius: var(--radius-sm);
  background: var(--wood-3);
}

strong {
  font-size: var(--text-sm);
  font-weight: 600;
}

span {
  color: var(--text-2);
  font-size: var(--text-xs);
}

.door {
  grid-column: 1 / -1;
  grid-template-columns: 28px 1fr;
  column-gap: 10px;
  border: 1px solid var(--mechanic);
}

.door svg {
  grid-row: span 2;
  align-self: center;
  color: var(--mechanic);
}

@container mechanic (min-width: 640px) {
  .fates {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 28px;
  }

  li + li::before {
    position: absolute;
    top: 50%;
    right: calc(100% + 1px);
    width: 28px;
    color: var(--text-3);
    font-size: var(--text-lg);
    text-align: center;
    transform: translateY(-50%);
    content: "+" / "";
  }

  .door {
    grid-column: auto;
  }

  li.door::before {
    content: "=" / "";
  }
}
</style>
