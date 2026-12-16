<script setup lang="ts">
import Icon from "./Icon.vue";

// A message about the app's state that the player should read: a problem to fix (warn),
// a failed action (error) or a hint (info). Errors are announced at once.
withDefaults(defineProps<{ tone?: "info" | "warn" | "error" }>(), { tone: "info" });
</script>

<template>
  <div class="notice" :class="tone" :role="tone === 'info' ? 'status' : 'alert'">
    <Icon :name="tone === 'info' ? 'info' : 'warn'" />
    <div class="body"><slot /></div>
  </div>
</template>

<style scoped>
.notice {
  display: flex;
  gap: var(--s2);
  align-items: flex-start;
  padding: var(--s2) var(--s3);
  border: 1px solid var(--grain-strong);
  border-radius: var(--radius-sm);
  background: var(--wood-2);
  color: var(--text-2);
  font-size: var(--text-sm);
}

.notice .icon {
  margin-top: 2px;
}

.body {
  min-width: 0;
  overflow-wrap: anywhere;
}

.warn {
  border-color: #6b5226;
  background: var(--warn-fill);
  color: var(--warn);
}

.error {
  border-color: var(--avoid-edge);
  background: var(--avoid-fill);
  color: var(--avoid);
}
</style>
