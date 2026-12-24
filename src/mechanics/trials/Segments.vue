<script setup lang="ts" generic="T extends string">
// A choice between two views, the chosen one on an ivory label.
defineProps<{ options: readonly { id: T; name: string }[]; label: string }>();
const chosen = defineModel<T>({ required: true });
</script>

<template>
  <div class="segments" role="group" :aria-label="label">
    <button v-for="option in options" :key="option.id" type="button" :aria-pressed="chosen === option.id" @click="chosen = option.id">
      {{ option.name }}
    </button>
  </div>
</template>

<style scoped>
.segments {
  display: inline-flex;
  max-width: 100%;
  padding: 2px;
  border: 1px solid var(--grain-strong);
  border-radius: var(--radius-sm);
  background: var(--wood-0);
}

button {
  min-height: 28px;
  padding: 0 var(--s3);
  border: 1px solid transparent;
  border-radius: 4px;
  background: transparent;
  color: var(--text-2);
  font: inherit;
  font-size: var(--text-sm);
  cursor: pointer;
}

button:hover {
  background: var(--wood-3);
  color: var(--text);
}

button[aria-pressed="true"] {
  border-color: var(--label-edge);
  background: var(--label);
  color: var(--ink);
  font-weight: 600;
}
</style>
