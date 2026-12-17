<script setup lang="ts">
// Crafting simulator (roadmap Part 5). Pick a base, mark the modifiers you want, and try
// currency and omens on a pretend item. Each button shows its chance to get closer to the
// item you want. Plain maths over the game's modifier pools; nothing is read from or sent
// to the game.
import { computed, onMounted, ref, shallowRef, watch } from "vue";
import weightsFile from "../data/craft-weights.json" with { type: "json" };
import {
  apply,
  cannotUse,
  makeContext,
  met,
  newItem,
  odds,
  shareOf,
  type Action,
  type Context,
  type CraftData,
  type CraftItem,
  type Odds,
  type Want,
} from "../craft/engine.ts";
import {
  CURRENCIES,
  NOT_YET,
  OMENS,
  type CurrencyId,
  type Grade,
  type Kind,
  type OmenId,
} from "../craft/rules.ts";
import Group from "../ui/Group.vue";
import Icon from "../ui/Icon.vue";
import Notice from "../ui/Notice.vue";
import PageHeader from "../ui/PageHeader.vue";
import Select from "../ui/Select.vue";

const STORE = "openexile.craft.v1";
const weights = (weightsFile as { weights: Record<string, number> }).weights;
const hasWeights = Object.keys(weights).length > 0;

interface Saved {
  className: string;
  base: string;
  ilvl: number;
  item: CraftItem | null;
  wants: Want[];
}

const data = shallowRef<CraftData | null>(null);
const loadError = ref("");
const className = ref("Body Armours");
const base = ref("");
const ilvl = ref(82);
const item = ref<CraftItem | null>(null);
const wants = ref<Want[]>([]);
const history = ref<{ item: CraftItem; what: string }[]>([]);
const grades = ref<Partial<Record<CurrencyId, Grade>>>({});
const omens = ref<OmenId[]>([]);
const filter = ref("");
const last = ref("");
const error = ref("");

onMounted(async () => {
  try {
    data.value = (await import("../data/craft-data.json")).default as CraftData;
  } catch (e) {
    loadError.value = String(e);
    return;
  }
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) ?? "null") as Partial<Saved> | null;
    if (saved?.className && data.value.classes.some((c) => c.name === saved.className)) className.value = saved.className;
    pickBase(saved?.base);
    if (saved?.ilvl) ilvl.value = saved.ilvl;
    if (saved?.item && saved.item.base === base.value) item.value = saved.item;
    if (Array.isArray(saved?.wants)) wants.value = saved.wants;
  } catch {
    pickBase();
  }
  if (!item.value) item.value = newItem(className.value, base.value, ilvl.value);
});

watch([className, base, ilvl, item, wants], () => {
  if (!data.value) return;
  const saved: Saved = { className: className.value, base: base.value, ilvl: ilvl.value, item: item.value, wants: wants.value };
  localStorage.setItem(STORE, JSON.stringify(saved));
});

const groups = computed(() => {
  const out = new Map<string, string[]>();
  for (const c of data.value?.classes ?? []) out.set(c.group, [...(out.get(c.group) ?? []), c.name]);
  return [...out];
});
const bases = computed(() => data.value?.classes.find((c) => c.name === className.value)?.bases ?? []);

function pickBase(name?: string) {
  const list = bases.value;
  base.value = list.find((b) => b.name === name)?.name ?? list.at(-1)?.name ?? "";
}

function changeClass(name: string) {
  className.value = name;
  pickBase();
  wants.value = [];
  restart();
}
function changeBase(name: string) {
  base.value = name;
  wants.value = [];
  restart();
}
function changeIlvl(value: number) {
  ilvl.value = Math.max(1, Math.min(100, Math.round(value) || 1));
  if (item.value) item.value = { ...item.value, ilvl: ilvl.value };
}

function restart() {
  item.value = newItem(className.value, base.value, ilvl.value);
  history.value = [];
  last.value = "";
  error.value = "";
}

const ctx = computed<Context | null>(() => {
  if (!data.value || !base.value) return null;
  try {
    return makeContext(data.value, className.value, base.value, weights);
  } catch {
    return null;
  }
});

// ---- The pool, grouped into families --------------------------------------------------

interface Family {
  key: string;
  family: string;
  kind: Kind;
  /** Mod indices, tier 1 first. */
  tiers: number[];
  /** Chance that a plain Exalted Orb on an empty rare rolls this family, now. */
  share: number;
}

const families = computed<Family[]>(() => {
  const c = ctx.value;
  const it = item.value;
  if (!c || !it) return [];
  const share = new Map([...shareOf(c, it, "prefix"), ...shareOf(c, it, "suffix")]);
  const map = new Map<string, Family>();
  for (const m of c.pool) {
    const d = c.data.mods[m];
    const key = `${d.kind}:${d.family}`;
    const f = map.get(key) ?? { key, family: d.family, kind: d.kind, tiers: [], share: 0 };
    f.tiers.push(m);
    f.share += share.get(m) ?? 0;
    map.set(key, f);
  }
  for (const f of map.values()) f.tiers.sort((a, b) => (c.tiers.get(a)!.tier - c.tiers.get(b)!.tier));
  return [...map.values()];
});

const shown = computed(() => {
  const q = filter.value.trim().toLowerCase();
  const list = families.value.filter(
    (f) => !q || f.tiers.some((m) => ctx.value!.data.mods[m].text.toLowerCase().includes(q)),
  );
  const byShare = (a: Family, b: Family) => b.share - a.share;
  return {
    prefix: list.filter((f) => f.kind === "prefix").sort(byShare),
    suffix: list.filter((f) => f.kind === "suffix").sort(byShare),
  };
});

function bestText(f: Family): string {
  const c = ctx.value!;
  const rollable = f.tiers.find((m) => c.data.mods[m].level <= ilvl.value);
  return c.data.mods[rollable ?? f.tiers[0]].text;
}
function bestTier(f: Family): number {
  const c = ctx.value!;
  const rollable = f.tiers.find((m) => c.data.mods[m].level <= ilvl.value);
  return rollable === undefined ? 0 : c.tiers.get(rollable)!.tier;
}

const wantOf = (f: Family) => wants.value.find((w) => w.family === f.family && w.kind === f.kind);

function setWant(f: Family, tier: number) {
  const rest = wants.value.filter((w) => !(w.family === f.family && w.kind === f.kind));
  wants.value = tier > 0 ? [...rest, { family: f.family, kind: f.kind, tier }] : rest;
}

// ---- The item -------------------------------------------------------------------------

const rows = computed(() => {
  const c = ctx.value;
  const it = item.value;
  if (!c || !it) return [];
  return [...it.mods]
    .map((m) => {
      const d = c.data.mods[m.mod];
      const t = c.tiers.get(m.mod);
      const wanted = wants.value.some((w) => w.family === d.family && w.kind === d.kind && (t?.tier ?? 99) <= w.tier);
      return { m, d, tier: t?.tier ?? 0, of: t?.of ?? 0, wanted };
    })
    .sort((a, b) => (a.d.kind === b.d.kind ? 0 : a.d.kind === "prefix" ? -1 : 1));
});

const progress = computed(() => (ctx.value && item.value ? met(ctx.value, item.value, wants.value) : 0));

// ---- Currency buttons -----------------------------------------------------------------

function actionFor(id: CurrencyId): Action {
  return { currency: id, grade: grades.value[id], omens: omens.value.filter((o) => OMENS.find((x) => x.id === o)?.on === id) };
}

const buttons = computed(() => {
  const c = ctx.value;
  const it = item.value;
  if (!c || !it) return [];
  return CURRENCIES.map((cur) => {
    const action = actionFor(cur.id);
    const why = cannotUse(c, it, action);
    let o: Odds | null = null;
    if (!why && cur.id !== "reset" && wants.value.length) o = odds(c, it, action, wants.value);
    return { cur, action, why, odds: o, best: false };
  });
});

/** The orb with the best gain against loss, when any gains at all. */
const bestOrb = computed(() => {
  let best: CurrencyId | null = null;
  let score = 0;
  for (const b of buttons.value) {
    if (!b.odds) continue;
    const s = b.odds.better - b.odds.worse;
    if (s > score) [best, score] = [b.cur.id, s];
  }
  return best;
});

function use(id: CurrencyId) {
  const c = ctx.value;
  const it = item.value;
  if (!c || !it) return;
  error.value = "";
  const action = actionFor(id);
  try {
    const next = apply(c, it, action);
    const cur = CURRENCIES.find((x) => x.id === id)!;
    const grade = action.grade && action.grade !== "normal" ? `${action.grade[0].toUpperCase()}${action.grade.slice(1)} ` : "";
    const used = action.omens?.map((o) => OMENS.find((x) => x.id === o)!.name) ?? [];
    const what = `${grade}${cur.name}${used.length ? ` with ${used.join(", ")}` : ""}`;
    history.value = [...history.value, { item: it, what }];
    item.value = next;
    last.value = what;
    // Omens are used up by the currency they change.
    omens.value = omens.value.filter((o) => OMENS.find((x) => x.id === o)?.on !== id);
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  }
}

function undo() {
  const prev = history.value.at(-1);
  if (!prev) return;
  item.value = prev.item;
  history.value = history.value.slice(0, -1);
  last.value = "";
}

const omensFor = (id: CurrencyId) => OMENS.filter((o) => o.on === id);

function toggleOmen(id: OmenId) {
  omens.value = omens.value.includes(id) ? omens.value.filter((o) => o !== id) : [...omens.value, id];
}

function pct(p: number): string {
  if (p <= 0) return "0%";
  if (p < 0.001) return "<0.1%";
  if (p < 0.1) return `${(p * 100).toFixed(1)}%`;
  return `${Math.round(p * 100)}%`;
}

const rarityName = computed(() => {
  const r = item.value?.rarity ?? "normal";
  return r[0].toUpperCase() + r.slice(1);
});
</script>

<template>
  <PageHeader title="Crafting simulator">
    Pick a base, mark the modifiers you want, then try currency and omens on a pretend item. Each
    orb shows its chance to bring you closer. Plain maths over the game's modifier pools: nothing
    is read from the game.
    <template #actions>
      <button type="button" class="btn btn-sm" :disabled="!history.length" @click="undo"><Icon name="up" /> Undo</button>
      <button type="button" class="btn btn-sm" @click="restart"><Icon name="trash" /> New item</button>
    </template>
  </PageHeader>

  <Notice v-if="loadError" tone="error">Could not load the modifier data: {{ loadError }}</Notice>
  <Notice v-else-if="data && !hasWeights" tone="warn">
    Rough odds: the game files only say whether a modifier can roll, not how often. Until we have
    weights, every modifier tier counts as equally likely, so high tiers look more common than
    they are. Use the odds to compare orbs, not as exact numbers.
  </Notice>

  <div v-if="data && ctx && item" class="layout">
    <div class="col">
      <Group title="1. Base" id="craft-base">
        <div class="fields">
          <label class="field">
            <span>Item class</span>
            <Select :value="className" @change="changeClass(($event.target as HTMLSelectElement).value)">
              <optgroup v-for="[g, names] in groups" :key="g" :label="g">
                <option v-for="n in names" :key="n" :value="n">{{ n }}</option>
              </optgroup>
            </Select>
          </label>
          <label class="field">
            <span>Base</span>
            <Select :value="base" @change="changeBase(($event.target as HTMLSelectElement).value)">
              <option v-for="b in bases" :key="b.name" :value="b.name">{{ b.name }} (level {{ b.level }})</option>
            </Select>
          </label>
          <label class="field narrow">
            <span>Item level</span>
            <input
              class="input"
              type="number"
              min="1"
              max="100"
              :value="ilvl"
              @change="changeIlvl(Number(($event.target as HTMLInputElement).value))"
            />
          </label>
        </div>
      </Group>

      <Group title="2. Your item" id="craft-item">
        <template #help>
          {{ wants.length ? `${progress} of ${wants.length} wanted modifiers.` : "Mark what you want in step 3." }}
          <span v-if="last"> Last: {{ last }}.</span>
        </template>
        <div class="item" :class="item.rarity">
          <div class="item-head">
            <strong>{{ item.base }}</strong>
            <span class="faint small">{{ rarityName }}, item level {{ item.ilvl }}</span>
          </div>
          <p v-if="!rows.length" class="faint small">No modifiers.</p>
          <ul v-else class="mods">
            <li v-for="r in rows" :key="r.m.mod" :class="{ wanted: r.wanted }">
              <span class="tag">{{ r.d.kind === "prefix" ? "P" : "S" }}{{ r.tier }}</span>
              <span class="text">{{ r.d.text }}</span>
              <span class="faint small">{{ r.d.name }}, level {{ r.d.level }}<template v-if="r.m.fractured">, fractured</template></span>
            </li>
          </ul>
        </div>
        <Notice v-if="error" tone="error">{{ error }}</Notice>
      </Group>

      <Group title="Currency" id="craft-currency">
        <template #help>
          Green: chance to gain a wanted modifier. Red: chance to lose one. Switch on an omen next
          to its orb; it is used up by that orb.
        </template>
        <ul class="orbs">
          <li v-for="b in buttons" :key="b.cur.id" class="orb">
            <button
              type="button"
              class="btn btn-sm"
              :class="{ 'btn-primary': bestOrb === b.cur.id }"
              :disabled="!!b.why"
              :title="b.why ?? b.cur.effect"
              @click="use(b.cur.id)"
            >
              {{ b.cur.name }}
            </button>
            <Select
              v-if="b.cur.grades"
              class="grade"
              :aria-label="`${b.cur.name} grade`"
              :value="grades[b.cur.id] ?? 'normal'"
              @change="grades = { ...grades, [b.cur.id]: ($event.target as HTMLSelectElement).value as Grade }"
            >
              <option value="normal">Normal</option>
              <option value="greater">Greater (min {{ b.cur.grades.greater }})</option>
              <option value="perfect">Perfect (min {{ b.cur.grades.perfect }})</option>
            </Select>
            <span v-if="b.odds" class="odds small">
              <span class="good" :title="b.odds.better > 0 ? `About ${Math.ceil(1 / b.odds.better)} uses on average` : undefined">+{{ pct(b.odds.better) }}</span>
              <span v-if="b.odds.worse > 0" class="bad">−{{ pct(b.odds.worse) }}</span>
              <span v-if="b.odds.done > 0 && b.odds.done !== b.odds.better" class="faint">done {{ pct(b.odds.done) }}</span>
              <span v-if="!b.odds.exact" class="faint" title="Estimated from 4000 simulated tries">≈</span>
              <span v-if="bestOrb === b.cur.id" class="faint">best next step</span>
            </span>
            <span v-else-if="b.why" class="faint small">{{ b.why }}</span>
            <span v-if="omensFor(b.cur.id).length" class="omens" role="group" :aria-label="`Omens for ${b.cur.name}`">
              <button
                v-for="o in omensFor(b.cur.id)"
                :key="o.id"
                type="button"
                class="chip"
                :class="{ on: omens.includes(o.id) }"
                :aria-pressed="omens.includes(o.id)"
                :title="o.effect"
                @click="toggleOmen(o.id)"
              >
                {{ o.name.replace("Omen of ", "") }}
              </button>
            </span>
          </li>
        </ul>
      </Group>

      <Group v-if="history.length" title="Steps so far" id="craft-history">
        <ol class="small history">
          <li v-for="(h, n) in history" :key="n">{{ h.what }}</li>
        </ol>
      </Group>
    </div>

    <div class="col">
      <Group title="3. What you want" id="craft-want">
        <template #help>
          Every prefix and suffix this base can roll, most common first. The share is the chance an
          Exalted Orb on an empty rare picks it at this item level. Pick the worst tier you would
          accept.
        </template>
        <input v-model="filter" class="input search" type="search" placeholder="Filter, for example life or fire" />
        <div v-for="kind in (['prefix', 'suffix'] as Kind[])" :key="kind">
          <h3 class="kind">{{ kind === "prefix" ? "Prefixes" : "Suffixes" }}</h3>
          <ul class="pool">
            <li v-for="f in shown[kind]" :key="f.key" :class="{ wanted: !!wantOf(f), locked: !bestTier(f) }">
              <span class="share small">{{ bestTier(f) ? pct(f.share) : "—" }}</span>
              <span class="text">{{ bestText(f) }}</span>
              <Select
                class="tier-pick"
                :aria-label="`Want ${bestText(f)}`"
                :value="wantOf(f)?.tier ?? 0"
                @change="setWant(f, Number(($event.target as HTMLSelectElement).value))"
              >
                <option :value="0">Not wanted</option>
                <option v-for="m in f.tiers" :key="m" :value="ctx.tiers.get(m)!.tier">
                  T{{ ctx.tiers.get(m)!.tier }} or better (level {{ ctx.data.mods[m].level }})
                </option>
              </Select>
            </li>
          </ul>
        </div>
      </Group>
    </div>
  </div>

  <Group title="Rules to check in the game" id="craft-rules">
    <template #help>
      Gathered from guides in December 2026. If one is wrong, tell us and it is a one-line fix in
      src/craft/rules.ts.
    </template>
    <ul class="small rules">
      <li v-for="c in CURRENCIES.filter((x) => !x.checked)" :key="c.id">
        <strong>{{ c.name }}:</strong> {{ c.effect }}
        <template v-if="c.grades">Greater needs modifier level {{ c.grades.greater }}+, Perfect {{ c.grades.perfect }}+.</template>
      </li>
      <li v-for="o in OMENS.filter((x) => !x.checked)" :key="o.id"><strong>{{ o.name }}:</strong> {{ o.effect }}</li>
      <li>Rares hold 3 prefixes and 3 suffixes (jewels 2 and 2); magic items 1 and 1; one modifier per group.</li>
    </ul>
    <p class="faint small">Not simulated yet: {{ NOT_YET.join("; ") }}.</p>
    <p v-if="data" class="faint small">{{ data.notice }} Game version {{ data.version }}.</p>
  </Group>
</template>

<style scoped>
.layout {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s4);
  align-items: flex-start;
  margin: var(--s4) 0;
}
.col {
  flex: 1 1 420px;
  min-width: 0;
}
.fields {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s3);
}
.field {
  display: grid;
  gap: var(--s1);
  flex: 1 1 180px;
  font-size: var(--text-sm);
  color: var(--text-2);
}
.field :deep(.select-wrap),
.field :deep(.select) {
  width: 100%;
}
.field.narrow {
  flex: 0 0 96px;
}
.item {
  border: 1px solid var(--grain-strong);
  border-radius: var(--radius-sm);
  background: var(--wood-1);
  padding: var(--s3);
  --rarity: var(--rarity-normal);
}
.item.magic {
  --rarity: var(--rarity-magic);
}
.item.rare {
  --rarity: var(--rarity-rare);
}
.item-head {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s2);
  align-items: baseline;
  margin-bottom: var(--s2);
}
.item-head strong {
  color: var(--rarity);
}
.mods,
.pool,
.orbs {
  list-style: none;
  margin: 0;
  padding: 0;
}
.mods li {
  display: grid;
  grid-template-columns: 2.6em 1fr;
  gap: 0 var(--s2);
  padding: 3px 0;
}
.mods li .faint {
  grid-column: 2;
}
.mods li.wanted .text {
  background: var(--label);
  color: var(--ink);
  border-radius: 3px;
  padding: 0 4px;
  justify-self: start;
}
.text {
  white-space: pre-line;
}
.tag {
  font-family: var(--font-mono);
  font-size: var(--text-xs);
  color: var(--text-2);
}
.orb {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--s2);
  padding: 3px 0;
}
.orb .btn {
  min-width: 13em;
  justify-content: flex-start;
}
.grade {
  width: auto;
}
.odds {
  display: inline-flex;
  gap: var(--s2);
}
.good {
  color: var(--ok);
}
.bad {
  color: var(--avoid);
}
.omens {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s1);
  flex-basis: 100%;
  padding-left: var(--s3);
}
.chip {
  padding: 3px var(--s2);
  border: 1px solid var(--grain-strong);
  border-radius: var(--radius-sm);
  background: var(--wood-3);
  color: var(--text);
  font-size: var(--text-sm);
  cursor: pointer;
}
.chip:hover {
  background: var(--wood-4);
}
.chip.on {
  background: var(--label);
  border-color: var(--label-edge);
  color: var(--ink);
}
.search {
  width: 100%;
  margin-bottom: var(--s2);
}
.kind {
  font-size: var(--text-md);
  margin: var(--s3) 0 var(--s1);
  color: var(--text-2);
}
.pool li {
  display: grid;
  grid-template-columns: 4em 1fr auto;
  gap: var(--s2);
  align-items: center;
  padding: 2px 0;
  border-bottom: 1px solid var(--grain);
}
.pool li.locked {
  opacity: 0.55;
}
.pool li.wanted .text {
  background: var(--label);
  color: var(--ink);
  border-radius: 3px;
  padding: 0 4px;
}
.share {
  font-variant-numeric: tabular-nums;
  color: var(--text-2);
  text-align: right;
}
.tier-pick {
  width: auto;
  max-width: 14em;
}
.history,
.rules {
  margin: 0;
  padding-left: 1.4em;
}
</style>
