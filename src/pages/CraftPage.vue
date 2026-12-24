<script setup lang="ts">
// Crafting simulator (roadmap Part 5). Pick a base, mark the modifiers you want, and try
// currency and omens on a pretend item. Each button shows its chance to get closer to the
// item you want. Plain maths over the game's modifier pools; nothing is read from or sent
// to the game.
import { computed, onMounted, ref, shallowRef, watch } from "vue";
import weightsFile from "../data/craft-weights.json" with { type: "json" };
import {
  addRulesOf,
  apply,
  applyKnown,
  beforeAdd,
  candidates,
  cannotUse,
  info,
  makeContext,
  met,
  newItem,
  odds,
  reveal,
  revealChance,
  revealOptions,
  shareOf,
  type Action,
  type Context,
  type CraftData,
  type CraftItem,
  type Odds,
  type Want,
} from "../craft/engine.ts";
import { pasteItem } from "../craft/paste.ts";
import { runPlan, type PlanResult, type PlanStep, type Repeat } from "../craft/plan.ts";
import { loadItem, loadPlan, storeItem, storePlan, type StoredItem, type StoredStep } from "../craft/saved.ts";
import {
  EQUAL,
  countsFile,
  estimate,
  readCountsFile,
  recordOf,
  shippedSources,
  type CraftRecord,
  type WeightSource,
} from "../craft/weights.ts";
import ConfirmButton from "../ui/ConfirmButton.vue";
import Toggle from "../ui/Toggle.vue";
import {
  CURRENCIES,
  GRADE_NAMES,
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
const SOURCE_STORE = "openexile.craft.source.v1";
const RECORD_STORE = "openexile.craft.records.v1";
const PLAN_STORE = "openexile.craft.plan.v1";
const shipped = shippedSources(weightsFile as { sources?: Partial<WeightSource>[] });

interface Saved {
  className: string;
  base: string;
  ilvl: number;
  item: StoredItem | null;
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
/** The modifier the essence adds (mod index), picked by the player. */
const essenceMod = ref<number | null>(null);
/** Reveal options on screen, and whether Abyssal Echoes still allows one reroll. */
const options = ref<number[]>([]);
const echoes = ref(false);
const pasteText = ref("");
const recordMode = ref(false);
/** A recordable orb waiting for the player to say what the game gave. */
const pending = ref<{ id: CurrencyId; action: Action } | null>(null);
const gotMod = ref<number | null>(null);
const removedMod = ref<number | null>(null);
const records = ref<CraftRecord[]>(loadJson<CraftRecord[]>(RECORD_STORE, []));
const sourceId = ref(localStorage.getItem(SOURCE_STORE) ?? (shipped[0]?.id ?? "equal"));
const recordsText = ref("");
const recordsNote = ref("");
const plan = ref<PlanStep[]>([]);
const planFromNew = ref(true);
const planResult = ref<PlanResult | null>(null);
const pasteNote = ref("");
const last = ref("");
const error = ref("");

function loadJson<T>(key: string, fallback: T): T {
  try {
    return (JSON.parse(localStorage.getItem(key) ?? "null") as T) ?? fallback;
  } catch {
    return fallback;
  }
}

watch(records, () => localStorage.setItem(RECORD_STORE, JSON.stringify(records.value)), { deep: true });
watch(sourceId, () => localStorage.setItem(SOURCE_STORE, sourceId.value));
watch(
  plan,
  () => {
    if (data.value) localStorage.setItem(PLAN_STORE, JSON.stringify(storePlan(data.value, plan.value)));
  },
  { deep: true },
);

onMounted(async () => {
  try {
    data.value = (await import("../data/craft-data.json")).default as CraftData;
  } catch (e) {
    loadError.value = String(e);
    return;
  }
  plan.value = loadPlan(data.value, loadJson<StoredStep[]>(PLAN_STORE, []));
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) ?? "null") as Partial<Saved> | null;
    if (saved?.className && data.value.classes.some((c) => c.name === saved.className)) className.value = saved.className;
    pickBase(saved?.base);
    if (saved?.ilvl) ilvl.value = saved.ilvl;
    if (saved?.item && saved.item.base === base.value) item.value = loadItem(data.value, saved.item);
    if (Array.isArray(saved?.wants)) wants.value = saved.wants;
  } catch {
    pickBase();
  }
  if (!item.value) item.value = newItem(className.value, base.value, ilvl.value);
});

watch([className, base, ilvl, item, wants], () => {
  if (!data.value) return;
  const saved: Saved = {
    className: className.value,
    base: base.value,
    ilvl: ilvl.value,
    item: item.value && storeItem(data.value, item.value),
    wants: wants.value,
  };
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
  options.value = [];
  echoes.value = false;
}

// ---- Weights ---------------------------------------------------------------------------

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

const counted = computed(() => (data.value && records.value.length ? estimate(data.value, records.value) : null));

const sources = computed<WeightSource[]>(() => {
  const list = [...shipped];
  if (counted.value?.used) {
    list.push({
      id: "counted",
      name: `Counted on this PC (${plural(counted.value.used, "craft")})`,
      credit: `Estimated from ${plural(counted.value.used, "real craft")} you recorded.`,
      weights: counted.value.weights,
      fallback: 1,
    });
  }
  list.push(EQUAL);
  return list;
});
const source = computed(() => sources.value.find((s) => s.id === sourceId.value) ?? sources.value[0]);

const ctx = computed<Context | null>(() => {
  if (!data.value || !base.value) return null;
  try {
    return makeContext(data.value, className.value, base.value, source.value.weights, source.value.fallback);
  } catch {
    return null;
  }
});

// ---- The pool, grouped into families --------------------------------------------------

interface Family {
  key: string;
  family: string;
  kind: Kind;
  /** Comes only from Abyssal bones. */
  desecrated: boolean;
  /** Mod indices, tier 1 first. */
  tiers: number[];
  /** Chance that a plain Exalted Orb on an empty rare rolls this family, now; 0 when desecrated. */
  share: number;
}

const families = computed<Family[]>(() => {
  const c = ctx.value;
  const it = item.value;
  if (!c || !it) return [];
  const share = new Map([...shareOf(c, it, "prefix"), ...shareOf(c, it, "suffix")]);
  const map = new Map<string, Family>();
  for (const m of [...c.pool, ...c.desecrated]) {
    const d = c.data.mods[m];
    const desecrated = c.desecrated.includes(m);
    const key = `${desecrated ? "d" : ""}${d.kind}:${d.family}`;
    const f = map.get(key) ?? { key, family: d.family, kind: d.kind, desecrated, tiers: [], share: 0 };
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
    prefix: list.filter((f) => f.kind === "prefix" && !f.desecrated).sort(byShare),
    suffix: list.filter((f) => f.kind === "suffix" && !f.desecrated).sort(byShare),
    desecrated: list.filter((f) => f.desecrated).sort(byShare),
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

const SECTIONS: { id: "prefix" | "suffix" | "desecrated"; title: string }[] = [
  { id: "prefix", title: "Prefixes" },
  { id: "suffix", title: "Suffixes" },
  { id: "desecrated", title: "Only from Abyssal bones (how often is not known)" },
];

/** Every modifier an essence could add on this base, grouped by family, for the picker. */
const essenceChoices = computed(() =>
  families.value
    .filter((f) => !f.desecrated)
    .sort((a, b) => (a.kind === b.kind ? bestText(a).localeCompare(bestText(b)) : a.kind === "prefix" ? -1 : 1))
    .map((f) => ({
      label: `${f.kind === "prefix" ? "P" : "S"}: ${bestText(f).replace(/\n/g, " / ")}`,
      tiers: f.tiers.filter((m) => ctx.value!.data.mods[m].level <= ilvl.value),
    }))
    .filter((f) => f.tiers.length),
);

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
    .map((m, n) => {
      const d = info(c, m);
      const t = m.hidden ? undefined : c.tiers.get(m.mod);
      const wanted =
        !m.hidden && wants.value.some((w) => w.family === d.family && w.kind === d.kind && (t?.tier ?? 99) <= w.tier);
      return { key: `${m.mod}-${n}`, m, d, tier: t?.tier ?? 0, of: t?.of ?? 0, wanted };
    })
    .sort((a, b) => (a.d.kind === b.d.kind ? 0 : a.d.kind === "prefix" ? -1 : 1));
});

const progress = computed(() => (ctx.value && item.value ? met(ctx.value, item.value, wants.value) : 0));

// ---- Currency buttons -----------------------------------------------------------------

const gradeList = (id: CurrencyId) => Object.keys(CURRENCIES.find((c) => c.id === id)?.grades ?? {}) as Grade[];
const gradeOf = (id: CurrencyId) => grades.value[id] ?? (id === "essence" ? "greater" : id === "desecrate" ? "preserved" : gradeList(id)[0]);

function gradeLabel(id: CurrencyId, g: Grade): string {
  const min = CURRENCIES.find((c) => c.id === id)?.grades?.[g] ?? 0;
  return min && id !== "essence" ? `${GRADE_NAMES[g]} (min ${min})` : GRADE_NAMES[g];
}

function actionFor(id: CurrencyId): Action {
  return {
    currency: id,
    grade: gradeOf(id),
    omens: omens.value.filter((o) => OMENS.find((x) => x.id === o)?.on === id),
    ...(id === "essence" && essenceMod.value !== null ? { mod: essenceMod.value } : {}),
  };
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
    if (!b.odds || b.odds.better === null) continue;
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
  if (recordMode.value && addRulesOf(action)) {
    pending.value = { id, action };
    gotMod.value = null;
    removedMod.value = null;
    return;
  }
  finish(id, action, () => apply(c, it, action));
}

/** The record being entered: the mods Chaos could remove, and what could have rolled. */
const pendingChoices = computed(() => {
  const c = ctx.value;
  const it = item.value;
  const p = pending.value;
  if (!c || !it || !p) return null;
  const removable = p.id === "chaos" ? it.mods.filter((m) => !m.fractured && !m.hidden).map((m) => m.mod) : [];
  const removed = p.id === "chaos" ? (removedMod.value ?? undefined) : undefined;
  const ready = p.id !== "chaos" || removed !== undefined;
  const rules = addRulesOf(p.action)!;
  const can = ready ? candidates(c, beforeAdd(it, p.action, removed), rules).map((x) => x.mod) : [];
  can.sort((a, b) => c.data.mods[a].text.localeCompare(c.data.mods[b].text) || c.data.mods[b].level - c.data.mods[a].level);
  return { removable, can };
});

function saveRecord() {
  const c = ctx.value;
  const it = item.value;
  const p = pending.value;
  if (!c || !it || !p || gotMod.value === null) return;
  const removed = removedMod.value ?? undefined;
  const added = gotMod.value;
  const ok = finish(p.id, p.action, () => applyKnown(c, it, p.action, added, removed), " (recorded)");
  if (ok) records.value = [...records.value, recordOf(c, it, p.action, added, removed)];
  pending.value = null;
}

function finish(id: CurrencyId, action: Action, make: () => CraftItem, note = ""): boolean {
  const c = ctx.value!;
  const it = item.value!;
  try {
    const next = make();
    const cur = CURRENCIES.find((x) => x.id === id)!;
    const grade = action.grade && action.grade !== "normal" ? `${GRADE_NAMES[action.grade]} ` : "";
    const essence = id === "essence" && action.mod !== undefined ? ` (${c.data.mods[action.mod].text.replace(/\n/g, " / ")})` : "";
    const used = action.omens?.map((o) => OMENS.find((x) => x.id === o)!.name) ?? [];
    const what = `${grade}${cur.name}${essence}${used.length ? ` with ${used.join(", ")}` : ""}${note}`;
    history.value = [...history.value, { item: it, what }];
    item.value = next;
    last.value = what;
    options.value = [];
    if (id === "desecrate") echoes.value = action.omens?.includes("abyssalEchoes") ?? false;
    // Omens are used up by the currency they change.
    omens.value = omens.value.filter((o) => OMENS.find((x) => x.id === o)?.on !== id);
    return true;
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
    return false;
  }
}

const modLabel = (m: number) => {
  const c = ctx.value!;
  const d = c.data.mods[m];
  return `${d.kind === "prefix" ? "P" : "S"}${c.tiers.get(m)?.tier ?? ""} ${d.name}: ${d.text.replace(/\n/g, " / ")}`;
};

// ---- Records -----------------------------------------------------------------------------

async function copyRecords() {
  const text = JSON.stringify(countsFile(data.value?.version ?? "unknown", records.value), null, 1);
  try {
    await navigator.clipboard.writeText(text);
    recordsNote.value = `Copied ${records.value.length} records.`;
  } catch {
    recordsText.value = text;
    recordsNote.value = "Could not reach the clipboard: the records are in the box below, copy them from there.";
  }
}

function addRecords() {
  const out = readCountsFile(recordsText.value);
  if (typeof out === "string") {
    recordsNote.value = out;
    return;
  }
  const seen = new Set(records.value.map((r) => JSON.stringify(r)));
  const fresh = out.filter((r) => !seen.has(JSON.stringify(r)));
  records.value = [...records.value, ...fresh];
  recordsText.value = "";
  recordsNote.value = `Added ${fresh.length} records${out.length > fresh.length ? ` (${out.length - fresh.length} already here)` : ""}.`;
}

// ---- Plans -------------------------------------------------------------------------------

const REPEATS: { id: Repeat; name: string }[] = [
  { id: "once", name: "once" },
  { id: "untilBetter", name: "until it adds a wanted mod" },
  { id: "untilDone", name: "until every want is met" },
];

function addToPlan(id: CurrencyId) {
  plan.value = [...plan.value, { action: actionFor(id), repeat: "once", max: 20 }];
  planResult.value = null;
}

function stepName(step: PlanStep): string {
  const cur = CURRENCIES.find((c) => c.id === step.action.currency)!;
  const grade = step.action.grade && step.action.grade !== "normal" ? `${GRADE_NAMES[step.action.grade]} ` : "";
  const essence =
    step.action.mod !== undefined && ctx.value?.data.mods[step.action.mod]
      ? ` (${ctx.value.data.mods[step.action.mod].text.replace(/\n/g, " / ")})`
      : "";
  const omenNames = (step.action.omens ?? []).map((o) => OMENS.find((x) => x.id === o)!.name.replace("Omen of ", ""));
  return `${grade}${cur.name}${essence}${omenNames.length ? ` + ${omenNames.join(", ")}` : ""}`;
}

function moveStep(n: number, by: number) {
  const list = plan.value.slice();
  const [step] = list.splice(n, 1);
  list.splice(Math.max(0, Math.min(list.length, n + by)), 0, step);
  plan.value = list;
  planResult.value = null;
}

function runThePlan() {
  const c = ctx.value;
  if (!c || !item.value) return;
  const start = planFromNew.value ? newItem(className.value, base.value, ilvl.value) : item.value;
  planResult.value = runPlan(c, start, plan.value, wants.value, 1000, Date.now() % 100000);
}

function undo() {
  const prev = history.value.at(-1);
  if (!prev) return;
  item.value = prev.item;
  history.value = history.value.slice(0, -1);
  last.value = "";
  options.value = [];
}

// ---- Revealing a desecrated modifier ---------------------------------------------------

const hidden = computed(() => item.value?.mods.find((m) => m.hidden)?.hidden ?? null);
const wantedChance = computed(() =>
  ctx.value && item.value && hidden.value && wants.value.length
    ? revealChance(ctx.value, item.value, (next) => met(ctx.value!, next, wants.value) > met(ctx.value!, item.value!, wants.value))
    : undefined,
);

function showOptions() {
  if (!ctx.value || !item.value) return;
  options.value = revealOptions(ctx.value, item.value);
}
function rerollOptions() {
  echoes.value = false;
  showOptions();
}
function choose(mod: number) {
  if (!item.value || !ctx.value) return;
  history.value = [...history.value, { item: item.value, what: `Revealed: ${ctx.value.data.mods[mod].text.replace(/\n/g, " / ")}` }];
  item.value = reveal(item.value, mod);
  options.value = [];
  echoes.value = false;
}

const optionWanted = (mod: number) => {
  const d = ctx.value!.data.mods[mod];
  const t = ctx.value!.tiers.get(mod)?.tier ?? 99;
  return wants.value.some((w) => w.family === d.family && w.kind === d.kind && t <= w.tier);
};

// ---- Start from a copied item ------------------------------------------------------------

function usePasted() {
  if (!data.value) return;
  const out = pasteItem(data.value, pasteText.value);
  if (typeof out === "string") {
    pasteNote.value = out;
    return;
  }
  className.value = out.item.className;
  base.value = out.item.base;
  ilvl.value = out.item.ilvl;
  restart();
  item.value = out.item;
  pasteText.value = "";
  pasteNote.value = out.unknown.length
    ? `Loaded. Not matched, so left out: ${out.unknown.join(", ")}.`
    : `Loaded ${out.item.mods.length} modifiers.`;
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
  <Notice v-else-if="data && source.id === 'equal'" tone="warn">
    Rough odds: the game files only say whether a modifier can roll, not how often. With "Equal"
    weights every modifier tier counts as equally likely, so high tiers look more common than they
    are. Use the odds to compare orbs, not as exact numbers. You can count real crafts to make
    better weights: see "Weights" at the bottom.
  </Notice>
  <Notice v-else-if="data && source.id === 'counted' && (counted?.used ?? 0) < 300" tone="info">
    Odds use weights from only {{ counted?.used }} recorded crafts. They get better with every craft
    you record; a few hundred per item class is a good start.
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
        <details class="paste">
          <summary>Start from an item you have</summary>
          <p class="faint small">
            In the game, point at the item and press Ctrl+Alt+C (the advanced copy, which names each
            modifier and its tier), then paste it here.
          </p>
          <textarea v-model="pasteText" class="textarea" rows="5" aria-label="Copied item text"></textarea>
          <p>
            <button type="button" class="btn btn-sm" :disabled="!pasteText.trim()" @click="usePasted">Use this item</button>
            <span class="faint small"> {{ pasteNote }}</span>
          </p>
        </details>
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
            <li v-for="r in rows" :key="r.key" :class="{ wanted: r.wanted, desecrated: r.m.desecrated }">
              <span class="tag">{{ r.d.kind === "prefix" ? "P" : "S" }}{{ r.m.hidden ? "?" : r.tier }}</span>
              <span v-if="r.m.hidden" class="text">Hidden desecrated {{ r.d.kind }}: reveal it below.</span>
              <span v-else class="text">{{ r.d.text }}</span>
              <span v-if="!r.m.hidden" class="faint small">
                {{ r.d.name }}, level {{ r.d.level }}<template v-if="r.m.fractured">, fractured</template
                ><template v-if="r.m.desecrated">, desecrated<template v-if="r.d.lord"> ({{ r.d.lord }})</template></template>
              </span>
            </li>
          </ul>
        </div>
        <div v-if="hidden" class="reveal">
          <p class="small">
            Reveal at the Well of Souls: three options, you keep one.
            <template v-if="wantedChance === 1"><span class="good">One of them is always a wanted one.</span></template>
            <template v-else-if="wantedChance === 0">None of them can be a wanted one.</template>
          </p>
          <p class="faint small">
            Ordinary modifiers are among them. Nobody has published how often, so the options here are an example, not odds.
          </p>
          <p v-if="!options.length">
            <button type="button" class="btn btn-sm btn-primary" @click="showOptions">Show the options</button>
          </p>
          <template v-else>
            <ul class="reveal-options">
              <li v-for="mod in options" :key="mod">
                <button type="button" class="btn btn-sm" :class="{ 'btn-primary': optionWanted(mod) }" @click="choose(mod)">
                  {{ ctx.data.mods[mod].text }}
                </button>
                <span class="faint small">{{ ctx.data.mods[mod].lord ?? "" }} level {{ ctx.data.mods[mod].level }}</span>
              </li>
            </ul>
            <button v-if="echoes" type="button" class="btn btn-sm" @click="rerollOptions">Reroll the options (Omen of Abyssal Echoes)</button>
          </template>
        </div>
        <Notice v-if="error" tone="error">{{ error }}</Notice>
      </Group>

      <Group title="Currency" id="craft-currency">
        <template #help>
          Green: chance to gain a wanted modifier. Red: chance to lose one. Switch on an omen next
          to its orb; it is used up by that orb.
        </template>
        <div class="record-bar">
          <Toggle :checked="recordMode" label="Record real crafts: I tell the app what the game gave" @change="recordMode = $event; pending = null" />
        </div>
        <div v-if="pending && pendingChoices" class="record">
          <p class="small"><strong>{{ stepName({ action: pending.action, repeat: "once", max: 1 }) }}</strong>: what did the game give?</p>
          <label v-if="pending.id === 'chaos'" class="field">
            <span>Removed</span>
            <Select :value="removedMod ?? ''" @change="removedMod = Number(($event.target as HTMLSelectElement).value); gotMod = null">
              <option value="" disabled>Pick the modifier that went</option>
              <option v-for="m in pendingChoices.removable" :key="m" :value="m">{{ modLabel(m) }}</option>
            </Select>
          </label>
          <label class="field">
            <span>Added</span>
            <Select :value="gotMod ?? ''" :disabled="!pendingChoices.can.length" @change="gotMod = Number(($event.target as HTMLSelectElement).value)">
              <option value="" disabled>Pick the new modifier ({{ pendingChoices.can.length }} could roll)</option>
              <option v-for="m in pendingChoices.can" :key="m" :value="m">{{ modLabel(m) }}</option>
            </Select>
          </label>
          <p>
            <button type="button" class="btn btn-sm btn-primary" :disabled="gotMod === null" @click="saveRecord">Save this craft</button>
            <button type="button" class="btn btn-sm btn-quiet" @click="pending = null">Cancel</button>
          </p>
        </div>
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
            <button
              v-if="b.cur.id !== 'reset'"
              type="button"
              class="btn btn-quiet btn-icon plan-add"
              :aria-label="`Add ${b.cur.name} with these choices to the plan`"
              :title="`Add ${b.cur.name} with these choices to the plan (step 4)`"
              @click="addToPlan(b.cur.id)"
            >
              <Icon name="plus" :size="12" />
            </button>
            <Select
              v-if="b.cur.grades"
              class="grade"
              :aria-label="`${b.cur.name} grade`"
              :value="gradeOf(b.cur.id)"
              @change="grades = { ...grades, [b.cur.id]: ($event.target as HTMLSelectElement).value as Grade }"
            >
              <option v-for="g in gradeList(b.cur.id)" :key="g" :value="g">{{ gradeLabel(b.cur.id, g) }}</option>
            </Select>
            <Select
              v-if="b.cur.id === 'essence'"
              class="essence-pick"
              aria-label="Modifier the essence adds"
              :value="essenceMod ?? ''"
              @change="essenceMod = ($event.target as HTMLSelectElement).value === '' ? null : Number(($event.target as HTMLSelectElement).value)"
            >
              <option value="">Pick the modifier the essence adds</option>
              <optgroup v-for="f in essenceChoices" :key="f.label" :label="f.label">
                <option v-for="m in f.tiers" :key="m" :value="m">
                  T{{ ctx.tiers.get(m)!.tier }}: {{ ctx.data.mods[m].text.replace(/\n/g, " / ") }}
                </option>
              </optgroup>
            </Select>
            <span v-if="b.odds" class="odds small">
              <span v-if="b.odds.better === null" class="faint" title="Nobody has published how often a bone offers each modifier">gain not known</span>
              <span v-else class="good" :title="b.odds.better > 0 ? `About ${Math.ceil(1 / b.odds.better)} uses on average` : undefined">+{{ pct(b.odds.better) }}</span>
              <span v-if="b.odds.worse > 0" class="bad">−{{ pct(b.odds.worse) }}</span>
              <span v-if="b.odds.done && b.odds.done !== b.odds.better" class="faint">done {{ pct(b.odds.done) }}</span>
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

      <Group title="4. Plan a craft" id="craft-plan">
        <template #help>
          Add orbs with the + next to each orb above, in order, then run the plan 1000 times on pretend items. A step
          can repeat until it pays off. A bone that could bring a wanted modifier has no known
          odds, so a plan with one is not counted.
        </template>
        <p v-if="!plan.length" class="faint small">No steps yet.</p>
        <ol v-else class="plan">
          <li v-for="(step, n) in plan" :key="n">
            <span class="step-name">{{ stepName(step) }}</span>
            <Select
              class="repeat"
              :aria-label="`Repeat step ${n + 1}`"
              :value="step.repeat"
              @change="plan = plan.map((x, k) => (k === n ? { ...x, repeat: ($event.target as HTMLSelectElement).value as Repeat } : x)); planResult = null"
            >
              <option v-for="r in REPEATS" :key="r.id" :value="r.id">{{ r.name }}</option>
            </Select>
            <label v-if="step.repeat !== 'once'" class="max small">
              at most
              <input
                class="input"
                type="number"
                min="1"
                max="500"
                :value="step.max"
                @change="plan = plan.map((x, k) => (k === n ? { ...x, max: Math.max(1, Math.min(500, Number(($event.target as HTMLInputElement).value) || 1)) } : x)); planResult = null"
              />
            </label>
            <span class="step-tools">
              <button type="button" class="btn btn-quiet btn-icon" :aria-label="`Move step ${n + 1} up`" :disabled="n === 0" @click="moveStep(n, -1)"><Icon name="up" :size="12" /></button>
              <button type="button" class="btn btn-quiet btn-icon" :aria-label="`Move step ${n + 1} down`" :disabled="n === plan.length - 1" @click="moveStep(n, 1)"><Icon name="down" :size="12" /></button>
              <button type="button" class="btn btn-quiet btn-icon" :aria-label="`Remove step ${n + 1}`" @click="plan = plan.filter((_, k) => k !== n); planResult = null"><Icon name="close" :size="12" /></button>
            </span>
            <span v-if="planResult && !planResult.unknown" class="faint small step-result">
              about {{ planResult.steps[n].uses.toFixed(planResult.steps[n].uses < 10 ? 1 : 0) }} used per try<template v-if="planResult.steps[n].blocked > 0.01">; could not be used in {{ pct(planResult.steps[n].blocked) }} of tries</template>
            </span>
          </li>
        </ol>
        <div v-if="plan.length" class="plan-run">
          <Toggle :checked="planFromNew" label="Start each try from a new normal item (off: from the item above)" @change="planFromNew = $event; planResult = null" />
          <p>
            <button type="button" class="btn btn-sm btn-primary" :disabled="!wants.length" @click="runThePlan">Run the plan 1000 times</button>
            <span v-if="!wants.length" class="faint small"> Mark what you want first.</span>
          </p>
          <p v-if="planResult?.unknown" class="small">
            The odds of this plan are not known: nobody has published how often a bone offers each modifier.
          </p>
          <p v-else-if="planResult" class="small">
            Every want met in <strong class="good">{{ pct(planResult.success) }}</strong> of tries
            <template v-if="planResult.success > 0">(about 1 in {{ Math.max(1, Math.round(1 / planResult.success)) }})</template>.
            No worse than the start in {{ pct(planResult.noWorse) }}. Weights: {{ source.name }}.
          </p>
        </div>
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
        <div v-for="section in SECTIONS" :key="section.id">
          <h3 v-if="shown[section.id].length" class="kind">{{ section.title }}</h3>
          <ul class="pool">
            <li v-for="f in shown[section.id]" :key="f.key" :class="{ wanted: !!wantOf(f), locked: !bestTier(f) }">
              <span class="share small">{{ !bestTier(f) ? "—" : f.desecrated ? "?" : pct(f.share) }}</span>
              <span class="text">{{ f.desecrated ? `${f.kind === "prefix" ? "P" : "S"}: ` : "" }}{{ bestText(f) }}</span>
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

  <Group v-if="data" title="Weights" id="craft-weights">
    <template #help>
      How often each modifier rolls. The game keeps the real numbers on its servers, so every
      source is an estimate. Pick one; the odds and plans above use it.
    </template>
    <div class="fields">
      <label class="field">
        <span>Weights from</span>
        <Select :value="source.id" @change="sourceId = ($event.target as HTMLSelectElement).value">
          <option v-for="s in sources" :key="s.id" :value="s.id">{{ s.name }}</option>
        </Select>
      </label>
    </div>
    <p class="faint small">
      {{ source.credit }}
      <a v-if="source.url" class="inline-link" :href="source.url" target="_blank" rel="noreferrer">{{ source.url }}</a>
    </p>
    <h3 class="kind">Count your own crafts</h3>
    <p class="small">
      Switch on "Record real crafts" next to the orbs, use the same orb in the game, and pick what it
      gave. Each record makes "Counted on this PC" a little better. Records stay on this PC unless
      you copy them; share them with us to build open weights for everyone.
    </p>
    <p class="small">
      {{ plural(records.length, "record") }}<template v-if="counted?.skipped">, {{ counted.skipped }} no longer match the game data</template>.
      <button type="button" class="btn btn-sm" :disabled="!records.length" @click="copyRecords">Copy records</button>
      <ConfirmButton v-if="records.length" small what="all recorded crafts" label="Delete all" @confirm="records = []" />
    </p>
    <details class="paste">
      <summary>Add records from someone else</summary>
      <textarea v-model="recordsText" class="textarea" rows="4" aria-label="Records to add"></textarea>
      <p><button type="button" class="btn btn-sm" :disabled="!recordsText.trim()" @click="addRecords">Add records</button></p>
    </details>
    <p v-if="recordsNote" class="faint small">{{ recordsNote }}</p>
  </Group>

  <Group title="Rules to check in the game" id="craft-rules">
    <template #help>
      Gathered from guides in December 2026. If one is wrong, tell us and it is a one-line fix in
      src/craft/rules.ts.
    </template>
    <ul class="small rules">
      <li v-for="c in CURRENCIES.filter((x) => !x.checked)" :key="c.id">
        <strong>{{ c.name }}:</strong> {{ c.effect }}
        <template v-if="c.grades && c.grades.greater">Greater needs modifier level {{ c.grades.greater }}+, Perfect {{ c.grades.perfect }}+.</template>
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
.paste {
  margin-top: var(--s3);
}
.paste summary {
  cursor: pointer;
  color: var(--text-2);
  font-size: var(--text-sm);
}
.paste .textarea {
  width: 100%;
  font-family: var(--font-mono);
  font-size: var(--text-xs);
}
.reveal {
  margin-top: var(--s3);
  padding: var(--s2) var(--s3);
  border: 1px dashed var(--grain-strong);
  border-radius: var(--radius-sm);
}
.reveal-options {
  list-style: none;
  margin: 0 0 var(--s2);
  padding: 0;
  display: grid;
  gap: var(--s1);
}
.reveal-options .btn {
  white-space: pre-line;
  text-align: left;
  height: auto;
}
.mods li.desecrated .tag {
  color: var(--avoid);
}
.essence-pick {
  max-width: 22em;
}
.record-bar {
  margin-bottom: var(--s2);
}
.record {
  margin-bottom: var(--s3);
  padding: var(--s2) var(--s3);
  border: 1px solid var(--brass-soft);
  border-radius: var(--radius-sm);
  display: grid;
  gap: var(--s2);
}
.orb .plan-add {
  min-width: 0;
  margin-left: calc(-1 * var(--s1));
}
.plan {
  margin: 0;
  padding-left: 1.4em;
  display: grid;
  gap: var(--s2);
}
.plan li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--s2);
}
.step-name {
  flex: 1 1 12em;
}
.repeat {
  width: auto;
}
.max {
  display: inline-flex;
  align-items: center;
  gap: var(--s1);
}
.max .input {
  width: 5em;
}
.step-result {
  flex-basis: 100%;
}
.plan-run {
  margin-top: var(--s3);
}
.history,
.rules {
  margin: 0;
  padding-left: 1.4em;
}
</style>
