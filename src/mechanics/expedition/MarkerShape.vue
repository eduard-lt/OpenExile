<script setup lang="ts">
// The markers of a dig site, drawn for OpenExile around 0,0 (about 30 units high). Used
// inside an <svg>; the colour is the text colour of the element around it.
export type Shape = "flags" | "pillar" | "banner" | "cave" | "relic";
withDefaults(defineProps<{ shape: Shape; scale?: number }>(), { scale: 1 });
</script>

<template>
  <g :transform="`scale(${scale})`" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
    <template v-if="shape === 'flags'">
      <path d="M-7 14V-14" />
      <path d="M-7-14 9-9-7-4ZM-7-3 9 2-7 7Z" fill="currentColor" stroke="none" />
    </template>
    <template v-else-if="shape === 'pillar'">
      <path class="stone" d="M-8 14-10-8 0-15 10-8 8 14Z" />
      <path d="M-3 8V-6L4-1-3 2" />
    </template>
    <template v-else-if="shape === 'banner'">
      <path class="stone" d="M-9-13H9V9L0 14-9 9Z" />
      <path d="M0-1V-7M0-1 5.2 2M0-1-5.2 2" />
    </template>
    <template v-else-if="shape === 'cave'">
      <path class="stone" d="M-13 12-9-6 0-13 9-6 13 12Z" />
      <path d="M-5 12-4 2H4L5 12" />
    </template>
    <template v-else>
      <path class="stone" d="M0-14 10 0 0 14-10 0Z" />
      <circle r="3" fill="currentColor" stroke="none" />
    </template>
  </g>
</template>

<style scoped>
.stone {
  fill: var(--wood-3);
}
</style>
