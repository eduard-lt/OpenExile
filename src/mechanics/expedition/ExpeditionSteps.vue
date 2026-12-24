<script setup lang="ts">
import Group from "../../ui/Group.vue";
import { EXPEDITION_STEPS as STEPS } from "../drawn.ts";
</script>

<template>
  <Group id="expedition-steps" title="Do this">
    <ol>
      <li v-for="(step, i) in STEPS" :key="step.do">
        <span class="num" aria-hidden="true">{{ i + 1 }}</span>
        <div>
          <strong>{{ step.do }}</strong>
          <p>{{ step.why }}</p>
        </div>
      </li>
    </ol>
  </Group>
</template>

<style scoped>
ol {
  display: grid;
  gap: var(--s4) var(--s5);
  margin: 0 0 var(--s2);
  padding: 0;
  list-style: none;
}

@container (min-width: 640px) {
  ol {
    grid-template-columns: 1fr 1fr;
  }
}

li {
  display: flex;
  gap: var(--s3);
  align-items: center;
}

.num {
  display: grid;
  flex: none;
  place-items: center;
  width: 26px;
  height: 26px;
  border: 1px solid var(--text-2);
  border-radius: 50%;
  background: var(--wood-3);
  font-weight: 600;
}

strong {
  font-weight: 600;
}

p {
  margin: 1px 0 0;
  color: var(--text-2);
  font-size: var(--text-sm);
}
</style>
