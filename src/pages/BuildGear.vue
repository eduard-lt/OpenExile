<script setup lang="ts">
// The character's gear on the build page. Click a piece to read it, then change it there.
import { listen } from "@tauri-apps/api/event";
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { label as keyLabel } from "../hotkeys.ts";
import { itemCell } from "../lab/art.ts";
import type { Catalog, Character } from "../lab/character.ts";
import type { Summary } from "../lab/history.ts";
import { itemText } from "../lab/item-lines.ts";
import EquipmentSheet from "./EquipmentSheet.vue";
import GameArt from "./GameArt.vue";

const props = defineProps<{
  gear: Pick<Character, "slots" | "inventory">;
  /** The open character; without it the gear can be read but not changed. */
  live?: Character;
  summary: Summary;
  catalog?: Catalog;
  busy: boolean;
  copyKey: string;
}>();
const emit = defineEmits<{ edit: [op: string, args: Record<string, unknown>, note: string, topic: string] }>();

const slotName = ref("Weapon 1");
const changing = ref(false);
const raw = ref("");
const simple = (name: string) => name.replace(/ Swap.*$/, "");
const slotLabel = (name: string) => (name.startsWith("Weapon 1") ? "Main hand" : name.startsWith("Weapon 2") ? "Off hand" : name);
const slot = computed(() => props.gear.slots.find((s) => s.name === slotName.value));
const equipped = computed(() => props.gear.inventory.find((i) => i.id === slot.value?.item));
const text = computed(() => equipped.value && itemText(equipped.value.raw));
const skipped = computed(() => new Set(props.summary.items.find((i) => i.slot === slotName.value)?.skippedLines ?? []));
const others = computed(() => props.gear.inventory.filter((i) => i.fits.includes(slotName.value) && i.id !== slot.value?.item));
const bases = computed(() => {
  const type = slotName.value.split(/ \d/)[0];
  const list = props.catalog?.bases ?? [];
  return list
    .filter((b) => (type === "Weapon" ? !/Helmet|Gloves|Boots|Body Armour|Ring|Amulet|Charm|Belt|Flask|Jewel|Limb|Coin/.test(b.kind) : b.kind?.includes(["Arm", "Leg"].includes(type) ? "Limb" : type)))
    .sort((a, b) => a.name.localeCompare(b.name));
});

watch(
  () => props.live,
  (now) => {
    if (now?.equippedSlot) slotName.value = now.equippedSlot;
    if (!slot.value) slotName.value = props.gear.slots.find((s) => simple(s.name) === simple(slotName.value))?.name ?? "Helmet";
  },
);
watch([slotName, () => equipped.value?.raw], () => (raw.value = equipped.value?.raw ?? ""), { immediate: true });
watch(slotName, () => (changing.value = false));

function equip(args: Record<string, unknown>, note: string) {
  emit("edit", "equip", { slot: slotName.value, ...args }, note, `gear:${slotName.value}`);
  changing.value = false;
}
function chooseBase(event: Event) {
  const field = event.target as HTMLSelectElement;
  raw.value = `Rarity: RARE\nPlanned Gear\n${field.value}\nImplicits: 0\n`;
  field.value = "";
}

// Items copied in game with the copy hotkey go straight on, while the player asks for it.
const capture = ref(false);
const missed = ref(false);
let stopped = false;
let unlisten: (() => void) | undefined;
onMounted(async () => {
  unlisten = await listen<string>("lab://item", ({ payload }) => {
    if (!capture.value || stopped) return;
    missed.value = props.busy || !props.live;
    if (!missed.value) emit("edit", "equip", { slot: slotName.value, raw: payload, auto: true }, "", "");
  });
  if (stopped) unlisten();
});
onUnmounted(() => {
  stopped = true;
  unlisten?.();
});
</script>

<template>
  <section class="card" aria-labelledby="gear-title">
    <header>
      <h2 id="gear-title">Gear</h2>
      <div v-if="live" class="sets" role="group" aria-label="Weapon set">
        <button v-for="n in [1, 2]" :key="n" type="button" class="btn btn-sm" :disabled="busy" :aria-pressed="live.weapon === n" @click="live.weapon !== n && emit('edit', 'weapon', { set: n }, `Switched to weapon set ${n === 1 ? 'I' : 'II'}`, 'weapon')">Set {{ n === 1 ? "I" : "II" }}</button>
      </div>
    </header>
    <EquipmentSheet :draft="gear" :selected="slotName" @select="slotName = $event" />

    <div class="item" :class="equipped?.rarity">
      <template v-if="text">
        <h3>{{ text.name }}<small v-if="text.base">{{ text.base }}</small></h3>
        <p v-for="(line, i) in text.lines" :key="i" :class="{ skipped: skipped.has(line) }">{{ line }}</p>
        <p v-if="skipped.size" class="skipped">Path of Building does not count {{ skipped.size === 1 ? "1 line" : `${skipped.size} lines` }} on this item.</p>
      </template>
      <h3 v-else>{{ slotLabel(slotName) }} is empty</h3>
      <div class="acts">
        <button type="button" class="btn btn-sm" :disabled="!live" :aria-expanded="changing" @click="changing = !changing">{{ changing ? "Cancel" : equipped ? "Change item" : "Add an item" }}</button>
        <button v-if="equipped && !changing" type="button" class="btn btn-sm btn-quiet" :disabled="busy || !live" @click="equip({}, `Took off ${equipped.name}`)">Take off</button>
      </div>
    </div>

    <fieldset v-if="changing" :disabled="busy || !live" class="change">
      <template v-if="others.length">
        <h3>From this build</h3>
        <button v-for="i in others" :key="i.id" type="button" class="pick" :title="i.raw" @click="equip({ item: i.id }, `Equipped ${i.name}`)">
          <span class="art"><GameArt kind="gear" :cell="itemCell(i)" /></span>{{ i.name }}
        </button>
      </template>
      <label>
        <span>Paste an item copied in game, or edit this one</span>
        <textarea v-model="raw" class="textarea" rows="8" spellcheck="false" />
      </label>
      <label v-if="bases.length">
        <span>Or start from a plain base</span>
        <select class="select" @change="chooseBase">
          <option disabled selected value="">Choose a base</option>
          <option v-for="b in bases" :key="b.name" :value="b.name">{{ b.name }} · {{ b.kind }}</option>
        </select>
      </label>
      <button type="button" class="btn btn-primary" :disabled="!raw.trim() || raw === equipped?.raw" @click="equip({ raw: raw.trim() }, '')">Put on {{ slotLabel(slotName).toLowerCase() }}</button>
    </fieldset>

    <label v-if="copyKey" class="capture">
      <input v-model="capture" type="checkbox" />
      <span>Put on items I copy in game with {{ keyLabel(copyKey) }}
        <small v-if="capture && missed" class="skipped">Still calculating. Copy the last item again.</small>
        <small v-else-if="capture">Hover an item and press the key. It goes in the slot it fits.</small>
      </span>
    </label>
  </section>
</template>

<style scoped>
.card { min-width: 0; padding: var(--s3); border: 1px solid var(--grain); border-radius: var(--radius); background: var(--wood-2); }
header { display: flex; align-items: center; justify-content: space-between; gap: var(--s2); min-height: 30px; margin-bottom: var(--s2); }
h2 { margin: 0; font-size: var(--text-lg); font-weight: 600; }
.sets, .acts { display: flex; flex-wrap: wrap; gap: var(--s1); }
.sets .btn[aria-pressed="true"] { background: var(--label); color: var(--ink); }
.item { --rarity: var(--rarity-normal); margin-top: var(--s3); padding: var(--s3); border-top: 2px solid var(--rarity); background: var(--wood-0); color: var(--rarity-magic); font-size: var(--text-sm); text-align: center; overflow-wrap: anywhere; }
.item.MAGIC { --rarity: var(--rarity-magic); }
.item.RARE { --rarity: var(--rarity-rare); }
.item.UNIQUE { --rarity: var(--rarity-unique); }
.item h3 { margin: 0 0 var(--s2); color: var(--rarity); font-size: var(--text-md); }
.item h3 small { display: block; font-weight: 400; }
.item p { margin: 2px 0; }
.item .skipped, .skipped { color: var(--warn); }
.item .acts { justify-content: center; margin-top: var(--s3); }
.change { display: grid; gap: var(--s3); min-width: 0; margin: var(--s3) 0 0; padding: 0; border: 0; }
.change h3 { margin: 0; color: var(--text-2); font-size: var(--text-sm); font-weight: 400; }
.change label { display: grid; gap: var(--s1); min-width: 0; color: var(--text-2); font-size: var(--text-sm); }
.change .textarea, .change .select { width: 100%; min-width: 0; }
.change .btn { justify-self: start; }
.pick { display: flex; align-items: center; gap: var(--s2); padding: var(--s1); border: 1px solid var(--grain); border-radius: var(--radius-sm); background: var(--wood-1); color: var(--text); font: inherit; font-size: var(--text-sm); text-align: left; cursor: pointer; }
.pick:hover { background: var(--wood-3); }
.art { display: grid; place-items: center; flex: none; width: 32px; height: 32px; }
.art canvas { width: 100%; height: 100%; }
.capture { display: flex; gap: var(--s2); align-items: flex-start; margin-top: var(--s3); color: var(--text-2); font-size: var(--text-sm); cursor: pointer; }
.capture small { display: block; }
</style>
