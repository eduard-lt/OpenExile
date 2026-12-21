<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import type { Character, TreeNode } from "../lab/character.ts";

const props = defineProps<{ nodes: TreeNode[]; draft: Character }>();
const emit = defineEmits<{ edit: [op: string, args: Record<string, unknown>, note: string] }>();
import atlas from "../lab/art/passives.webp";
import textures from "../lab/art/passives.json";
const art = new Image();
art.onload = () => draw();
art.src = atlas;
const mode = ref(0);
const colors = ["#ffda80", "#6ae1c2", "#ac9bff"];
const sets = computed(() => new Map(props.draft.summary.passives.map(n => [n.id,n.weaponSet ?? 0])));
const icons: Record<string,number> = textures.icons;
const { size:side, columns } = textures;
const large = ref(false);
const map = new Map(props.nodes.map(n => [n.id, n]));
const allocated = computed(() => new Set(props.draft.nodes));
const canvas = ref<HTMLCanvasElement>();
const query = ref("");
const selected = ref<TreeNode>();
const hover = ref<TreeNode>();
const pointerRight = ref(false);
const details = computed(() => hover.value ?? selected.value);
const results = computed(() => {
  const q = query.value.trim().toLowerCase();
  return props.nodes.filter(n => !n.start && n.kind !== "OnlyImage" && (q ? [n.name,...(n.stats ?? [])].join(" ").toLowerCase().includes(q) : allocated.value.has(n.id)))
    .sort((a,b) => (props.draft.costs[a.id] ?? 999) - (props.draft.costs[b.id] ?? 999));
});
const hits = computed(() => new Set(query.value.trim() ? results.value.map(n => n.id) : []));
let x = 0, y = 0, scale = 0.19;
function focus(node?: TreeNode) {
  const target = node ?? props.nodes.find(n => n.kind === "ClassStart" && allocated.value.has(n.id));
  x = target?.x ?? 0;
  y = target?.y ?? 0;
  scale = node ? 0.19 : 0.065;
  selected.value = node;
  draw();
}
function draw() {
  const el = canvas.value;
  if (!el) return;
  const w = el.clientWidth, h = el.clientHeight, d = devicePixelRatio;
  el.width = w*d;
  el.height = h*d;
  const ctx = el.getContext("2d")!;
  ctx.scale(d,d);
  ctx.translate(w/2-x*scale,h/2-y*scale);
  const visible = props.nodes.filter(n => Math.abs(n.x-x)*scale < w/2+120 && Math.abs(n.y-y)*scale < h/2+120);
  if (art.naturalWidth) {
    ctx.globalAlpha = 0.48;
    for (const n of visible) {
      if (n.kind !== "OnlyImage") continue;
      const cell = icons[n.icon ?? ""];
      if (cell === undefined) continue;
      const r = 220*scale;
      ctx.drawImage(art,(cell%columns)*side,Math.floor(cell/columns)*side,side,side,n.x*scale-r,n.y*scale-r,2*r,2*r);
    }
    ctx.globalAlpha = 1;
  }
  for (const n of visible) {
    for (const id of n.links ?? []) {
      const other = map.get(id);
      if (!other || (n.start && other.start)) continue;
      const lit = allocated.value.has(n.id) && allocated.value.has(id);
      ctx.strokeStyle = lit ? colors[sets.value.get(n.id) || sets.value.get(id) || 0] : "#54442e";
      ctx.lineWidth = lit ? 2.4 : 1;
      ctx.beginPath();
      const {cx,cy} = n;
      if (cx != null && cy != null && cx === other.cx && cy === other.cy &&
          Math.abs(Math.hypot(n.x-cx,n.y-cy)-Math.hypot(other.x-cx,other.y-cy)) < 0.1) {
        const a = Math.atan2(n.y-cy,n.x-cx), b = Math.atan2(other.y-cy,other.x-cx);
        ctx.arc(cx*scale,cy*scale,Math.hypot(n.x-cx,n.y-cy)*scale,a,b,Math.sin(b-a)<0);
      } else {
        ctx.moveTo(n.x*scale,n.y*scale);
        ctx.lineTo(other.x*scale,other.y*scale);
      }
      ctx.stroke();
    }
  }
  for (const n of visible) {
    if (n.kind === "OnlyImage") continue;
    const active = allocated.value.has(n.id);
    const marked = selected.value?.id === n.id || hover.value?.id === n.id;
    const r = Math.max(2,Math.min(14,scale*58)) * (n.start ? 3.8 : n.kind === "Normal" ? 1 : 1.65);
    const px = n.x*scale, py = n.y*scale;
    const match = hits.value.has(n.id);
    const hue = colors[sets.value.get(n.id) ?? 0];
    ctx.beginPath();
    ctx.arc(px,py,r,0,Math.PI*2);
    ctx.save();
    ctx.fillStyle = active ? hue : "#08090d";
    if (active || marked || match) {
      ctx.shadowBlur = 10;
      ctx.shadowColor = match ? "#69e5ff" : hue;
    }
    ctx.fill();
    ctx.clip();
    // PoB's class start nodes carry placeholder icons. Use the actual class portrait.
    const portrait = n.kind === "ClassStart" ? props.draft.class : n.name;
    const cell = n.start ? (active ? icons["Classes" + portrait] : undefined) : icons[n.icon ?? ""];
    if (art.naturalWidth && r >= 3 && cell !== undefined) {
      ctx.globalAlpha = active || marked ? 1 : 0.68;
      ctx.drawImage(art,(cell%columns)*side,Math.floor(cell/columns)*side,side,side,px-r,py-r,2*r,2*r);
    }
    ctx.restore();
    ctx.lineWidth = marked || match ? 3 : active ? 2 : 1;
    ctx.strokeStyle = marked ? "#fff" : match ? "#69e5ff" : active ? hue : props.draft.costs[n.id] ? "#977748" : "#4d4740";
    ctx.stroke();
  }
}
function zoom(factor: number, dx = 0, dy = 0) {
  const next = Math.min(0.65,Math.max(0.012,scale*factor));
  x += dx*(1/scale-1/next);
  y += dy*(1/scale-1/next);
  scale = next;
  draw();
}
let drag: { x:number; y:number; moved:boolean } | undefined;
function down(e: PointerEvent) {
  canvas.value!.setPointerCapture(e.pointerId);
  drag = { x:e.offsetX, y:e.offsetY, moved:false };
}
function move(e: PointerEvent) {
  if (drag) {
    const dx = e.offsetX-drag.x, dy = e.offsetY-drag.y;
    if (!drag.moved && Math.hypot(dx,dy)<4) return;
    x -= dx/scale;
    y -= dy/scale;
    drag = { x:e.offsetX, y:e.offsetY, moved:true };
    hover.value = undefined;
    draw();
    return;
  }
  const el = canvas.value!;
  const px = x+(e.offsetX-el.clientWidth/2)/scale, py = y+(e.offsetY-el.clientHeight/2)/scale;
  let nearest: TreeNode | undefined, distance = (14/scale)**2;
  for (const n of props.nodes) {
    if (n.kind === "OnlyImage") continue;
    const r = (n.x-px)**2+(n.y-py)**2;
    if (r < distance) { nearest = n; distance = r; }
  }
  pointerRight.value = e.offsetX > el.clientWidth / 2;
  hover.value = nearest;
}
function up(e: PointerEvent) {
  const click = drag && !drag.moved;
  drag = undefined;
  if (click) { move(e); selected.value = hover.value; }
}
const observer = new ResizeObserver(draw);
onMounted(() => { observer.observe(canvas.value!); focus(); });
onUnmounted(() => observer.disconnect());
watch([allocated,hits,selected,hover],draw);
</script>

<template>
  <div class="tools">
    <input v-model="query" class="input" placeholder="Find passive or modifier…" aria-label="Search tree" />
    <button v-for="(label,i) in ['Main','Set I','Set II']" :key="i" class="btn" :title="i ? 'Allocate to weapon set ' + i : 'Allocate to both weapon sets'" :aria-pressed="mode === i" :style="{color:colors[i]}" @click="mode = i">
      {{ label }} · {{ draft.summary.passives.filter(p => !p.ascendancy && (p.weaponSet || 0) === i).length }}
    </button>
    <span v-if="draft.ascendancy">{{ draft.ascendancyPointsUsed }} ascendancy</span>
    <button class="btn" @click="large = !large">{{ large ? 'Restore' : 'Expand' }}</button>
    <button v-if="draft.ascendancy" class="btn" @click="focus(nodes.find(n => n.kind === 'AscendClassStart' && allocated.has(n.id)))">{{ draft.ascendancy }}</button>
  </div>
  <div class="tree" :class="{ large }">
    <div class="zoom">
    <button class="btn" aria-label="Zoom out" @click="zoom(0.75)">−</button>
    <button class="btn" aria-label="Zoom in" @click="zoom(1.33)">＋</button>
    <button class="btn" aria-label="Center" title="Center on class" @click="focus()">◎</button>
    </div>
    <canvas ref="canvas" aria-label="Passive tree. Drag to pan and scroll to zoom."
      @wheel.prevent="zoom($event.deltaY < 0 ? 1.18 : 1/1.18,$event.offsetX-canvas!.clientWidth/2,$event.offsetY-canvas!.clientHeight/2)"
      @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="drag = undefined" @pointerleave="hover = undefined" />
    <div v-if="hover" class="nodeTip" :class="{left:pointerRight}">
      <strong>{{ hover.name || hover.kind }}</strong>
      <div v-for="line in hover.stats" :key="line">{{ line }}</div>
      <small>{{ allocated.has(hover.id) ? 'Allocated' : draft.costs[hover.id] ? draft.costs[hover.id] + ' points to reach' : 'Out of reach' }}</small>
    </div>
    <aside>
      <template v-if="details">
        <strong>{{ details.name || details.kind }}</strong>
        <div v-for="line in details.stats" :key="line">{{ line }}</div>
        <template v-if="!details.start && selected?.id === details.id">
          <button v-if="allocated.has(details.id)" class="btn" @click="emit('edit','dealloc',{node:details.id},'removed '+details.name)">Remove passive</button>
          <button v-else-if="draft.costs[details.id]" class="btn btn-primary" @click="emit('edit','alloc',{node:details.id,set:mode},'took '+details.name)">Take path · {{ draft.costs[details.id] }} pts</button>
          <span v-else>Out of reach</span>
        </template>
      </template>
      <span v-else>Drag to pan, scroll to zoom. Select a node to take its path or remove it.</span>
      <strong>{{ query ? 'Matches' : 'Allocated' }} · {{ results.length }}</strong>
      <div class="results">
        <button v-for="n in results.slice(0,100)" :key="n.id" class="btn btn-quiet btn-sm" @click="focus(n)">{{ n.name }} {{ allocated.has(n.id) ? '✓' : draft.costs[n.id] || '' }}</button>
      </div>
    </aside>
  </div>
</template>

<style scoped>
.tools { display:flex; flex-wrap:wrap; gap:6px; align-items:center; margin-bottom:10px }
.tree { position:relative }
.zoom { position:absolute; top:10px; left:10px; display:grid; gap:5px }
.zoom button { padding:0; width:32px; height:32px }
.tools button[aria-pressed=true] { border-color:currentColor; background:#33291c }
canvas { width:100%; height:clamp(380px,52vh,620px); background:radial-gradient(circle,#11151b,#030304 78%); border:1px solid var(--grain); border-radius:var(--radius); touch-action:none; cursor:grab }
.large canvas { height:80vh }
.nodeTip { position:absolute; top:12px; right:12px; max-width:42%; padding:10px; background:#0b0a09f5; color:#c7c7fa; border:1px solid var(--brass); box-shadow:0 6px 24px #000; pointer-events:none; font-size:var(--text-sm) }
.nodeTip.left { left:54px; right:auto }
.nodeTip strong,.nodeTip small { display:block; color:var(--label); margin:4px 0 }
aside { padding:10px 0 }
aside,.results { display:flex; flex-direction:column; gap:8px; align-items:start; font-size:var(--text-sm) }
.results { flex-direction:row; flex-wrap:wrap; overflow:auto; max-height:260px; gap:2px; width:100% }
.results button { white-space:normal; text-align:left }
</style>
