<script setup lang="ts">
import { ref } from "vue";
import Icon from "./Icon.vue";

// Delete in two clicks: the first turns the button red and asks "Sure?", the second does
// it. Moving away (blur) or Esc cancels. Nothing is deleted on one stray click.
withDefaults(defineProps<{ label?: string; confirm?: string; what: string; small?: boolean }>(), {
  label: "Delete",
  confirm: "Sure?",
});
const emit = defineEmits<{ confirm: [] }>();
const armed = ref(false);

function click() {
  if (!armed.value) {
    armed.value = true;
    return;
  }
  armed.value = false;
  emit("confirm");
}
</script>

<template>
  <button
    type="button"
    class="btn"
    :class="{ 'btn-danger': armed, 'btn-quiet': !armed, 'btn-sm': small }"
    :aria-label="armed ? `Click again to delete ${what}` : `${label} ${what}`"
    @click="click"
    @blur="armed = false"
    @keydown.esc="armed = false"
  >
    <Icon name="trash" />
    <span>{{ armed ? confirm : label }}</span>
  </button>
</template>
