<script setup lang="ts">
// Skills and Spirit on the build page: damage per skill first, then what Spirit pays for.
import { computed, ref, watch } from "vue";
import type { Catalog, Character } from "../lab/character.ts";
import type { Version } from "../lab/history.ts";
import { groupSkills, spiritCheck, uncounted, type Numbers } from "../lab/numbers.ts";
import Icon from "../ui/Icon.vue";
import FightChoices from "./FightChoices.vue";
import SkillRow from "./SkillRow.vue";

const props = defineProps<{ step: Version; numbers: Numbers; settled: boolean; live?: Character; catalog?: Catalog; busy: boolean }>();
const emit = defineEmits<{ edit: [op: string, args: Record<string, unknown>, note: string, topic: string] }>();

const skills = computed(() => groupSkills(props.numbers.skills));
const spirit = computed(() => spiritCheck({ stats: props.step.stats, numbers: props.numbers }));
const skipped = computed(() => uncounted(props.step, props.numbers));
const main = computed(() => props.numbers.skills.find((s) => s.main)?.group ?? 0);
const mainName = computed(() => props.numbers.skills.find((s) => s.main)?.name ?? "the main skill");
const open = ref(main.value);
const toggle = (group: number) => (open.value = open.value === group ? 0 : group);
// Adding or removing a skill moves the others, so the open one is no longer the same.
watch(() => props.numbers.skills.length, () => (open.value = main.value));

const wanted = ref("");
const gems = computed(() => [...(props.catalog?.gems ?? [])].sort((a, b) => a.name.localeCompare(b.name)));
const found = computed(() => gems.value.find((g) => g.name.toLowerCase() === wanted.value.trim().toLowerCase()));
function add() {
  if (!found.value) return;
  emit("edit", "add_skill", { gemId: found.value.id }, `Added ${found.value.name}`, `skill:${found.value.name}`);
  wanted.value = "";
}
const row = (group: number) => props.step.summary.skills[group - 1];
</script>

<template>
  <section class="card" aria-labelledby="skills-title">
    <header>
      <h2 id="skills-title">Skills</h2>
      <small v-if="!settled" role="status">Working out each skill…</small>
    </header>
    <details v-if="skipped.damage.length" class="flag">
      <summary>{{ skipped.damage.length }} effect{{ skipped.damage.length === 1 ? "" : "s" }} of your gear {{ skipped.damage.length === 1 ? "is" : "are" }} missing from these numbers</summary>
      <p>Path of Building cannot calculate {{ skipped.damage.length === 1 ? "it" : "them" }} yet, so the numbers may differ from the game.</p>
      <ul><li v-for="(l, i) in skipped.damage" :key="i">{{ l.line }} <small>{{ l.item }}</small></li></ul>
      <template v-if="skipped.harmless.length">
        <p>Also skipped, but this does not change {{ mainName }}:</p>
        <ul><li v-for="(l, i) in skipped.harmless" :key="i">{{ l.line }} <small>{{ l.item }}. {{ l.why }}.</small></li></ul>
      </template>
    </details>
    <ul>
      <template v-for="s in skills.damage" :key="s.group">
        <SkillRow v-if="row(s.group)" :skill="s" :group="row(s.group)" :live="live" :settled="settled" :busy="busy" :open="open === s.group" @toggle="toggle(s.group)" @edit="(...a) => emit('edit', ...a)">
          <FightChoices v-if="s.main" :numbers="numbers" :busy="busy || !live" @edit="(...a) => emit('edit', ...a)" />
          <slot v-if="s.main" name="main" />
        </SkillRow>
      </template>
    </ul>

    <template v-if="spirit && (spirit.have || spirit.needed)">
      <header class="next">
        <h2>Spirit</h2>
        <span :class="spirit.short ? 'warn' : 'fits'">{{ spirit.needed }} needed of {{ spirit.have }}</span>
      </header>
      <p v-if="spirit.short" class="flag">
        <Icon name="warn" :size="14" />
        <span>{{ spirit.short }} too much, so these cannot all be on together.{{ spirit.twice.length ? ` ${spirit.twice.join(" and ")} is here more than once; turn off the one you do not use.` : "" }}</span>
      </p>
      <ul>
        <template v-for="s in skills.spirit" :key="s.group">
          <SkillRow v-if="row(s.group)" :skill="s" :group="row(s.group)" :live="live" :settled="settled" :busy="busy" :open="open === s.group" @toggle="toggle(s.group)" @edit="(...a) => emit('edit', ...a)" />
        </template>
      </ul>
    </template>

    <details v-if="skills.other.length">
      <summary>{{ skills.other.length }} more: basic attacks, skills without damage or turned off</summary>
      <ul>
        <template v-for="s in skills.other" :key="s.group">
          <SkillRow v-if="row(s.group)" :skill="s" :group="row(s.group)" :live="live" :settled="settled" :busy="busy" :open="open === s.group" @toggle="toggle(s.group)" @edit="(...a) => emit('edit', ...a)" />
        </template>
      </ul>
    </details>

    <form class="add" @submit.prevent="add">
      <input v-model="wanted" class="input" list="build-gems" placeholder="Skill gem name" aria-label="Skill gem to add" :disabled="!live" />
      <datalist id="build-gems"><option v-for="g in gems" :key="g.id" :value="g.name" /></datalist>
      <button type="submit" class="btn" :disabled="busy || !live || !found">Add skill</button>
    </form>
  </section>
</template>

<style scoped>
.card { min-width: 0; padding: var(--s3); border: 1px solid var(--grain); border-radius: var(--radius); background: var(--wood-2); }
header { display: flex; align-items: center; justify-content: space-between; gap: var(--s2); min-height: 30px; margin-bottom: var(--s2); }
header.next { margin-top: var(--s4); }
h2 { margin: 0; font-size: var(--text-lg); font-weight: 600; }
small { color: var(--text-2); }
ul { margin: 0; padding: 0; list-style: none; }
.flag { display: flex; gap: var(--s2); margin: 0 0 var(--s2); padding: var(--s2); border-radius: var(--radius-sm); background: var(--warn-fill); color: var(--warn); font-size: var(--text-sm); }
.flag .icon { margin-top: 2px; }
details.flag { display: block; border: 0; }
.flag summary { color: inherit; }
.flag details p, details.flag p { margin: var(--s2) 0 0; color: var(--text-2); }
.flag li { margin-top: var(--s1); color: var(--text); }
.flag li small { display: block; }
.warn { color: var(--warn); }
.fits { color: var(--ok); }
details { padding: var(--s2) 0; border-top: 1px solid var(--grain); }
summary { color: var(--text-2); font-size: var(--text-sm); cursor: pointer; }
.add { display: flex; gap: var(--s2); padding-top: var(--s3); border-top: 1px solid var(--grain); }
.add .input { flex: 1; min-width: 0; }
</style>
