<script setup lang="ts">
import { onUnmounted, ref } from "vue";
import { capture } from "../hotkeys.ts";
import Keys from "./Keys.vue";

// Click, then press the new keys. Esc cancels, Backspace or Delete removes the hotkey.
const props = defineProps<{ keys: string; describedBy?: string }>();
const emit = defineEmits<{ change: [keys: string] }>();
const recording = ref(false);

function onKey(event: KeyboardEvent) {
  if (!recording.value) return;
  event.preventDefault();
  event.stopPropagation();
  const result = capture(event);
  if (result.kind === "wait") return;
  stop();
  if (result.kind === "set" && result.keys !== props.keys) emit("change", result.keys);
}

function start() {
  if (recording.value) return;
  recording.value = true;
  window.addEventListener("keydown", onKey, true);
}

function stop() {
  recording.value = false;
  window.removeEventListener("keydown", onKey, true);
}

onUnmounted(stop);
</script>

<template>
  <button
    type="button"
    class="hotkey"
    :class="{ recording }"
    :aria-describedby="describedBy"
    :aria-label="recording ? 'Press the new keys, Esc to cancel' : undefined"
    @click="start"
    @blur="stop"
  >
    <span v-if="recording" class="prompt">Press keys…</span>
    <Keys v-else :keys="keys" />
  </button>
</template>

<style scoped>
.hotkey {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 150px;
  min-height: 34px;
  padding: 0 var(--s3);
  border: 1px solid var(--grain-strong);
  border-radius: var(--radius-sm);
  background: var(--wood-0);
  color: var(--text);
  font: inherit;
  cursor: pointer;
  transition: border-color var(--fast) var(--ease);
}

.hotkey:hover {
  border-color: var(--text-3);
}

.recording {
  border-color: var(--brass);
  border-style: dashed;
  background: var(--wood-1);
}

.prompt {
  color: var(--brass);
  font-size: var(--text-sm);
  font-weight: 600;
  animation: pulse 1.2s ease-in-out infinite;
}

@keyframes pulse {
  50% {
    opacity: 0.55;
  }
}

@media (prefers-reduced-motion: reduce) {
  .prompt {
    animation: none;
  }
}
</style>
