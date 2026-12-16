<script setup lang="ts">
// An on/off switch. A real checkbox underneath, announced as a switch, so Space toggles
// it and screen readers say "on" or "off".
defineProps<{ checked: boolean; label: string; disabled?: boolean }>();
const emit = defineEmits<{ change: [checked: boolean] }>();
</script>

<template>
  <label class="toggle" :class="{ disabled }">
    <input
      type="checkbox"
      role="switch"
      :checked="checked"
      :disabled="disabled"
      @change="emit('change', ($event.target as HTMLInputElement).checked)"
    />
    <span class="track" aria-hidden="true"><span class="thumb"></span></span>
    <span class="text"><slot>{{ label }}</slot></span>
  </label>
</template>

<style scoped>
.toggle {
  display: inline-flex;
  align-items: center;
  gap: var(--s3);
  min-height: 28px;
  cursor: pointer;
}

.toggle.disabled {
  cursor: default;
  opacity: 0.55;
}

input {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}

.track {
  position: relative;
  flex: none;
  width: 36px;
  height: 20px;
  border: 1px solid var(--grain-strong);
  border-radius: 10px;
  background: var(--wood-0);
  transition:
    background var(--medium) var(--ease),
    border-color var(--medium) var(--ease);
}

.thumb {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--text-3);
  transition:
    transform var(--medium) var(--ease),
    background var(--medium) var(--ease);
}

input:checked + .track {
  border-color: var(--label-edge);
  background: var(--label);
}

input:checked + .track .thumb {
  background: var(--ink);
  transform: translateX(16px);
}

.toggle:hover .track {
  border-color: var(--text-3);
}

input:focus-visible + .track {
  outline: 2px solid var(--brass);
  outline-offset: 2px;
}

.text {
  color: var(--text);
}
</style>
