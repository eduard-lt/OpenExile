<script setup lang="ts">
// Want / Avoid for one modifier: two pressable buttons, at most one pressed. Pressing the
// pressed one again clears it. Wanted turns into an ivory label, avoided into red ink.
export interface ChoiceOption<T extends string> {
  value: T;
  label: string;
  tone: "want" | "avoid";
}

defineProps<{ options: ChoiceOption<string>[]; value?: string; groupLabel: string }>();
const emit = defineEmits<{ choose: [value: string] }>();
</script>

<template>
  <div class="choice" role="group" :aria-label="groupLabel">
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      :class="[option.tone, { on: value === option.value }]"
      :aria-pressed="value === option.value"
      @click="emit('choose', option.value)"
    >
      {{ option.label }}
    </button>
  </div>
</template>

<style scoped>
.choice {
  display: inline-flex;
  flex: none;
  padding: 2px;
  border: 1px solid var(--grain-strong);
  border-radius: var(--radius-sm);
  background: var(--wood-0);
}

button {
  min-width: 60px;
  min-height: 26px;
  padding: 0 var(--s3);
  border: 1px solid transparent;
  border-radius: 4px;
  background: transparent;
  color: var(--text-2);
  font: inherit;
  font-size: var(--text-sm);
  cursor: pointer;
  transition:
    background var(--fast) var(--ease),
    color var(--fast) var(--ease);
}

button:hover {
  background: var(--wood-3);
  color: var(--text);
}

.want.on {
  border-color: var(--label-edge);
  background: var(--label);
  color: var(--ink);
  font-weight: 600;
}

.avoid.on {
  border-color: var(--avoid-edge);
  background: var(--avoid-fill);
  color: var(--avoid);
  font-weight: 600;
}
</style>
