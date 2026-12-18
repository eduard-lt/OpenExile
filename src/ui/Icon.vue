<script setup lang="ts">
// Line icons drawn for OpenExile on a 16 px grid, 1.5 px stroke, in the text colour.
// Decorative by default: put the meaning in the button's text or aria-label.

const paths = {
  // Navigation
  waystone: "M8 1.75 13.25 5v6L8 14.25 2.75 11V5L8 1.75ZM8 1.75v12.5M2.75 5 8 8.25 13.25 5",
  tablet: "M3.25 2.75h9.5v10.5h-9.5zM5.75 5.5h4.5M5.75 8h4.5M5.75 10.5h2.5",
  relic: "M8 1.75c2.5 1.5 4.25 1.75 4.25 1.75v4.5c0 3-2.25 5-4.25 6.25C6 13 3.75 11 3.75 8V3.5S5.5 3.25 8 1.75Z",
  campaign: "M3.25 14.25V2.25M3.25 2.75h8.5l-2 3 2 3h-8.5",
  vendor: "M2.25 6.25h11.5M3.25 6.25v7.5h9.5v-7.5M2.75 6.25 4 2.75h8l1.25 3.5M6.5 13.75v-4h3v4",
  chart: "M2.25 13.75h11.5M3.75 11 6.5 7.25l2.5 2.25 4.25-5.25",
  trade: "M2.75 5.25h10l-2.5-2.5M13.25 10.75h-10l2.5 2.5",
  star: "M8 2.25 9.75 6l4 .5-3 2.75.75 4L8 11.25 4.5 13.25l.75-4-3-2.75 4-.5L8 2.25Z",
  note: "M3.25 2.25h6.5l3 3v8.5h-9.5zM9.5 2.25v3.25h3.25M5.5 8.5h5M5.5 11h3.5",
  scroll: "M5.75 1.75h4.5a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2h-4.5a2 2 0 0 1-2-2v-8.5a2 2 0 0 1 2-2ZM8 4v2.5",
  keyboard: "M1.75 4.25h12.5v7.5H1.75zM4.25 6.75h.01M6.75 6.75h.01M9.25 6.75h.01M11.75 6.75h.01M5 9.25h6",
  gear: "M8 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5ZM8 1.75v1.5M8 12.75v1.5M14.25 8h-1.5M3.25 8h-1.5M12.4 3.6l-1.05 1.05M4.65 11.35 3.6 12.4M12.4 12.4l-1.05-1.05M4.65 4.65 3.6 3.6",
  temple: "M8 1.75 14.25 8 8 14.25 1.75 8 8 1.75ZM4.9 4.9l6.2 6.2M11.1 4.9l-6.2 6.2",
  craft: "M2.25 6.25h8.5l3 -2v3.5l-3 -.75v1.25H8.5l1 4.5h-5l1-4.5H2.25z",
  tag: "M2.25 2.25h5.5l6 6-5.5 5.5-6-6v-5.5ZM5.25 4.75h.01",
  tree: "M5.5 3.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0ZM13.5 3.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0ZM9.5 8.25a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0ZM9.25 13a1.25 1.25 0 1 1-2.5 0 1.25 1.25 0 0 1 2.5 0ZM5.1 4.6 6.9 7.15M10.9 4.6 9.1 7.15M8 9.75v1.5",
  guide: "M2.25 3.25c2-.75 4-.5 5.75.75v9.75c-1.75-1.25-3.75-1.5-5.75-.75zM13.75 3.25c-2-.75-4-.5-5.75.75v9.75c1.75-1.25 3.75-1.5 5.75-.75z",
  ritual: "M8 14.25A6.25 6.25 0 1 0 8 1.75a6.25 6.25 0 0 0 0 12.5ZM8 4.5 11 10H5L8 4.5Z",
  home: "M2.25 7.25 8 2.25l5.75 5M3.75 6v7.75h8.5V6M6.5 13.75v-4h3v4",
  // Actions
  copy: "M5.75 5.75h7.5v7.5h-7.5zM10.25 5.75v-3h-7.5v7.5h3",
  check: "M3 8.5 6.5 12 13 4.5",
  plus: "M8 3v10M3 8h10",
  up: "M8 13V3M4 7l4-4 4 4",
  down: "M8 3v10M4 9l4 4 4-4",
  trash: "M2.75 4.25h10.5M6.25 4.25v-1.5h3.5v1.5M4.25 4.25l.5 9.5h6.5l.5-9.5M6.75 7v4M9.25 7v4",
  pencil: "M10.5 2.75 13.25 5.5 5.5 13.25H2.75V10.5L10.5 2.75Z",
  external: "M9.25 2.75h4v4M13.25 2.75 7.5 8.5M11.25 9.5v3.75h-8.5v-8.5H6.5",
  close: "M3.75 3.75l8.5 8.5M12.25 3.75l-8.5 8.5",
  menu: "M2.75 4.5h10.5M2.75 8h10.5M2.75 11.5h10.5",
  chevron: "M4.5 6 8 9.5 11.5 6",
  search: "M7 12.25a5.25 5.25 0 1 0 0-10.5 5.25 5.25 0 0 0 0 10.5ZM14.25 14.25l-3.5-3.5",
  eye: "M1.75 8S4 3.75 8 3.75 14.25 8 14.25 8 12 12.25 8 12.25 1.75 8 1.75 8ZM8 6.25a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5Z",
  info: "M8 14.25A6.25 6.25 0 1 0 8 1.75a6.25 6.25 0 0 0 0 12.5ZM8 7.25v4M8 4.75h.01",
  warn: "M8 2 14.5 13.5h-13L8 2ZM8 6.5v3.25M8 11.75h.01",
} as const;

export type IconName = keyof typeof paths;

withDefaults(defineProps<{ name: IconName; size?: number }>(), { size: 16 });
</script>

<template>
  <svg
    class="icon"
    :width="size"
    :height="size"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    stroke-width="1.5"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path :d="paths[name]" />
  </svg>
</template>

<style scoped>
.icon {
  flex: none;
}
</style>
