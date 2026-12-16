<script setup lang="ts">
import { computed, ref, watch } from "vue";
import Icon from "./Icon.vue";

// The search a builder made, shown as an ivory label with its length like a catalog
// number, and the Copy button. This is the thing the player takes into the game.
const props = defineProps<{ search: string; max: number; tooLongHint: string }>();

const copied = ref(false);
const tooLong = computed(() => props.search.length > props.max);

// Any change to the search means the copied text is out of date.
watch(
  () => props.search,
  () => (copied.value = false),
);

async function copy() {
  await navigator.clipboard.writeText(props.search);
  copied.value = true;
}
</script>

<template>
  <div class="search-label" :class="{ empty: !search, stamped: copied, over: tooLong }">
    <div class="top">
      <span class="caption" id="search-label-caption">Search text</span>
      <span class="count" :aria-label="`${search.length} of ${max} characters`">
        {{ search.length }}<span class="of"> / {{ max }}</span>
      </span>
    </div>
    <p class="text" aria-labelledby="search-label-caption" aria-live="polite">
      <template v-if="search">{{ search }}</template>
      <template v-else>Nothing chosen yet</template>
    </p>
    <p v-if="tooLong" class="over-hint" role="alert">
      Too long for the game by {{ search.length - max }}. {{ tooLongHint }}
    </p>
    <button type="button" class="copy" :disabled="!search" @click="copy">
      <Icon :name="copied ? 'check' : 'copy'" />
      <span>{{ copied ? "Copied" : "Copy" }}</span>
    </button>
  </div>
</template>

<style scoped>
.search-label {
  position: relative;
  padding: var(--s3) var(--s3) var(--s3) var(--s4);
  border: 1px solid var(--label-edge);
  border-radius: var(--radius);
  background: var(--label);
  color: var(--ink);
  outline: 3px solid transparent;
  transition: outline-color var(--medium) var(--ease);
}

.search-label.empty {
  border-style: dashed;
  border-color: var(--grain-strong);
  background: var(--wood-2);
  color: var(--text-3);
}


.top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--s2);
  font-size: var(--text-xs);
}

.caption {
  color: var(--ink-2);
  font-weight: 600;
}

.empty .caption,
.empty .count {
  color: var(--text-3);
}

.count {
  color: var(--ink);
  font-weight: 600;
}

.of {
  color: var(--ink-2);
  font-weight: 400;
}

.over .count {
  color: #a3301f;
}

.text {
  min-height: 1.5em;
  margin: var(--s1) 0 var(--s3);
  font-family: var(--font-mono);
  font-size: var(--text-md);
  line-height: 1.5;
  overflow-wrap: anywhere;
  user-select: all;
}

.empty .text {
  font-family: var(--font);
  font-style: italic;
  user-select: none;
}

.over-hint {
  margin: 0 0 var(--s3);
  color: #a3301f;
  font-size: var(--text-sm);
  font-weight: 600;
}

.copy {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--s2);
  width: 100%;
  min-height: 34px;
  border: 1px solid var(--ink);
  border-radius: var(--radius-sm);
  background: var(--ink);
  color: var(--label);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
  transition:
    background var(--fast) var(--ease),
    color var(--fast) var(--ease);
}

.copy:hover {
  background: #33291f;
}

.copy:disabled {
  border-color: var(--grain-strong);
  background: transparent;
  color: var(--text-3);
  cursor: default;
}

/* The one authored motion: copying stamps the label with a brass ring. */
.stamped {
  outline-color: var(--brass-soft);
}

.stamped .copy {
  animation: stamp var(--medium) var(--ease);
}

@keyframes stamp {
  from {
    transform: scale(0.97);
  }
  to {
    transform: scale(1);
  }
}
</style>
