<script setup lang="ts">
// A drawer: a titled group of related rows on a slightly raised panel. Use one per topic;
// never put a group inside another group.
defineProps<{ title?: string; id?: string }>();
</script>

<template>
  <section class="group" :aria-labelledby="title && id ? `${id}-title` : undefined">
    <header v-if="title || $slots.help || $slots.actions" class="group-header">
      <div class="heading">
        <h2 v-if="title" :id="id ? `${id}-title` : undefined">{{ title }}</h2>
        <p v-if="$slots.help" class="help"><slot name="help" /></p>
      </div>
      <div v-if="$slots.actions" class="actions"><slot name="actions" /></div>
    </header>
    <div class="body"><slot /></div>
  </section>
</template>

<style scoped>
.group {
  border: 1px solid var(--grain);
  border-radius: var(--radius);
  background: var(--wood-2);
}

.group + .group {
  margin-top: var(--s4);
}

.group-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--s2) var(--s4);
  padding: var(--s4) var(--s4) var(--s3);
}

.heading {
  flex: 1 1 260px;
  min-width: 0;
}

h2 {
  margin: 0;
  font-size: var(--text-lg);
  font-weight: 600;
  line-height: 1.3;
}

.help {
  max-width: 72ch;
  margin: var(--s1) 0 0;
  color: var(--text-2);
  font-size: var(--text-sm);
  text-wrap: pretty;
}

.actions {
  display: flex;
  gap: var(--s2);
}

.body {
  padding: 0 var(--s4) var(--s2);
}

.group-header + .body:empty {
  display: none;
}
</style>
