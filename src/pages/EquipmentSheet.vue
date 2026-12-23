<script setup lang="ts">
import { computed, ref } from "vue";
import GameArt from "./GameArt.vue";
import { itemCell, layout } from "../lab/art.ts";
import type { Character } from "../lab/character.ts";
import { itemText } from "../lab/item-lines.ts";

const props = defineProps<{ draft: Pick<Character, "slots" | "inventory">; selected: string }>();
defineEmits<{ select: [name: string] }>();
const slots = computed(() => props.draft.slots.map(slot => {
  const name = slot.name.replace(/ Swap.*$/, "");
  const label = name === "Weapon 1" ? "Main hand" : name === "Weapon 2" ? "Off hand" : name;
  const item = props.draft.inventory.find(i => i.id === slot.item);
  const [col,row,width,height] = layout[name] ?? [];
  return { ...slot,label,item,cell:itemCell(item,name),width,height,
    style: { gridArea: row + " / " + col + " / span " + height + " / span " + width } };
}));
const extra = computed(() => slots.value.filter(s => !s.width));
const over = ref("");
const inspected = computed(() => slots.value.find(s => s.name === over.value));
</script>

<template>
  <div class="inventory">
    <div class="sheet">
      <button v-for="s in slots.filter(s => s.width)" :key="s.name" :style="s.style"
        :aria-label="s.label + ' · ' + (s.item?.name || 'Empty')" :aria-pressed="selected === s.name"
        :class="['slot',s.item?.rarity || 'empty',{ tall:s.height > s.width }]"
        @mouseenter="over=s.name" @focus="over=s.name" @blur="over=''" @mouseleave="over=''" @click="$emit('select',s.name)">
        <GameArt class="art" kind="gear" :cell="s.cell" />
        <span v-if="s.width >= 4" class="caption">{{ s.label }}</span>
      </button>
      <div v-if="inspected" class="tooltip" :class="{ right:parseInt(inspected.style.gridArea.split('/')[1]) < 9 }">
        <small>{{ inspected.label }} · {{ inspected.item?.rarity || 'Empty' }}</small>
        <strong>{{ inspected.item?.name || 'Select to equip' }}</strong>
        <div v-if="inspected.item">{{ itemText(inspected.item.raw).lines.join('\n') }}</div>
      </div>
    </div>
    <details v-if="extra.length" :open="extra.some(s => s.item || s.name === selected)">
      <summary>Additional slots · {{ extra.length }}</summary>
      <button v-for="s in extra" :key="s.name" class="btn btn-sm" :aria-pressed="selected === s.name" @click="$emit('select',s.name)"><GameArt v-if="s.item" kind="gear" :cell="s.cell" class="mini" />{{ s.item?.name || s.label }}</button>
    </details>
  </div>
</template>

<style scoped>
.inventory { min-width:0; background:radial-gradient(ellipse at 50% 40%,#44362666,transparent 70%),#110f0e; border:1px solid var(--grain); padding:12px; border-radius:var(--radius) }
.sheet { position:relative; display:grid; grid-template-columns:repeat(18,1fr); grid-template-rows:repeat(17,1fr); gap:3px; aspect-ratio:18/17; max-width:540px; margin:auto }
.slot { --edge:#b5aba1; position:relative; display:grid; place-items:center; min-width:0; min-height:0; padding:0; border:1px solid var(--edge); background:linear-gradient(#080809 10%,color-mix(in srgb,var(--edge) 18%,#080809)); box-shadow:inset 0 0 8px #000; cursor:pointer; overflow:hidden }
.empty { --edge:#584939 }
.MAGIC { --edge:#9396ed }
.RARE { --edge:#efce6e }
.UNIQUE { --edge:#e08042 }
.art { width:96%; height:96%; position:absolute }
.mini { width:26px; height:26px }
.empty .art { opacity:.42; filter:grayscale(.7) sepia(.35) }
.slot:hover .art,.slot:focus-visible .art { opacity:1 }
.slot:hover,.slot[aria-pressed=true] { border-color:#ffe6a3; box-shadow:0 0 9px #dcad5366,inset 0 0 11px #dca45344 }
.caption { position:absolute; bottom:0; left:0; right:0; color:#e7d8bd; font-size:clamp(9px,1vw,12px); background:#080706cc; padding:2px 0 }
.tooltip { position:absolute; left:0; top:10%; width:48%; padding:10px; white-space:pre-line; overflow-wrap:anywhere; background:#0c0a08fa; border:1px solid #977545; font-size:12px; color:#c0bcf2; pointer-events:none; z-index:2; box-shadow:0 6px 24px #000; max-height:85%; overflow:hidden }
.tooltip.right { left:auto; right:0 }
.tooltip strong,.tooltip small { display:block; color:#f0d293; margin-bottom:5px }
details { margin-top:10px; font-size:var(--text-sm); color:var(--text-2) }
summary { cursor:pointer }
details button { margin:6px 4px 0 0 }
</style>
