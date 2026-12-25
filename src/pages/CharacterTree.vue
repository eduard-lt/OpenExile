<script setup lang="ts">
// The passive tree of the open step. Pointing at a passive shows the path it takes, or what
// goes when it is taken back, and the points; a click does exactly that and saves a step.
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import atlas from "../lab/art/passives.webp";
import textures from "../lab/art/passives.json";
import type { Character, TreeNode } from "../lab/character.ts";
import type { Version } from "../lab/history.ts";
import { itemText } from "../lab/item-lines.ts";
import { planClick, treeChanges, treeCounts, type PointMode } from "../lab/tree.ts";
import Select from "../ui/Select.vue";

const props = defineProps<{ nodes: TreeNode[]; draft: Character; compared: Version; same: boolean; limit?: number; busy: boolean }>();
const emit = defineEmits<{ edit: [op: string, args: Record<string, unknown>, note: string] }>();

const art = new Image();
art.onload = () => draw();
art.src = atlas;
const icons: Record<string, number> = textures.icons;
const { size: side, columns } = textures;
const colors = ["#ffda80", "#6ae1c2", "#ac9bff"];
const ATTRIBUTES = ["Strength", "Dexterity", "Intelligence"];

const mode = ref<PointMode>(0);
const attribute = ref(props.draft.attribute ?? "Strength");
const full = ref(false);
const marks = ref(true);
const query = ref("");
const canvas = ref<HTMLCanvasElement>();
const fullButton = ref<HTMLButtonElement>();
const hover = ref<TreeNode>();
const found = ref<TreeNode>();
const pointerRight = ref(false);

// Other ascendancies cannot be taken, so they are left out.
const shown = computed(() => props.nodes.filter((n) => !n.ascendancy || n.ascendancy === props.draft.ascendancy));
const map = computed(() => new Map(shown.value.map((n) => [n.id, n])));
const taken = computed(() => new Map(props.draft.summary.passives.map((p) => [p.id, p])));
const allocated = computed(() => new Set(props.draft.nodes));
const sets = computed(() => new Map(props.draft.summary.passives.map((p) => [p.id, p.weaponSet ?? 0])));
const counts = computed(() => treeCounts(props.draft, map.value));
const changes = computed(() => (props.same || !marks.value ? undefined : treeChanges(props.draft.summary, props.compared.summary)));
const plan = computed(() => (hover.value && !hover.value.start ? planClick(props.draft, map.value, hover.value.id, mode.value) : undefined));
const picked = computed(() => new Set(typeof plan.value === "object" ? [...plan.value.ids, ...plan.value.promoted] : []));

const plural = (n: number, what: string) => `${n} ${what}${n === 1 ? "" : "s"}`;
const nameOf = (n: TreeNode) => (n.attribute ? (taken.value.get(n.id)?.name ?? "Attribute") : n.name || n.kind);
function lines(n: TreeNode): string[] {
  if (n.attribute) return taken.value.has(n.id) ? [`+5 to ${nameOf(n)}`] : ["+5 to Strength, Dexterity or Intelligence"];
  const jewel = props.draft.inventory.find((i) => i.id === props.draft.tree.jewels[n.id]);
  return [...(n.stats ?? []), ...(jewel ? jewelLines(jewel.raw) : n.kind === "Socket" && taken.value.has(n.id) ? ["No jewel"] : [])];
}
function jewelLines(raw: string) {
  const { name, lines } = itemText(raw);
  return [name, ...lines];
}
/** What a click does, in words. */
const action = computed(() => {
  const p = plan.value, n = hover.value;
  if (!p || !n) return { text: "", warn: "" };
  if (typeof p === "string") return { text: p, warn: "" };
  const cost = [p.points && plural(p.points, "point"), p.ascendancy && plural(p.ascendancy, "ascendancy point")].filter(Boolean).join(" and ");
  if (p.kind === "remove") {
    const what = p.ids.length > 1 ? `Click to take back ${plural(p.ids.length, "passive")}` : "Click to take it back";
    return { text: `${what}${cost ? `, returns ${cost}` : ", returns no points"}.${n.attribute && nameOf(n) !== attribute.value ? ` Shift+click makes it ${attribute.value}.` : ""}`, warn: !p.free ? "" : p.ids.length === 1 ? "This is a campaign reward, not a point you spent." : `${plural(p.free, "campaign reward")} would go too.` };
  }
  const what = p.ids.length > 1 ? `Click to take ${plural(p.ids.length, "passive")}` : "Click to take it";
  const spent = (props.draft.stats.PointsSpent ?? 0) + p.points, over = props.limit === undefined || !p.points ? 0 : spent - props.limit;
  const most = Math.max(p.after.one, p.after.two) - props.draft.tree.setLimit;
  const paired = !cost && mode.value && !n.free ? `, free: weapon set ${mode.value === 1 ? "II" : "I"} already paid for it` : "";
  return {
    text: `${what}${cost ? ` for ${cost}` : paired || (n.free ? ", a campaign reward that costs nothing" : ", no points")}.${p.promoted.length ? ` Turns ${plural(p.promoted.length, "weapon set passive")} on the way into normal ones.` : ""}`,
    warn: mode.value && most > 0 ? `That is ${most} more than a weapon set can have.` : over > 0 ? `That is ${plural(over, "point")} more than this character has.` : p.ascendancy && p.after.ascendancy > 8 ? "That is more than the 8 ascendancy points there are." : "",
  };
});

// ---- Search ----

const matches = computed(() => {
  const q = query.value.trim().toLowerCase();
  if (q.length < 2) return [];
  const order = { Keystone: 0, Notable: 1 } as Record<string, number>;
  return shown.value.filter((n) => !n.start && n.kind !== "OnlyImage" && !n.attribute && [n.name, ...(n.stats ?? [])].join(" ").toLowerCase().includes(q))
    .sort((a, b) => (order[a.kind] ?? 2) - (order[b.kind] ?? 2) || a.name.localeCompare(b.name));
});
const hits = computed(() => new Set(matches.value.map((n) => n.id)));
/** The list shows small passives of one name once; the tree marks all of them. */
const listed = computed(() => [...new Map(matches.value.map((n) => [n.kind === "Normal" ? n.name + n.stats?.join() : n.id, n])).values()].slice(0, 60));
const big = computed(() => shown.value.filter((n) => allocated.value.has(n.id) && (n.kind === "Notable" || n.kind === "Keystone")).sort((a, b) => a.name.localeCompare(b.name)));

// ---- Clicks ----

const waiting = ref<{ node: TreeNode; shift: boolean }>();
function act(node: TreeNode, shift = false) {
  // One click made while Path of Building works is done right after.
  if (props.busy) return void (waiting.value = { node, shift });
  const has = taken.value.get(node.id);
  if (shift && has && node.attribute) {
    if (has.name !== attribute.value) emit("edit", "attribute", { node: node.id, attribute: attribute.value }, `${has.name} to ${attribute.value}`);
    return;
  }
  const p = planClick(props.draft, map.value, node.id, mode.value);
  if (typeof p === "string") return;
  const name = node.attribute && p.kind === "take" ? attribute.value : nameOf(node);
  const more = p.points > 1 ? ` (${p.points} points)` : "";
  if (p.kind === "remove") emit("edit", "dealloc", { node: node.id }, `Took back ${name}${more}`);
  else emit("edit", "alloc", { node: node.id, set: node.free ? 0 : mode.value, path: [...p.ids, ...p.promoted], attribute: attribute.value }, `Took ${name}${more}`);
}
watch(() => props.busy, (busy) => {
  const next = waiting.value;
  if (busy || !next) return;
  waiting.value = undefined;
  act(next.node, next.shift);
}, { flush: "post" });

async function toggleFull() {
  full.value = !full.value;
  await nextTick();
  fullButton.value?.focus();
  fitBuild();
}
function keys(e: KeyboardEvent) {
  if (e.key === "Escape" && full.value) void toggleFull();
}

// ---- Drawing ----

let x = 0, y = 0, scale = 0.19;
function focus(node?: TreeNode) {
  const target = node ?? shown.value.find(n => n.kind === "ClassStart" && allocated.value.has(n.id));
  x = target?.x ?? 0;
  y = target?.y ?? 0;
  scale = node ? 0.19 : 0.065;
  found.value = node;
  draw();
}
function fitBuild() {
  const el = canvas.value;
  const taken = shown.value.filter(n => allocated.value.has(n.id) && !n.ascendancy && n.kind !== "AscendClassStart");
  if (!el || taken.length < 2) return focus();
  const xs = taken.map(n => n.x), ys = taken.map(n => n.y);
  const left = Math.min(...xs), right = Math.max(...xs);
  const top = Math.min(...ys), bottom = Math.max(...ys);
  x = (left + right) / 2;
  y = (top + bottom) / 2;
  scale = Math.max(0.012,Math.min(0.15,(el.clientWidth-88)/(right-left || 1),(el.clientHeight-130)/(bottom-top || 1)));
  found.value = undefined;
  draw();
}
/** Whether the path shown joins the tree along this link. */
function joins(a: number, b: number) {
  const { tree } = props.draft;
  const next = mode.value ? tree.setNext[mode.value - 1] : tree.next;
  return next[a] === -b || next[b] === -a;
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
  const inView = new Set<number>();
  const visible = shown.value.filter(n => Math.abs(n.x-x)*scale < w/2+120 && Math.abs(n.y-y)*scale < h/2+120);
  for (const n of visible) inView.add(n.id);
  const remove = typeof plan.value === "object" && plan.value.kind === "remove";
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
      const other = map.value.get(id);
      // Links are listed on both ends; draw each once.
      if (!other || (id < n.id && inView.has(id)) || (n.start && other.start)) continue;
      const lit = allocated.value.has(n.id) && allocated.value.has(id);
      const way = picked.value.has(n.id) && picked.value.has(id) || (!remove && !lit && (picked.value.has(n.id) && allocated.value.has(id) || picked.value.has(id) && allocated.value.has(n.id)) && joins(n.id, id));
      ctx.strokeStyle = way ? (remove ? "#e07a62" : "#fff") : lit ? colors[sets.value.get(n.id) || sets.value.get(id) || 0] : "#54442e";
      ctx.lineWidth = way ? 3 : lit ? 2.4 : 1;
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
    const marked = found.value?.id === n.id || hover.value?.id === n.id || waiting.value?.node.id === n.id;
    const r = Math.max(2,Math.min(14,scale*58)) * (n.start ? 3.8 : n.kind === "Normal" ? 1 : n.kind === "Keystone" ? 2.2 : 1.65);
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
    if (props.draft.tree.jewels[n.id]) {
      ctx.fillStyle = "#4f7fd0";
      ctx.beginPath();
      ctx.arc(px,py,r*0.55,0,Math.PI*2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(px,py,r,0,Math.PI*2);
    }
    const onWay = picked.value.has(n.id);
    ctx.lineWidth = marked || match || onWay ? 3 : active ? 2 : 1;
    ctx.strokeStyle = onWay ? (remove ? "#e07a62" : "#fff") : marked ? "#fff" : match ? "#69e5ff" : active ? hue : n.kind === "Normal" ? "#5a4b38" : "#977748";
    ctx.stroke();
    const change = changes.value?.added.has(n.id) ? "#8fd07a" : changes.value?.gone.has(n.id) ? "#e07a62" : "";
    if (change) {
      ctx.beginPath();
      ctx.arc(px,py,r+4,0,Math.PI*2);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = change;
      ctx.stroke();
    }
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
  if (e.button) return;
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
  for (const n of shown.value) {
    if (n.kind === "OnlyImage") continue;
    const r = (n.x-px)**2+(n.y-py)**2;
    if (r < distance) { nearest = n; distance = r; }
  }
  pointerRight.value = e.offsetX > el.clientWidth / 2;
  if (hover.value !== nearest) hover.value = nearest;
}
function up(e: PointerEvent) {
  const click = drag && !drag.moved;
  drag = undefined;
  if (!click) return;
  move(e);
  if (hover.value) act(hover.value,e.shiftKey);
}
const observer = new ResizeObserver(draw);
onMounted(() => { observer.observe(canvas.value!); fitBuild(); window.addEventListener("keydown",keys); });
onUnmounted(() => { observer.disconnect(); window.removeEventListener("keydown",keys); });
watch([() => props.draft,hits,found,hover,changes,plan,waiting],draw,{ flush: "post" });
</script>

<template>
  <Teleport to="body" :disabled="!full">
    <div class="tree" :class="{ full }">
      <div class="tools">
        <div class="seg" role="group" aria-label="Points to spend">
          <button v-for="(label, i) in ['Normal points', 'Weapon set I', 'Weapon set II']" :key="i" type="button" :aria-pressed="mode === i" @click="mode = i as PointMode">
            <i :style="{ background: colors[i] }" />{{ label }} <small>{{ [counts.main, counts.one, counts.two][i] }}{{ i ? ` of ${draft.tree.setLimit}` : "" }}</small>
          </button>
        </div>
        <label>Attributes on the way
          <Select :value="attribute" @change="attribute = ($event.target as HTMLSelectElement).value"><option v-for="a in ATTRIBUTES" :key="a">{{ a }}</option></Select>
        </label>
        <label v-if="!same"><input v-model="marks" type="checkbox" /> Mark changes since "{{ compared.note }}"</label>
      </div>
      <div class="map">
        <canvas
          ref="canvas" role="img" :class="{ point: typeof plan === 'object' }"
          aria-label="Passive tree. Drag to move, scroll to zoom, click a passive to take it or take it back. The search does the same without the picture."
          @wheel.prevent="zoom($event.deltaY < 0 ? 1.18 : 1/1.18,$event.offsetX-canvas!.clientWidth/2,$event.offsetY-canvas!.clientHeight/2)"
          @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="drag = undefined" @pointerleave="hover = undefined"
        />
        <div class="find">
          <input v-model="query" class="input" type="search" placeholder="Find a passive or modifier" aria-label="Find a passive or modifier" />
          <div v-if="query.trim().length > 1" class="results">
            <p>{{ matches.length ? `${plural(matches.length, "passive")} marked on the tree` : "Nothing on the tree matches." }}</p>
            <div v-for="n in listed" :key="n.id" class="hit">
              <button type="button" class="to" :aria-current="found?.id === n.id || undefined" @click="focus(n)"><strong>{{ nameOf(n) }}</strong><small>{{ n.stats?.join(", ") }}</small></button>
              <button type="button" class="btn btn-sm" :disabled="busy || typeof planClick(draft, map, n.id, mode) === 'string'" :aria-label="`${allocated.has(n.id) ? 'Take back' : 'Take'} ${n.name}`" @click="act(n)">{{ allocated.has(n.id) ? "Take back" : "Take" }}</button>
            </div>
          </div>
        </div>
        <div class="view">
          <slot v-if="full" />
          <button v-if="draft.ascendancy" type="button" class="btn btn-sm" @click="focus(shown.find((n) => n.kind === 'AscendClassStart' && allocated.has(n.id)))">{{ draft.ascendancy }} {{ counts.ascendancy }} of 8</button>
          <button type="button" class="btn btn-sm" @click="fitBuild()">Whole build</button>
          <button type="button" class="btn btn-sm btn-icon" aria-label="Zoom out" @click="zoom(0.75)">−</button>
          <button type="button" class="btn btn-sm btn-icon" aria-label="Zoom in" @click="zoom(1.33)">+</button>
          <button ref="fullButton" type="button" class="btn btn-sm" @click="toggleFull">{{ full ? "Close" : "Full window" }}</button>
        </div>
        <div v-if="hover && !hover.start" class="tip" :class="{ left: pointerRight }">
          <strong>{{ nameOf(hover) }}</strong>
          <small v-if="hover.free || hover.kind === 'Notable' || hover.kind === 'Keystone'">{{ hover.free ? "Campaign reward" : hover.kind }}</small>
          <div v-for="(line, i) in lines(hover)" :key="i">{{ line }}</div>
          <p>{{ busy ? "Calculating the last change…" : action.text }}</p>
          <p v-if="action.warn && !busy" class="warn">{{ action.warn }}</p>
        </div>
      </div>
      <details v-if="!full && big.length" class="have">
        <summary>Notables and keystones taken: {{ big.length }}</summary>
        <div><button v-for="n in big" :key="n.id" type="button" class="btn btn-sm btn-quiet" @click="focus(n)"><i :style="{ background: colors[sets.get(n.id) ?? 0] }" />{{ n.name }}</button></div>
      </details>
    </div>
  </Teleport>
</template>

<style scoped>
.tree { display: grid; gap: var(--s2); min-width: 0; }
.tree.full { position: fixed; z-index: 40; inset: 32px 0 0; grid-template-rows: auto minmax(0, 1fr); padding: var(--s3); background: var(--wood-1); color: var(--text); }
.tools { display: flex; flex-wrap: wrap; align-items: center; gap: var(--s2) var(--s4); color: var(--text-2); font-size: var(--text-sm); }
.tools label { display: flex; align-items: center; gap: var(--s2); min-width: 0; }
.seg { display: flex; flex-wrap: wrap; border: 1px solid var(--grain-strong); border-radius: var(--radius-sm); overflow: hidden; }
.seg button { display: flex; align-items: center; gap: 6px; padding: 6px var(--s3); border: 0; background: none; color: var(--text-2); font: inherit; cursor: pointer; }
.seg button:hover { color: var(--text); }
.seg button[aria-pressed="true"] { background: var(--wood-4); color: var(--text); font-weight: 600; }
.seg small { font-weight: 400; font-variant-numeric: tabular-nums; }
i { flex: none; width: 8px; height: 8px; border-radius: 50%; }
.map { position: relative; min-width: 0; }
canvas { display: block; width: 100%; height: clamp(440px, calc(100vh - 430px), 1100px); border: 1px solid var(--grain); border-radius: var(--radius); background: radial-gradient(circle, #11151b, #030304 78%); touch-action: none; cursor: grab; }
canvas.point { cursor: pointer; }
.full .map, .full canvas { height: 100%; }
.find { position: absolute; top: 10px; left: 10px; width: min(270px, calc(100% - 20px)); }
.find .input { width: 100%; }
.results { max-height: 330px; margin-top: 4px; padding: var(--s2); border: 1px solid var(--grain-strong); border-radius: var(--radius-sm); background: var(--wood-1); overflow: auto; font-size: var(--text-sm); scrollbar-width: thin; }
.results p { margin: 0 0 var(--s1); color: var(--text-2); }
.hit { display: flex; align-items: center; gap: var(--s2); border-top: 1px solid var(--grain); }
.to { flex: 1; min-width: 0; padding: 6px 0; border: 0; background: none; color: var(--text); font: inherit; text-align: left; cursor: pointer; }
.to small { display: block; color: var(--text-2); }
.to:hover strong, .to[aria-current] strong { text-decoration: underline; }
.view { position: absolute; right: 10px; bottom: 10px; display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 5px; max-width: calc(100% - 20px); }
.tip { position: absolute; top: 10px; right: 10px; max-width: min(330px, 46%); padding: 10px 12px; border: 1px solid var(--grain-strong); border-radius: var(--radius-sm); background: var(--wood-1); box-shadow: 0 6px 24px #000; color: var(--text-2); font-size: var(--text-sm); pointer-events: none; }
.tip.left { top: auto; right: auto; bottom: 10px; left: 10px; }
.tip strong { display: block; color: var(--text); font-size: var(--text-base); }
.tip small { display: block; }
.tip p { margin: var(--s2) 0 0; color: var(--text); }
.tip .warn { color: var(--warn); }
.have { color: var(--text-2); font-size: var(--text-sm); }
.have summary { cursor: pointer; }
.have div { display: flex; flex-wrap: wrap; gap: var(--s1); margin-top: var(--s2); }
.have button { gap: 6px; }
</style>
