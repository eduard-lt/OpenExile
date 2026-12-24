<script setup lang="ts">
// Tick the key pieces you own: see which boss you can fight, what the rest costs and where it
// comes from. Designed in Penpot (design/penpot/atlas.mjs). It reads nothing from the game.
import { computed, ref } from "vue";
import { formatPrice } from "../../economy/format.ts";
import Group from "../../ui/Group.vue";
import Icon from "../../ui/Icon.vue";
import MechanicArt from "../MechanicArt.vue";
import { mechanic } from "../list.ts";
import { cost, missing, progress, shelves, spent, tapped, wholeKey, type Boss, type Piece } from "./bosses.ts";
import { failed, league, loading, loadPrices, owned, prices } from "./state.ts";

const emit = defineEmits<{ navigate: [page: string] }>();

const open = ref<string[]>([]);
const now = computed(() => progress(owned.value));

const colourOf = (boss: Boss) => mechanic(boss.mechanic ?? "bosses")!.colour;
const have = (piece: Piece) => Math.min(owned.value[piece.name] ?? 0, piece.count);
const full = (piece: Piece) => have(piece) === piece.count;
const ready = (boss: Boss) => now.value.ready.includes(boss);
const begun = (boss: Boss) => now.value.begun.includes(boss);

function money(pieces: { piece: Piece; count: number }[]): string {
  const price = cost(pieces, prices.value);
  return price == null || !league.value ? "" : formatPrice(price, league.value).main;
}
const needs = (boss: Boss) =>
  missing(boss, owned.value)
    .map(({ piece, count }) => `${count > 1 ? `${count} ` : ""}${piece.short} from ${piece.from}`)
    .join(", ");
/** Dearest first; what has no price keeps its place at the end. */
const drops = (boss: Boss) => [...boss.drops].sort((a, b) => (prices.value[b] ?? -1) - (prices.value[a] ?? -1));

function tap(piece: Piece) {
  owned.value = tapped(owned.value, piece);
}
function fold(id: string) {
  open.value = open.value.includes(id) ? open.value.filter((each) => each !== id) : [...open.value, id];
}
</script>

<template>
  <Group id="boss-keys" title="Your boss keys">
    <template #help>Tap the pieces you own.</template>

    <p v-if="failed" class="failed">
      {{ failed }} <button type="button" class="inline-link" @click="loadPrices">Try again</button>
    </p>

    <ul v-if="now.ready.length || now.begun.length" class="now" aria-label="What you can fight" aria-live="polite">
      <li v-for="boss in now.ready" :key="boss.id">
        <span class="tag">Ready</span>
        <strong>{{ boss.name }}</strong>
        <span class="what">At {{ boss.place }}</span>
        <button type="button" class="btn btn-sm" :aria-label="`Key used: ${boss.name}`" @click="owned = spent(owned, boss)">Key used</button>
      </li>
      <li v-for="boss in now.begun" :key="boss.id">
        <span class="needs">Needs</span>
        <strong>{{ boss.name }}</strong>
        <span class="what">{{ needs(boss) }}</span>
        <strong class="price">{{ money(missing(boss, owned)) }}</strong>
      </li>
    </ul>

    <section v-for="shelf in shelves" :key="shelf.id" :aria-labelledby="`keys-${shelf.id}`">
      <h3 :id="`keys-${shelf.id}`">{{ shelf.name }}</h3>
      <div class="cards">
        <article
          v-for="boss in shelf.bosses"
          :key="boss.id"
          :class="{ ready: ready(boss) }"
          :style="{ '--mechanic': colourOf(boss) }"
          :aria-label="boss.name"
        >
          <header>
            <span class="ground"><MechanicArt :name="boss.glyph" :size="26" /></span>
            <span class="name">
              <strong>{{ boss.name }}</strong>
              <span v-if="boss.points">{{ boss.points }} Atlas points</span>
            </span>
            <span class="cost">
              <strong v-if="ready(boss)">Ready</strong>
              <template v-else-if="money(missing(boss, owned))">
                <strong>{{ money(missing(boss, owned)) }}</strong>
                <span>{{ begun(boss) ? "for the rest" : "whole key" }}</span>
              </template>
              <span v-else-if="!failed">{{ loading ? "Loading price…" : "No price" }}</span>
            </span>
          </header>

          <div class="pieces" :class="{ single: boss.pieces.length === 1 }">
            <button
              v-for="piece in boss.pieces"
              :key="piece.name"
              type="button"
              :title="piece.name"
              :aria-pressed="full(piece)"
              :aria-label="`${piece.name}, from ${piece.from}${piece.count > 1 ? `, ${have(piece)} of ${piece.count}` : ''}`"
              @click="tap(piece)"
            >
              <MechanicArt :name="piece.glyph" :size="boss.pieces.length === 1 ? 28 : 24" />
              <span class="words"><strong>{{ piece.short }}</strong><span>{{ piece.from }}</span></span>
              <span v-if="piece.count > 1" class="stack"><i v-for="n in piece.count" :key="n" :class="{ on: n <= have(piece) }" /></span>
            </button>
          </div>

          <footer>
            <span class="place"><MechanicArt name="door" :size="18" />{{ boss.place }}</span>
            <button type="button" :aria-expanded="open.includes(boss.id)" :aria-controls="`boss-${boss.id}`" @click="fold(boss.id)">
              How and drops<Icon name="chevron" />
            </button>
          </footer>

          <div v-if="open.includes(boss.id)" :id="`boss-${boss.id}`" class="more">
            <ol>
              <li v-for="(line, i) in boss.how" :key="line"><span aria-hidden="true">{{ i + 1 }}</span>{{ line }}</li>
            </ol>
            <h4>Only from this boss</h4>
            <ul>
              <li v-for="name in drops(boss)" :key="name">
                {{ name }}<strong v-if="prices[name] != null && league">{{ formatPrice(prices[name], league).main }}</strong>
              </li>
            </ul>
            <p v-if="boss.pieces.length > 1 && begun(boss) && money(wholeKey(boss))">The whole key: {{ money(wholeKey(boss)) }}</p>
            <button v-if="boss.mechanic" type="button" class="btn btn-sm" @click="emit('navigate', `mechanics/${boss.mechanic}`)">
              Open {{ mechanic(boss.mechanic)!.name }}
            </button>
          </div>
        </article>
      </div>
    </section>

    <p class="none">
      <span>No key to collect</span>
      <button type="button" class="btn btn-sm" @click="emit('navigate', 'mechanics/sekhemas')">Zarokh: Sekhemas</button>
      <button type="button" class="btn btn-sm" @click="emit('navigate', 'mechanics/temple')">Atziri: Temple</button>
    </p>
  </Group>
</template>

<style scoped>
p,
ul,
ol {
  margin: 0;
  padding: 0;
  list-style: none;
}

strong {
  font-weight: 600;
}

.failed {
  margin-bottom: var(--s3);
  color: var(--text-2);
  font-size: var(--text-sm);
}

/* What the ticks add up to ------------------------------------------------------------- */

.now {
  display: grid;
  gap: var(--s2);
  padding: var(--s2) 10px;
  border: 1px solid var(--grain);
  border-radius: var(--radius);
  background: var(--wood-0);
}

.now li {
  display: grid;
  grid-template-columns: 62px 136px 1fr auto;
  align-items: center;
  gap: var(--s1) var(--s3);
  min-height: 32px;
}

.now .tag,
.now .needs {
  padding: 3px 0;
  border-radius: 4px;
  font-size: var(--text-xs);
  text-align: center;
}

.now .tag {
  background: var(--label);
  color: var(--ink);
  font-weight: 600;
}

.now .needs,
.now .what {
  color: var(--text-2);
}

.now .what {
  font-size: var(--text-sm);
}

/* Bosses ------------------------------------------------------------------------------- */

h3,
h4 {
  margin: var(--s4) 0 var(--s2);
  color: var(--text-2);
  font-size: var(--text-sm);
  font-weight: 600;
}

section:first-of-type h3 {
  margin-top: var(--s3);
}

.cards {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: start;
  gap: var(--s3);
}

article {
  padding: 11px;
  border: 1px solid var(--grain);
  border-radius: var(--radius);
  background: var(--wood-1);
}

article.ready {
  border-color: var(--label-edge);
}

header {
  display: grid;
  grid-template-columns: 36px 1fr auto;
  align-items: center;
  gap: 10px;
}

.ground {
  display: grid;
  place-items: center;
  height: 36px;
  border-radius: var(--radius);
  background: color-mix(in srgb, var(--mechanic) 13%, transparent);
  color: var(--mechanic);
}

.name,
.cost {
  display: grid;
  line-height: 1.35;
}

.cost {
  text-align: right;
}

.name span,
.cost span {
  color: var(--text-2);
  font-size: var(--text-xs);
}

article button {
  font: inherit;
  cursor: pointer;
}

.pieces {
  display: grid;
  grid-auto-columns: minmax(0, 1fr);
  grid-auto-flow: column;
  gap: var(--s2);
  margin: 10px 0;
}

.pieces button {
  display: grid;
  justify-items: center;
  gap: 2px;
  padding: 7px 2px;
  border: 1px solid var(--grain-strong);
  border-radius: var(--radius-sm);
  background: var(--wood-3);
  color: var(--text);
  font-size: var(--text-sm);
  line-height: 1.35;
}

.pieces button:hover {
  border-color: var(--text-3);
  background: var(--wood-4);
}

.pieces :deep(svg) {
  color: var(--mechanic);
}

.words {
  display: grid;
}

.words span {
  color: var(--text-2);
  font-size: var(--text-xs);
}

.pieces button[aria-pressed="true"] {
  border-color: var(--label-edge);
  background: var(--label);
  color: var(--ink);
}

.pieces button[aria-pressed="true"] :deep(svg) {
  color: var(--ink);
}

.pieces button[aria-pressed="true"] .words span {
  color: var(--ink-2);
}

.single button {
  grid-template-columns: 28px 1fr auto;
  align-items: center;
  justify-items: start;
  gap: var(--s3);
  padding: 6px var(--s3);
  text-align: left;
}

.stack {
  display: flex;
  gap: 4px;
}

.stack i {
  width: 13px;
  height: 18px;
  border: 1px solid var(--text-3);
  border-radius: 2px;
}

.stack .on {
  border-color: var(--label-edge);
  background: var(--label);
}

.pieces button[aria-pressed="true"] .stack .on {
  border-color: var(--ink);
  background: var(--ink);
}

footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: var(--text-2);
  font-size: var(--text-sm);
}

.place {
  display: flex;
  align-items: center;
  gap: 6px;
}

footer button {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 24px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-sm);
  background: none;
  color: inherit;
}

footer button:hover {
  color: var(--text);
}

footer button[aria-expanded="true"] :deep(svg) {
  transform: rotate(180deg);
}

.more {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--grain);
  font-size: var(--text-sm);
}

.more ol {
  display: grid;
  gap: 6px;
}

.more ol li {
  display: grid;
  grid-template-columns: 18px 1fr;
  gap: var(--s2);
}

.more ol span {
  display: grid;
  place-items: center;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: var(--wood-4);
  font-size: var(--text-xs);
  font-weight: 600;
}

.more h4 {
  margin: var(--s3) 0 var(--s1);
  font-size: var(--text-xs);
}

.more ul {
  display: grid;
  gap: 3px;
}

.more ul li {
  display: flex;
  justify-content: space-between;
}

.more p {
  margin-top: var(--s2);
  color: var(--text-2);
}

.more .btn {
  margin-top: var(--s3);
}

.none {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--s2);
  margin: var(--s4) 0 var(--s2);
}

.none span {
  margin-right: var(--s2);
  color: var(--text-2);
  font-size: var(--text-sm);
}

@container mechanic (max-width: 639px) {
  .cards {
    grid-template-columns: minmax(0, 1fr);
  }

  .now li {
    grid-template-columns: 62px 1fr auto;
  }

  .now .what {
    grid-row: 2;
    grid-column: 2 / -1;
  }
}
</style>
