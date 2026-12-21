<script lang="ts">
import gear from "../lab/art/gear.webp";
import skills from "../lab/art/skills.webp";
import index from "../lab/art/catalog.json";

// Decode each sheet once, on first use. Individual canvases retain only their own cell.
const sheets = new Map<string,Promise<HTMLImageElement>>();
function sheet(url: string) {
  let pending = sheets.get(url);
  if (!pending) {
    const image = new Image();
    image.src = url;
    pending = image.decode().then(() => image);
    sheets.set(url,pending);
  }
  return pending;
}
</script>

<script setup lang="ts">
import { ref, watchEffect } from "vue";
const props = defineProps<{ kind: "gear" | "skills"; cell?: number }>();
const canvas = ref<HTMLCanvasElement>();

watchEffect(async onCleanup => {
  const target = canvas.value;
  const { kind, cell } = props;
  if (!target || cell === undefined) return;
  const { columns, size, ratios } = index[kind];
  const [width,height] = ratios[cell];
  target.width = width;
  target.height = height;
  let stale = false;
  onCleanup(() => { stale = true; });
  const image = await sheet(kind === "gear" ? gear : skills);
  if (!stale) target.getContext("2d")?.drawImage(image,
    cell % columns * size + 2, Math.floor(cell / columns) * size + 2,
    width,height,0,0,width,height);
});
</script>

<template>
  <canvas v-if="cell !== undefined" ref="canvas" aria-hidden="true" />
  <span v-else aria-hidden="true">◇</span>
</template>

<style scoped>
canvas { object-fit:contain; pointer-events:none }
</style>
