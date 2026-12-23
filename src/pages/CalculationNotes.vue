<script setup lang="ts">
import { computed, ref } from "vue";
import type { Summary } from "../lab/history.ts";
import Icon from "../ui/Icon.vue";

const props = defineProps<{ summary: Summary; version?: string }>();
const dialog = ref<HTMLDialogElement>();
const items = computed(() => props.summary.items.filter(i => i.unsupported));
const lines = computed(() => items.value.reduce((sum, i) => sum + (i.unsupported ?? 0), 0));
const gems = computed(() => props.summary.skills.flatMap(g => g.gems.filter(gem => !gem.known)));
const label = computed(() => [
  lines.value && `${lines.value} skipped line${lines.value === 1 ? "" : "s"}`,
  gems.value.length && `${gems.value.length} unknown gem${gems.value.length === 1 ? "" : "s"}`,
].filter(Boolean).join(" · "));

function slotLabel(name: string) {
  const match = /^Weapon ([12])( Swap)?$/.exec(name);
  if (!match) return name;
  return `${match[1] === "1" ? "Main hand" : "Off hand"} · Set ${match[2] ? "II" : "I"}`;
}
</script>

<template>
  <template v-if="label">
    <button class="btn btn-sm notes" aria-haspopup="dialog" @click="dialog?.showModal()">
      <Icon name="warn" :size="14" /> PoB · {{ label }} <Icon name="right" :size="12" />
    </button>
    <dialog ref="dialog" aria-label="Calculation details" @click.self="dialog?.close()">
      <div class="content">
        <header>
          <strong>Calculation details</strong>
          <button class="btn btn-sm" autofocus @click="dialog?.close()">Close</button>
        </header>
        <div class="body">
          <p>Path of Building {{ version }} couldn’t model everything in this build. The affected stats may differ in game.</p>
          <template v-if="items.length">
            <h3>{{ lines }} skipped {{ lines === 1 ? 'line' : 'lines' }} across {{ items.length }} {{ items.length === 1 ? 'slot' : 'slots' }}</h3>
            <p>Includes both weapon sets. A single modifier can span several lines.</p>
            <section v-for="item in items" :key="item.slot">
              <small>{{ slotLabel(item.slot) }}</small>
              <strong>{{ item.name }}</strong>
              <ul v-if="item.skippedLines?.length">
                <li v-for="(line,index) in item.skippedLines" :key="index">{{ line }}</li>
              </ul>
              <p v-else>{{ item.unsupported }} skipped. This older snapshot only saved the count.</p>
            </section>
          </template>
          <h3 v-if="gems.length">Unknown gems</h3>
          <ul v-if="gems.length"><li v-for="(gem,i) in gems" :key="i">{{ gem.name }}</li></ul>
        </div>
      </div>
    </dialog>
  </template>
</template>

<style scoped>
.notes { margin-left:auto; color:var(--warn); background:var(--warn-fill); border:1px solid var(--brass-soft) }
dialog { width:min(580px,94vw); max-height:85vh; padding:0; border:1px solid var(--grain-strong); border-radius:var(--radius); background:var(--wood-2); color:var(--text); box-shadow:0 12px 64px #0009 }
dialog::backdrop { background:#0009 }
header { display:flex; align-items:center; justify-content:space-between; padding:12px 18px; background:var(--wood-3); position:sticky; top:0 }
.body { padding:14px 18px; line-height:1.5 }
h3 { margin:14px 0 2px; font-size:var(--text-md) }
p,ul { color:var(--text-2); font-size:var(--text-sm); margin:0 }
ul { padding-left:18px; margin-top:5px }
section { border-top:1px solid var(--grain); margin-top:12px; padding-top:10px }
small { display:block; color:var(--brass); margin-bottom:2px }
</style>
