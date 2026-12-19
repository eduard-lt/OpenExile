<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { invoke } from "@tauri-apps/api/core";

// Template for every panel drawn over the game. It reports its own size to the Rust side
// (sizeCommand), which keeps the window exactly that big, so clicks around it still reach
// the game. A fixed width means the size never depends on the window's size.
// `bare`: no frame or padding, for content that draws its own pieces (the Runeshape
// price tags beside the menu).
const props = defineProps<{ sizeCommand: string; width: number; bare?: boolean }>();

const panel = ref<HTMLElement>();
let observer: ResizeObserver | undefined;

onMounted(() => {
  observer = new ResizeObserver(() => {
    const { offsetWidth: width, offsetHeight: height } = panel.value!;
    void invoke(props.sizeCommand, { width, height });
  });
  observer.observe(panel.value!);
});
onUnmounted(() => observer?.disconnect());

defineExpose({ panel });
</script>

<template>
  <main ref="panel" :class="bare ? 'ov-bare' : 'ov-panel'" :style="{ width: `${width}px` }">
    <header v-if="$slots.head" class="head"><slot name="head" /></header>
    <div class="body"><slot /></div>
    <footer v-if="$slots.foot" class="foot"><slot name="foot" /></footer>
  </main>
</template>

<style scoped>
.head {
  display: flex;
  align-items: center;
  gap: var(--s2);
  min-height: 36px;
  padding: var(--s2) var(--s3) 0 var(--s3);
}

.body {
  padding: var(--s2) var(--s4) var(--s3);
}

.ov-bare .body {
  padding: 0;
}

.ov-bare {
  color: var(--text);
  font-size: var(--text-md);
}

.foot {
  padding: var(--s2) var(--s4);
  border-top: 1px solid var(--grain);
  color: var(--text-3);
  font-size: var(--text-xs);
}
</style>
