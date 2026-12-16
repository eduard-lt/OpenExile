<script setup lang="ts">
import { computed } from "vue";
import { label } from "../hotkeys.ts";

// A hotkey drawn as keycaps, such as Ctrl + Shift + F6. Takes the stored form ("KeyA")
// or an already readable one ("Ctrl+V").
const props = withDefaults(defineProps<{ keys: string; empty?: string; size?: "sm" | "md" }>(), {
  empty: "Not set",
  size: "md",
});
const parts = computed(() => (props.keys ? label(props.keys).split("+") : []));
</script>

<template>
  <span v-if="parts.length" class="keycaps" :class="size">
    <template v-for="(part, index) in parts" :key="index">
      <span v-if="index > 0" class="plus" aria-hidden="true">+</span>
      <kbd>{{ part }}</kbd>
    </template>
  </span>
  <span v-else class="unset">{{ empty }}</span>
</template>

<style scoped>
.keycaps {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  white-space: nowrap;
}

kbd {
  display: inline-block;
  min-width: 24px;
  padding: 1px 6px 2px;
  border: 1px solid var(--label-edge);
  border-bottom-width: 2px;
  border-radius: var(--radius-sm);
  background: var(--label);
  color: var(--ink);
  font-family: var(--font);
  font-size: var(--text-sm);
  font-weight: 600;
  line-height: 1.35;
  text-align: center;
}

.sm kbd {
  min-width: 20px;
  padding: 0 5px 1px;
  font-size: var(--text-xs);
}

.plus {
  color: var(--text-3);
  font-size: var(--text-xs);
}

.unset {
  color: var(--text-3);
  font-size: var(--text-sm);
  font-style: italic;
}
</style>
