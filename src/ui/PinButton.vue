<script setup lang="ts">
// Pins a page to the left rail, or takes the pin off. Filled when pinned.
import Icon from "./Icon.vue";
import { isPinned, togglePin } from "./pins.ts";

defineProps<{ id: string; /** The page's name, for the tip and for screen readers. */ name: string }>();
</script>

<template>
  <button
    type="button"
    class="pin"
    :aria-pressed="isPinned(id)"
    :aria-label="`Pin ${name} in the sidebar`"
    :title="isPinned(id) ? `Unpin ${name}` : `Pin ${name} in the sidebar`"
    @click.stop="togglePin(id)"
  >
    <Icon name="pin" />
  </button>
</template>

<style scoped>
.pin {
  display: grid;
  flex: none;
  place-items: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--text-3);
  cursor: pointer;
  transition: color var(--fast) var(--ease);
}

.pin:hover {
  color: var(--text);
}

.pin[aria-pressed="true"] :deep(path) {
  fill: currentColor;
}
</style>
