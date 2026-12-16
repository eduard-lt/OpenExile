<script setup lang="ts">
// The top of every main-window page: a title, one or two sentences on what the page is
// for, and room for the page's own actions on the right.
defineProps<{ title: string }>();
</script>

<template>
  <header class="page-header">
    <div class="heading">
      <h1 tabindex="-1">{{ title }}</h1>
      <p v-if="$slots.default" class="lead"><slot /></p>
    </div>
    <div v-if="$slots.actions" class="actions"><slot name="actions" /></div>
  </header>
</template>

<style scoped>
.page-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--s3) var(--s5);
  margin-bottom: var(--s5);
}

.heading {
  flex: 1 1 320px;
  min-width: 0;
}

h1 {
  margin: 0;
  font-family: var(--font-display);
  font-size: var(--text-xl);
  font-weight: 600;
  line-height: 1.2;
  text-wrap: balance;
}

.lead {
  max-width: 68ch;
  margin: var(--s2) 0 0;
  color: var(--text-2);
  text-wrap: pretty;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s2);
}
</style>
