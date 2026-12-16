<script setup lang="ts">
import Icon from "./Icon.vue";

// A text box that narrows a long list as you type. Esc clears it.
defineProps<{ modelValue: string; label: string; placeholder?: string }>();
const emit = defineEmits<{ "update:modelValue": [value: string] }>();
</script>

<template>
  <div class="filter">
    <Icon name="search" class="lead" />
    <input
      class="input"
      type="search"
      :value="modelValue"
      :aria-label="label"
      :placeholder="placeholder ?? label"
      @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)"
      @keydown.esc="emit('update:modelValue', '')"
    />
  </div>
</template>

<style scoped>
.filter {
  position: relative;
  display: flex;
  flex: 1 1 220px;
}

.lead {
  position: absolute;
  top: 50%;
  left: 10px;
  color: var(--text-3);
  transform: translateY(-50%);
  pointer-events: none;
}

.input {
  width: 100%;
  padding-left: 32px;
}

.input::-webkit-search-cancel-button {
  filter: invert(0.7) sepia(0.4);
  cursor: pointer;
}
</style>
