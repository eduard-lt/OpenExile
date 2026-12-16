<script setup lang="ts">
import Icon, { type IconName } from "./Icon.vue";

// What a list shows before it has anything in it: what will be here, and the first step.
defineProps<{ icon: IconName; title: string }>();
</script>

<template>
  <div class="empty">
    <span class="mark"><Icon :name="icon" :size="20" /></span>
    <div>
      <p class="title">{{ title }}</p>
      <p v-if="$slots.default" class="text"><slot /></p>
      <div v-if="$slots.action" class="action"><slot name="action" /></div>
    </div>
  </div>
</template>

<style scoped>
.empty {
  display: flex;
  gap: var(--s3);
  align-items: flex-start;
  padding: var(--s4);
  border: 1px dashed var(--grain-strong);
  border-radius: var(--radius);
}

.mark {
  display: grid;
  flex: none;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: var(--radius-sm);
  background: var(--wood-3);
  color: var(--text-2);
}

.title {
  margin: 0;
  font-weight: 600;
}

.text {
  max-width: 60ch;
  margin: 2px 0 0;
  color: var(--text-2);
  font-size: var(--text-sm);
}

.action {
  margin-top: var(--s3);
}
</style>
