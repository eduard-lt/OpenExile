<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { listen } from "@tauri-apps/api/event";
import { label as keyLabel } from "../hotkeys.ts";
import { character, type Catalog, type Character, type GemChoice } from "../lab/character.ts";
import { compare, changeText, modelWarnings, type Version } from "../lab/history.ts";
import EquipmentSheet from "./EquipmentSheet.vue";
import GameArt from "./GameArt.vue";
import { gemCell, itemCell } from "../lab/art.ts";
import CharacterTree from "./CharacterTree.vue";

const props = defineProps<{ draft: Character; catalog: Catalog; base: Version; busy: boolean; copyKey: string }>();
const emit = defineEmits<{ edit: [op: string, args: Record<string, unknown>, note: string] }>();
const tab = ref("Equipment");
const preview = computed(() => ({ ...props.base, stats: props.draft.stats, summary: props.draft.summary }));
const stats = computed(() => compare(props.base, preview.value).stats);
const warnings = computed(() => modelWarnings(preview.value));
const format = (n?: number) => n?.toLocaleString("en", { maximumFractionDigits: 1 }) ?? "–";
const digits = (event: Event) => (event.target as HTMLInputElement).valueAsNumber;
const slotName = ref("Helmet");
const capture = ref(false);
const missed = ref(false);
let stopped = false;
let unlisten: (() => void) | undefined;
onMounted(async () => {
  unlisten = await listen<string>("lab://item", ({ payload }) => {
    if (!capture.value || stopped) return;
    missed.value = props.busy;
    if (!props.busy) emit("edit", "equip", { slot: slotName.value, raw: payload, auto: true }, "equipped hovered item");
  });
  if (stopped) unlisten();
});
onUnmounted(() => { stopped = true; unlisten?.(); });
watch(tab, () => { capture.value = false; });
const slot = computed(() => props.draft.slots.find(s => s.name === slotName.value)!);
const item = (id: number) => props.draft.inventory.find(i => i.id === id);
const equipped = computed(() => item(slot.value?.item));
const raw = ref("");
const simple = (name: string) => name.replace(/ Swap.*$/, "");
const expanded = ref(-1);
function label(name: string) {
  return name.startsWith("Weapon 1") ? "Main hand" : name.startsWith("Weapon 2") ? "Off hand" : name;
}
watch(() => props.draft, d => {
  if (d.equippedSlot) slotName.value = d.equippedSlot;
  if (!slot.value) slotName.value = d.slots.find(s => simple(s.name) === simple(slotName.value))?.name ?? "Helmet";
  supports.value = [];
  supporting.value = 0;
});
watch([slotName, () => equipped.value?.raw], () => { raw.value = equipped.value?.raw ?? ""; }, { immediate: true });
const available = computed(() => props.draft.inventory.filter(i => i.fits.includes(slotName.value) && i.id !== slot.value?.item));
const bases = computed(() => {
  const type = slotName.value.split(/ \d/)[0];
  return props.catalog.bases.filter(b => type === "Weapon" ? !/Helmet|Gloves|Boots|Body Armour|Ring|Amulet|Charm|Belt|Flask|Jewel|Limb|Coin/.test(b.kind) : b.kind?.includes(["Arm","Leg"].includes(type) ? "Limb" : type))
    .sort((a,b) => a.name.localeCompare(b.name));
});
function chooseBase(event: Event) {
  const field = event.target as HTMLSelectElement;
  raw.value = "Rarity: RARE\nPlanned Gear\n" + field.value + "\nImplicits: 0\n";
  field.value = "";
}

const skill = ref("");
const supports = ref<GemChoice[]>([]);
const supporting = ref(0);
const loading = ref(false);
const problem = ref("");
const sorted = computed(() => [...props.catalog.gems].sort((a,b) => a.name.localeCompare(b.name)));
async function showSupports(group: number) {
  problem.value = "";
  loading.value = true;
  try {
    supports.value = (await character<{ supports: GemChoice[] }>("supports", props.draft.xml, { group })).supports;
    supporting.value = group;
  } catch (e) {
    problem.value = String(e);
  } finally {
    loading.value = false;
  }
}
function numberChange(event: Event, group?: number, slot?: number, key = "level") {
  const n = digits(event);
  if (!Number.isFinite(n)) return;
  emit("edit", group ? "gem" : "set_level", { group, slot, [key]: n }, (group ? "gem " : "") + key + " " + n);
}
</script>

<template>
  <div class="editor">
    <div class="bar">
      <button v-for="name in ['Equipment', 'Skills', 'Passive tree', 'Stats']" :key="name" class="btn"
        :aria-pressed="tab === name" @click="tab = name">{{ name }}</button>
      <label>Level <input class="input num" type="number" min="1" max="100" :value="draft.level" :disabled="busy" @change="numberChange($event)" /></label>
    </div>
    <div class="metrics">
      <div v-for="s in stats.filter(s => ['CombinedDPS','TotalEHP','Life','EnergyShield','Mana','Spirit'].includes(s.key))" :key="s.key">
        <small>{{ s.label }}</small><strong>{{ format(s.to) }}</strong>
        <span v-if="s.better !== undefined" :class="s.better ? 'good' : 'bad'">{{ changeText(s) }}</span>
      </div>
    </div>
    <div class="bar">
      <button v-for="n in [1,2]" :key="n" class="btn btn-sm" :disabled="busy" :aria-pressed="draft.weapon === n"
        @click="draft.weapon !== n && emit('edit','weapon',{ set:n }, 'weapon set ' + n)">Weapon set {{ n === 1 ? 'I' : 'II' }}</button>
      <small>{{ draft.summary.skills.find(g => g.main)?.gems.find(g => !g.support)?.name || 'No main skill' }}</small>
      <small v-if="draft.calculatedSet && draft.calculatedSet !== draft.weapon" class="bad">Main skill uses set {{ draft.calculatedSet }}. Stats follow that set.</small>
    </div>
    <p v-for="w in warnings" :key="w" class="bad">{{ w }}</p>
    <fieldset :disabled="busy || loading">
      <div v-if="tab === 'Equipment'" class="bar">
        <label v-if="copyKey"><input v-model="capture" type="checkbox" /> Equip hovered items with {{ keyLabel(copyKey) }}</label>
        <small v-else>Set Copy hovered item in Hotkeys to equip from the game.</small>
        <small v-if="capture">Hover in game and press {{ keyLabel(copyKey) }}. Uses the selected slot if compatible, then an empty slot, then replaces the first match.</small>
        <small v-if="capture && missed" class="bad">Still calculating. Copy the last item again.</small>
      </div>
      <div v-if="tab === 'Equipment'" class="equipment">
        <EquipmentSheet :draft="draft" :selected="slotName" @select="slotName = $event" />
        <div class="panel">
          <div class="bar"><strong>{{ label(slotName) }} · {{ equipped?.name || "Empty" }}</strong>
            <button v-if="equipped" class="btn btn-sm" @click="emit('edit','equip',{slot:slotName}, 'removed ' + slotName)">Unequip</button>
          </div>
          <div v-for="i in available" :key="i.id" class="candidate" :title="i.raw">
            <GameArt class="icon" kind="gear" :cell="itemCell(i)" />{{ i.name }}
            <button class="btn btn-sm" @click="emit('edit','equip',{slot:slotName,item:i.id}, 'equipped ' + i.name)">Equip</button>
          </div>
          <small>Paste an item copied in game, edit its modifiers, or start with a base. Each edit creates a copy.</small>
          <select class="select" aria-label="Item base" @change="chooseBase">
            <option disabled selected value="">Choose a base…</option>
            <option v-for="b in bases" :key="b.name" :value="b.name">{{ b.name }} · {{ b.kind }}</option>
          </select>
          <textarea v-model="raw" class="input" aria-label="Item text" placeholder="Paste item here…" rows="9" />
          <button class="btn btn-primary" :disabled="!raw.trim() || raw === equipped?.raw" @click="emit('edit','equip',{slot:slotName,raw:raw.trim()}, 'changed ' + slotName)">Equip in {{ label(slotName) }}</button>
        </div>
      </div>
      <template v-else-if="tab === 'Skills'">
        <div class="bar">
          <input v-model="skill" class="input" list="active-gems" placeholder="Find an active gem…" aria-label="Active gem" />
          <datalist id="active-gems"><option v-for="g in sorted" :key="g.id" :value="g.name" /></datalist>
          <button class="btn btn-primary" :disabled="!sorted.some(g => g.name === skill)"
            @click="emit('edit','add_skill',{gemId:sorted.find(g => g.name === skill)?.id}, 'added ' + skill); skill = ''">Add skill</button>
        </div>
        <p v-if="problem" class="bad">{{ problem }}</p>
        <div class="bar budget">
          <span>Strength {{ format(draft.stats.Str) }}</span><span>Dexterity {{ format(draft.stats.Dex) }}</span>
          <span>Intelligence {{ format(draft.stats.Int) }}</span><span>Spirit {{ format(draft.stats.Spirit) }}</span>
        </div>
        <p v-if="!draft.summary.skills.length">Choose an active gem above to start linking supports.</p>
        <div class="cards">
        <section v-for="(g,i) in draft.summary.skills" :key="i" class="panel card" :class="{ editing: expanded === i }">
          <button class="skillTitle" :aria-expanded="expanded === i" @click="expanded = expanded === i ? -1 : i">
            <GameArt class="icon" kind="skills" :cell="gemCell(g.gems[0])" />
            <span><strong>{{ g.label || g.gems[0]?.name || 'Skill ' + (i+1) }}</strong>
              <small>Level {{ g.gems[0]?.level ?? '–' }} · {{ ['Both sets','Set I','Set II'][draft.skillSets[i].set] }}</small>
            </span>
            <small v-if="g.main">Main skill</small>
            <span class="editLink">{{ expanded === i ? 'Done' : 'Edit' }}</span>
          </button>
          <template v-if="expanded !== i">
            <button v-for="(gem,j) in g.gems.slice(1)" :key="j" class="support gem" :class="{ off:!gem.enabled }" @click="expanded = i">
              <GameArt class="icon" kind="skills" :cell="gemCell(gem)" />{{ gem.name }}
            </button>
          </template>
          <template v-else>
          <div class="bar">
            <button v-if="!g.main" class="btn btn-sm" @click="emit('edit','set_main',{group:i+1}, 'changed main skill')">Make main</button>
            <select class="select" aria-label="Skill weapon set" :value="draft.skillSets[i].set" :disabled="draft.skillSets[i].locked"
              @change="emit('edit','skill_set',{group:i+1,set:Number(($event.target as HTMLSelectElement).value)}, 'changed skill weapon set')">
              <option value="0">Both sets</option><option value="1">Set I</option><option value="2">Set II</option>
            </select>
            <button v-if="!draft.skillSets[i].granted" class="btn btn-sm btn-quiet" @click="emit('edit','remove_skill',{group:i+1}, 'removed skill group')">Remove skill</button>
          </div>
          <div v-for="(gem,j) in g.gems" :key="j" class="bar gem">
            <GameArt class="icon" kind="skills" :cell="gemCell(gem)" />
            <label><input type="checkbox" :checked="gem.enabled" @change="emit('edit','gem',{group:i+1,slot:j+1,enabled:!gem.enabled}, 'toggled ' + gem.name)" />
              {{ gem.support ? '↳ ' : '' }}{{ gem.name }}</label>
            <label>Level <input class="input num" type="number" min="1" max="40" :value="gem.level" @change="numberChange($event,i+1,j+1)" /></label>
            <label>Quality <input class="input num" type="number" min="0" max="100" :value="gem.quality" @change="numberChange($event,i+1,j+1,'quality')" /></label>
            <button v-if="gem.support || g.gems.filter(x => !x.support).length > 1" class="btn btn-sm btn-quiet" @click="emit('edit','remove_gem',{group:i+1,slot:j+1}, 'removed ' + gem.name)">Remove</button>
          </div>
          </template>
          <button v-if="supporting !== i+1" class="btn btn-sm" @click="showSupports(i+1)">＋ Add support</button>
          <select v-else-if="supports.length" class="select" aria-label="Add support" @change="emit('edit','add_support',{group:i+1,gemId:($event.target as HTMLSelectElement).value}, 'added support')">
            <option value="" selected disabled>Choose a compatible support…</option>
            <option v-for="sup in supports" :key="sup.id" :value="sup.id">{{ sup.name }}</option>
          </select>
          <small v-else>No compatible supports found.</small>
        </section>
        </div>
      </template>
      <CharacterTree v-else-if="tab === 'Passive tree'" :nodes="catalog.nodes" :draft="draft" @edit="(op,args,note) => emit('edit',op,args,note)" />
      <table v-else>
        <thead><tr><th>Stat</th><th>Saved</th><th>Draft</th><th>Change</th></tr></thead>
        <tbody><tr v-for="s in stats" :key="s.key"><td>{{ s.label }}</td><td>{{ format(s.from) }}</td><td>{{ format(s.to) }}</td>
          <td :class="{good:s.better, bad:s.better === false}">{{ changeText(s) }}</td></tr></tbody>
      </table>
    </fieldset>
  </div>
</template>

<style scoped>
.editor { padding: 0 var(--s4) var(--s4); }
.bar,.candidate { display:flex; flex-wrap:wrap; align-items:center; gap:8px; margin-bottom:12px }
.bar label:first-child,.bar strong,.bar button:nth-child(4) { margin-right:auto }
.num { width:72px }
fieldset { border:0; margin:0; padding:0; min-width:0 }
.metrics { display:grid; grid-template-columns:repeat(auto-fit,minmax(105px,1fr)); gap:10px; padding:12px 0; margin-bottom:14px; border-block:1px solid var(--grain) }
small,.metrics span { display:block; font-size:var(--text-sm); color:var(--text-2) }
.metrics strong { font-size:var(--text-lg); font-variant-numeric:tabular-nums }
.good,.metrics .good { color:var(--ok) }
.bad,.metrics .bad { color:var(--avoid) }
.equipment { display:grid; grid-template-columns:minmax(0,1.42fr) minmax(245px,1fr); gap:14px; align-items:start }
.editor { container-type:inline-size }
@container (max-width:620px) { .equipment { grid-template-columns:1fr } }
.panel { background:var(--wood-1); border:1px solid var(--grain); border-radius:var(--radius); padding:12px; color:var(--text) }
.select { appearance:auto; padding-right:8px }
.cards { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,255px),1fr)); gap:10px }
.card.panel { align-content:start; margin:0; gap:5px; background:linear-gradient(130deg,#2c251e,#191614); padding:10px }
.card.editing { grid-column:1/-1; border-color:var(--brass) }
.card .skillTitle,.card .support { display:flex; text-align:left; align-items:center; gap:10px; padding:4px; background:none; border:none; color:var(--text); cursor:pointer; font:inherit }
.card .skillTitle { padding-bottom:10px; border-bottom:1px solid var(--grain); flex-wrap:wrap }
.skillTitle strong { display:block; margin-bottom:3px }
.editLink { margin-left:auto; color:var(--brass); font-size:var(--text-sm) }
.card .support { font-size:var(--text-sm); justify-content:flex-start }
.card .support:hover,.skillTitle:hover { background:#ffffff0b }
.icon { width:42px; height:42px; flex:none; border:1px solid #816441; background:#0d0b09; box-shadow:inset 0 0 5px #000 }
.support .icon { width:26px; height:26px; border-radius:50% }
.off { opacity:.55 }
.card > .btn { justify-self:start; margin-top:5px }
.budget { color:var(--text-2); gap:16px; font-size:var(--text-sm) }
.budget span:nth-child(1) { color:#ec988a }
.budget span:nth-child(2) { color:#a3d199 }
.budget span:nth-child(3) { color:#a3c4f6 }
.btn[aria-pressed=true] { background:var(--label); color:var(--ink) }
.panel { display:grid; gap:10px; margin-bottom:10px; min-width:0 }
.panel > * { min-width:0; max-width:100%; margin:0 }
textarea.input { height:auto; resize:vertical; font:13px/1.5 var(--font-mono) }
.candidate,.gem { padding:8px 0; border-top:1px solid var(--grain); justify-content:space-between }
@media (hover:hover) { .candidate:not(:hover,:focus-within) button { opacity:0 } }
table { width:100%; font-variant-numeric:tabular-nums; text-align:right }
td,th { padding:7px; border-bottom:1px solid var(--grain) }
td:first-child,th:first-child { text-align:left }
</style>
