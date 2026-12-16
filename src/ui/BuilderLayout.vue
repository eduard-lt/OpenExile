<script setup lang="ts">
// Template for pages that build something from a long list of choices (the search
// builders, and later price checks or filters). The list fills the left; the result and
// its actions stay in view on the right. Under 760 px of room they stack, and the
// result sticks to the top while the list scrolls.
</script>

<template>
  <div class="builder-frame">
    <div class="builder">
      <aside class="result" aria-label="Result">
        <slot name="result" />
      </aside>
      <div class="list">
        <slot />
      </div>
    </div>
  </div>
</template>

<style scoped>
.builder-frame {
  container: builder / inline-size;
}

/* Narrow: one column. The result's parts join the column, so its label can stick to the
   top for the whole length of the list. */
.builder {
  display: flex;
  flex-direction: column;
  gap: var(--s3);
}

.result {
  display: contents;
}

.list {
  min-width: 0;
  margin-top: var(--s2);
}

/* Narrow: only the result label stays in view while the list scrolls. */
.result > :slotted(.search-label) {
  position: sticky;
  z-index: 2;
  top: 0;
  box-shadow:
    0 -20px 0 var(--wood-1),
    0 6px 16px rgba(0, 0, 0, 0.45);
}

@container builder (min-width: 760px) {
  .builder {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 300px;
    grid-template-areas: "list result";
    align-items: start;
    gap: var(--s5);
  }

  .result {
    position: sticky;
    top: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--s3);
    grid-area: result;
  }

  .list {
    grid-area: list;
    margin-top: 0;
  }

  .result > :slotted(.search-label) {
    position: relative;
    box-shadow: none;
  }
}
</style>
