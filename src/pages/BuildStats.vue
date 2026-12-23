<script setup lang="ts">
// Every stat of the step on screen, next to the step it is compared with, and what differs.
import { computed } from "vue";
import { changeText, compare, formatStat, type Version } from "../lab/history.ts";
import { pointCounts, sameFight, uncounted, type Numbers } from "../lab/numbers.ts";
import CalculationNotes from "./CalculationNotes.vue";

const props = defineProps<{ step: Version; compared: Version; numbers: Numbers }>();
const same = computed(() => props.step.id === props.compared.id);
const result = computed(() => compare(props.compared, props.step));
const skipped = computed(() => uncounted(props.step, props.numbers).defence.length);

const GROUPS: [string, RegExp][] = [
  ["Damage", /^(MainDamage|FightDamage|ImpaleDamage|WhispersDamage|AverageDamage|Total(Dot)?DPS|Crit|FullDPS)/],
  ["Largest hit you survive", /MaximumHitTaken$/],
  ["Resistances", /Resist$/],
  ["Defence", /^(TotalEHP|Life|EnergyShield|Block|SpellSupp|Armour|Evasion|EvadeChance|Deflect)/],
  ["Character", /./],
];
const groups = computed(() =>
  GROUPS.map(([title], i) => ({
    title,
    stats: result.value.stats.filter((s) => GROUPS.findIndex(([, keys]) => keys.test(s.key)) === i),
  })).filter((g) => g.stats.length),
);
const points = computed(() => pointCounts(props.step));
const otherFight = computed(() => !same.value && !sameFight(props.step, props.compared));
const unread = computed(() => (props.step.summary.unread ?? []).filter((u) => !u.estimated));
const added = computed(() => (props.step.summary.unread ?? []).filter((u) => u.estimated));
const lists = computed(() => {
  const r = result.value;
  const times = (n: number) => (n > 1 ? ` ×${n}` : "");
  return [
    { title: "Passives", added: r.passivesAdded.map((p) => p.name + times(p.count)), removed: r.passivesRemoved.map((p) => p.name + times(p.count)) },
    { title: "Skills", added: r.skillsAdded, removed: r.skillsRemoved },
    ...r.supportsChanged.map((s) => ({ title: `Supports of ${s.skill}`, added: s.added, removed: s.removed })),
    { title: "Gear", added: r.itemsChanged.filter((i) => i.to).map((i) => `${i.slot}: ${i.to}`), removed: r.itemsChanged.filter((i) => i.from).map((i) => `${i.slot}: ${i.from}`) },
  ].filter((l) => l.added.length || l.removed.length);
});
</script>

<template>
  <section class="card" aria-label="All stats">
    <p v-if="same" class="muted">This is the step the others are compared with. Change something, or pick another step in the history, to see the difference.</p>
    <div v-else-if="lists.length" class="lists">
      <section v-for="l in lists" :key="l.title">
        <h3>{{ l.title }}</h3>
        <ul>
          <li v-for="a in l.added" :key="'+' + a" class="good">+ {{ a }}</li>
          <li v-for="r in l.removed" :key="'-' + r" class="bad">− {{ r }}</li>
        </ul>
      </section>
    </div>
    <p v-if="otherFight" class="warn">These two steps have different fight choices (second skill, Stealth or enemy), so their damage does not compare fairly.</p>
    <div class="scroll">
      <table>
        <thead><tr><th scope="col">Stat</th><th scope="col">Now</th><template v-if="!same"><th scope="col">{{ compared.note }}</th><th scope="col">Change</th></template></tr></thead>
        <tbody v-for="g in groups" :key="g.title">
          <tr class="group"><th scope="rowgroup" :colspan="same ? 2 : 4">{{ g.title }}<small v-if="g.title === 'Defence' && skipped"> {{ skipped }} item line{{ skipped === 1 ? "" : "s" }} that may change this {{ skipped === 1 ? "is" : "are" }} not counted</small></th></tr>
          <tr v-for="s in g.stats" :key="s.key">
            <th scope="row">{{ s.label }}</th>
            <td>{{ formatStat(s.key, s.to) }}</td>
            <template v-if="!same"><td>{{ formatStat(s.key, s.from) }}</td><td :class="{ good: s.better === true, bad: s.better === false }">{{ changeText(s) }}</td></template>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="muted">Passives: {{ points.tree }} shared, {{ points.set1 }} for weapon set I, {{ points.set2 }} for weapon set II, {{ points.ascendancy }} ascendancy<template v-if="points.free">, {{ points.free }} campaign rewards</template>.</p>
    <template v-if="numbers.assumptions.length">
      <h3>What the numbers assume</h3>
      <ul class="assume"><li v-for="(a, i) in numbers.assumptions" :key="i">{{ a.label }}<template v-if="a.value">: <strong>{{ a.value }}</strong></template></li></ul>
      <p class="muted">These come from the Config tab in Path of Building. To change them, change them there and add the build as a step under History.</p>
    </template>
    <details v-if="added.length">
      <summary>{{ added.length }} passive {{ added.length === 1 ? "line" : "lines" }} worked out by OpenExile</summary>
      <p class="muted">Path of Building does not read these. OpenExile adds them, and Impale, from rules players have written down. They are an estimate.</p>
      <ul><li v-for="(u, i) in added" :key="i">{{ u.passive }}: {{ u.line }}</li></ul>
    </details>
    <details v-if="unread.length">
      <summary>{{ unread.length }} passive {{ unread.length === 1 ? "line" : "lines" }} not counted</summary>
      <ul><li v-for="(u, i) in unread" :key="i">{{ u.passive }}: {{ u.line }}</li></ul>
    </details>
    <CalculationNotes :summary="step.summary" :version="step.pobVersion" />
  </section>
</template>

<style scoped>
.card { display: grid; gap: var(--s3); min-width: 0; padding: var(--s4); border: 1px solid var(--grain); border-radius: var(--radius); background: var(--wood-2); }
p { margin: 0; }
.warn { color: var(--warn); }
summary { cursor: pointer; font-size: var(--text-sm); }
h3 { margin: 0 0 var(--s1); font-size: var(--text-sm); color: var(--text-2); }
ul { margin: 0; padding: 0; list-style: none; font-size: var(--text-sm); }
.lists { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr)); gap: var(--s4); }
.scroll { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
th, td { padding: 5px var(--s3) 5px 0; border-bottom: 1px solid var(--grain); text-align: right; font-weight: 400; vertical-align: bottom; }
th:first-child { text-align: left; }
thead th { max-width: 160px; color: var(--text-2); font-size: var(--text-sm); }
.group th { padding-top: var(--s4); font-weight: 600; }
.group small { margin-left: var(--s2); color: var(--warn); font-weight: 400; }
.good { color: var(--ok); }
.bad { color: var(--avoid); }
.assume { display: flex; flex-wrap: wrap; gap: var(--s1) var(--s4); }
</style>
