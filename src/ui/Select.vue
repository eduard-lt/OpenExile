<script setup lang="ts">
import Icon from "./Icon.vue";

// A native select with the app's chevron. Pass options as children; v-bind the rest.
defineOptions({ inheritAttrs: false });
</script>

<template>
  <span class="select-wrap">
    <select class="select" v-bind="$attrs"><slot /></select>
    <Icon name="chevron" class="chevron" />
  </span>
</template>

<style scoped>
.select-wrap {
  position: relative;
  display: inline-flex;
}

.chevron {
  position: absolute;
  top: 50%;
  right: 10px;
  color: var(--text-2);
  transform: translateY(-50%);
  pointer-events: none;
}
</style>
