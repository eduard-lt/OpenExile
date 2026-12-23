<script setup lang="ts">
// One skill on the build page: its number at a glance; opened, how the number is made and
// everything that can be changed on it.
import { computed, ref, watch } from "vue";
import { gemCell } from "../lab/art.ts";
import { character, type Character, type GemChoice } from "../lab/character.ts";
import { exclusive } from "../lab/engine-queue.ts";
import type { Summary } from "../lab/history.ts";
import { headline, short, type SkillNumbers } from "../lab/numbers.ts";
import Icon from "../ui/Icon.vue";
import GameArt from "./GameArt.vue";

const props = defineProps<{ skill: SkillNumbers; group: Summary["skills"][number]; live?: Character; settled: boolean; busy: boolean; open: boolean }>();
const emit = defineEmits<{ toggle: []; edit: [op: string, args: Record<string, unknown>, note: string, topic: string] }>();

/** Spirit skills and skills that are off can be switched without opening them. */
const quick = computed(() => !props.open && (!!props.skill.spirit || !props.skill.enabled));
const active = computed(() => props.group.gems.find((g) => !g.support));
const name = computed(() => props.skill.name || active.value?.name || props.group.label || `Skill ${props.skill.group}`);
const supports = computed(() => props.group.gems.filter((g) => g.support));
const place = computed(() => props.live?.skillSets[props.skill.group - 1]);
const set = computed(() => place.value?.set ?? props.skill.set);
const number = computed(() => headline(props.skill));
const one = (n: number) => Number(n.toFixed(1)).toLocaleString("en");

const facts = computed(() => {
  const s = props.skill;
  const out: string[] = [];
  if (s.main) out.push("Main skill");
  if (s.from) out.push(`from ${s.from}`);
  if (!s.enabled) out.push("off");
  else if (number.value) {
    if (s.rate) out.push(`${one(s.rate)}/s`);
    if (s.crit) out.push(`${Math.round(s.crit)}% crit`, `${Math.round((s.critMultiplier ?? 0) * 100)}% multiplier`);
  }
  return out.join(", ");
});
const breakdown = computed(() => {
  const s = props.skill;
  const n = (v: number) => Math.round(v).toLocaleString("en");
  const rows: [string, string | undefined][] = [
    ["Average hit", s.average ? n(s.average) : undefined],
    ["Hits per second", s.hitDps ? n(s.hitDps) : undefined],
    ["Poison per second", s.poison ? n(s.poison) : undefined],
    ["Ignite per second", s.ignite ? n(s.ignite) : undefined],
    ["Bleed per second", s.bleed ? n(s.bleed) : undefined],
    ["Minions per second", s.minionDps ? n(s.minionDps) : undefined],
    ["Chance to hit", s.hitChance === undefined ? undefined : `${Math.round(s.hitChance)}%`],
    ["Radius", s.radius ? `${one(s.radius)} m` : undefined],
    ["Duration", s.duration ? `${one(s.duration)} s` : undefined],
  ];
  return rows.filter((r): r is [string, string] => r[1] !== undefined);
});

function edit(op: string, args: Record<string, unknown>, note: string) {
  emit("edit", op, { group: props.skill.group, ...args }, note, `skill:${name.value}`);
}
function toggleSkill() {
  edit("skill_enabled", { enabled: !props.skill.enabled }, `Turned ${props.skill.enabled ? "off" : "on"} ${name.value}`);
}
function gemNumber(event: Event, slot: number, key: "level" | "quality", gem: string) {
  const value = (event.target as HTMLInputElement).valueAsNumber;
  if (Number.isFinite(value)) edit("gem", { slot, [key]: value }, `${gem} to ${key} ${value}`);
}

const choices = ref<GemChoice[]>();
const problem = ref("");
const looking = ref(false);
watch(() => props.live, () => (choices.value = undefined));
async function findSupports() {
  const at = props.live;
  if (!at) return;
  looking.value = true;
  problem.value = "";
  try {
    const { supports: found } = await exclusive(() => character<{ supports: GemChoice[] }>("supports", at.xml, { group: props.skill.group }));
    if (props.live === at) choices.value = found;
  } catch (reason) {
    problem.value = String(reason instanceof Error ? reason.message : reason);
  } finally {
    looking.value = false;
  }
}
function addSupport(event: Event) {
  const id = (event.target as HTMLSelectElement).value;
  const gem = choices.value?.find((g) => g.id === id);
  if (gem) edit("add_support", { gemId: gem.id }, `Added ${gem.name} to ${name.value}`);
}
</script>

<template>
  <li :class="{ off: !skill.enabled }">
    <div class="line">
    <button type="button" class="head" :aria-expanded="open" @click="emit('toggle')">
      <span class="art"><GameArt kind="skills" :cell="gemCell(active)" /></span>
      <span class="who">
        <strong>{{ name }}</strong>
        <small v-if="facts">{{ facts }}</small>
        <span v-if="supports.length && !open" class="mini"><GameArt v-for="(g, i) in supports" :key="i" kind="skills" :cell="gemCell(g)" :title="g.name" /></span>
      </span>
      <span class="number" :class="{ waiting: !settled }">
        <template v-if="skill.spirit"><strong>{{ skill.spirit }}</strong><small>Spirit</small></template>
        <template v-else-if="number"><strong>{{ short(number.value) }}</strong><small>{{ number.label }}</small></template>
      </span>
    </button>
    <button v-if="quick" type="button" class="btn btn-sm" :disabled="busy || !live" :aria-label="`Turn ${skill.enabled ? 'off' : 'on'} ${name}`" @click="toggleSkill">{{ skill.enabled ? "Turn off" : "Turn on" }}</button>
    </div>

    <div v-if="open" class="more">
      <dl v-if="breakdown.length" :class="{ waiting: !settled }">
        <div v-for="[label, value] in breakdown" :key="label"><dt>{{ label }}</dt><dd>{{ value }}</dd></div>
      </dl>
      <p v-if="skill.perUse" class="muted">Path of Building rates this skill per use, so its hits per second assume you use it without a break.</p>
      <fieldset :disabled="busy || !live">
        <div v-for="(gem, i) in group.gems" :key="i" class="gem" :class="{ off: !gem.enabled }">
          <span class="gemicon"><GameArt kind="skills" :cell="gemCell(gem)" /></span>
          <span class="gemname">{{ gem.name }}</span>
          <label>Lv <input class="input" type="number" min="1" max="40" :aria-label="`Level of ${gem.name}`" :value="gem.level" @change="gemNumber($event, i + 1, 'level', gem.name)" /></label>
          <label>Q <input class="input" type="number" min="0" max="100" title="Quality" :aria-label="`Quality of ${gem.name}`" :value="gem.quality" @change="gemNumber($event, i + 1, 'quality', gem.name)" /></label>
          <button v-if="gem.support" type="button" class="btn btn-icon btn-sm btn-quiet" :aria-label="`Remove ${gem.name}`" :title="`Remove ${gem.name}`" @click="edit('remove_gem', { slot: i + 1 }, `Removed ${gem.name} from ${name}`)"><Icon name="close" :size="12" /></button>
          <span v-else class="gap" />
        </div>
        <div class="acts">
          <select v-if="choices?.length" class="select" aria-label="Support to add" @change="addSupport">
            <option value="" selected disabled>Choose a support that fits</option>
            <option v-for="g in choices" :key="g.id" :value="g.id">{{ g.name }}</option>
          </select>
          <span v-else-if="choices" class="muted">No other support fits.</span>
          <button v-else type="button" class="btn btn-sm" :disabled="looking" @click="findSupports">{{ looking ? "Looking…" : "Add a support" }}</button>
          <button v-if="!skill.main" type="button" class="btn btn-sm" @click="edit('set_main', {}, `Made ${name} the main skill`)">Make main skill</button>
          <button type="button" class="btn btn-sm" @click="toggleSkill">{{ skill.enabled ? "Turn off" : "Turn on" }}</button>
          <select v-if="place && !place.locked" class="select" aria-label="Weapon set of this skill" :value="set" @change="edit('skill_set', { set: Number(($event.target as HTMLSelectElement).value) }, `Changed the weapon set of ${name}`)">
            <option :value="0">Both weapon sets</option>
            <option :value="1">Weapon set I</option>
            <option :value="2">Weapon set II</option>
          </select>
          <button v-if="place && !place.granted" type="button" class="btn btn-sm btn-quiet" @click="edit('remove_skill', {}, `Removed ${name}`)">Remove skill</button>
        </div>
      </fieldset>
      <p v-if="problem" class="bad">{{ problem }}</p>
      <slot />
    </div>
  </li>
</template>

<style scoped>
li { border-top: 1px solid var(--grain); }
.line { display: flex; align-items: center; gap: var(--s2); }
.head { flex: 1; min-width: 0; display: grid; grid-template-columns: 36px minmax(0, 1fr) auto; gap: var(--s3); align-items: center; width: 100%; padding: var(--s2) 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.head:hover { background: var(--wood-3); }
.art { display: grid; place-items: center; width: 36px; height: 36px; }
.art canvas, .gemicon canvas { width: 100%; height: 100%; }
.who { display: grid; min-width: 0; overflow-wrap: anywhere; }
small { color: var(--text-2); font-size: var(--text-xs); }
.mini { display: flex; gap: 3px; margin-top: 3px; }
.mini canvas { width: 18px; height: 18px; }
.number { display: grid; justify-items: end; transition: opacity var(--medium) var(--ease); }
.number strong { font-size: var(--text-lg); line-height: 1.2; font-variant-numeric: tabular-nums; }
.waiting { opacity: 0.45; }
.off .head, .gem.off { opacity: 0.6; }
.more { display: grid; gap: var(--s2); padding: 0 0 var(--s3); }
dl { margin: 0; font-size: var(--text-sm); }
dl div { display: flex; justify-content: space-between; padding: 2px 0; }
dt { color: var(--text-2); }
dd { margin: 0; font-variant-numeric: tabular-nums; }
p { margin: 0; font-size: var(--text-sm); }
.bad { color: var(--avoid); }
fieldset { display: grid; gap: var(--s1); min-width: 0; margin: 0; padding: 0; border: 0; }
.gem { display: flex; align-items: center; gap: var(--s2); padding: 3px 0; font-size: var(--text-sm); }
.gemicon { flex: none; width: 24px; height: 24px; }
.gemname { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.gap { width: 28px; }
.gem label { display: flex; align-items: center; gap: var(--s1); color: var(--text-2); font-size: var(--text-xs); }
.gem .input { width: 46px; height: 28px; padding-inline: 6px; }
.acts { display: flex; flex-wrap: wrap; gap: var(--s2); margin-top: var(--s1); }
.acts .select { max-width: 100%; min-width: 0; }
</style>
