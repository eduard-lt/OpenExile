<script setup lang="ts">
// One setting or item inside a Group: what it is on the left, its control on the right.
// When the window is narrow the control moves under the text.
defineProps<{ label?: string; labelId?: string; for?: string }>();
</script>

<template>
  <div class="row">
    <div class="text">
      <label v-if="label && $props.for" :id="labelId" class="label" :for="$props.for">{{ label }}</label>
      <div v-else-if="label" :id="labelId" class="label">{{ label }}</div>
      <slot name="text" />
      <div v-if="$slots.help" class="help"><slot name="help" /></div>
    </div>
    <div v-if="$slots.default" class="control"><slot /></div>
  </div>
</template>

<style scoped>
.row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--s2) var(--s5);
  padding: var(--s3) 0;
  border-top: 1px solid var(--grain);
}

.text {
  flex: 1 1 260px;
  min-width: 0;
}

.label {
  color: var(--text);
}

.help {
  max-width: 68ch;
  margin-top: 2px;
  color: var(--text-2);
  font-size: var(--text-sm);
  text-wrap: pretty;
}

.control {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--s2);
}
</style>
