<script setup lang="ts">
// "Worth money": the mechanic's dearest drops from poe2scout and the way to its boss. Prices
// are asked for once when the page opens, through the same cached commands as Economy.
import { computed, onMounted, ref } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { formatAge, formatPrice } from "../economy/format.ts";
import type { Category, Fetched, Item, League } from "../economy/types.ts";
import Group from "../ui/Group.vue";
import LeadsTo from "./LeadsTo.vue";
import { dearest, listsFor, type Mechanic } from "./list.ts";

const props = defineProps<{ mechanic: Mechanic }>();

const league = ref<League>();
const drops = ref<Item[]>([]);
const icons = ref<Record<string, string>>({});
const age = ref("");
const note = ref("");
const failed = ref("");
const loading = ref(false);
const prices = computed(() => loading.value || !!failed.value || drops.value.length > 0);

async function load() {
  const words = props.mechanic.prices;
  if (!words) return;
  loading.value = true;
  failed.value = "";
  try {
    const categories = await invoke<Fetched<Category[]>>("economy_categories");
    const wanted = listsFor(words, categories.data);
    if (!wanted.length) return;
    const found = await invoke<Fetched<League>>("economy_league");
    const lists: Fetched<Item[]>[] = [];
    for (const { kind, id } of wanted) {
      lists.push(await invoke<Fetched<Item[]>>("economy_list", { kind, category: id }));
    }
    league.value = found.data;
    drops.value = dearest(lists.flatMap((list) => list.data));
    age.value = formatAge(Date.now() / 1000 - Math.min(...lists.map((list) => list.fetchedAt)));
    note.value = lists.find((list) => list.note)?.note ?? "";
  } catch (reason) {
    failed.value = String(reason);
  } finally {
    loading.value = false;
  }
  const urls = drops.value.map((item) => item.icon).filter((url): url is string => !!url);
  if (!urls.length) return;
  try {
    icons.value = await invoke<Record<string, string>>("economy_icons", { urls });
  } catch {
    // The names are enough without pictures.
  }
}

onMounted(load);
</script>

<template>
  <Group v-if="prices || mechanic.leads" id="mechanic-worth" title="Worth money">
    <div class="columns">
      <div v-if="prices">
        <h3>Dearest today</h3>
        <p v-if="loading" class="muted">Loading today's prices…</p>
        <p v-else-if="failed" class="muted">
          No prices right now: {{ failed }}
          <button type="button" class="inline-link" @click="load">Try again</button>
        </p>
        <template v-else>
          <ol class="drops">
            <li v-for="item in drops" :key="item.id">
              <img v-if="item.icon && icons[item.icon]" :src="icons[item.icon]" alt="" />
              <span v-else class="blank"></span>
              <span>{{ item.name }}</span>
              <strong>{{ formatPrice(item.price, league!).main }}</strong>
            </li>
          </ol>
          <p class="faint">poe2scout, {{ age }}. {{ note }}</p>
        </template>
      </div>
      <div v-if="mechanic.leads">
        <h3>Leads to</h3>
        <LeadsTo :stops="mechanic.leads" />
      </div>
    </div>
  </Group>
</template>

<style scoped>
.columns {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
  gap: var(--s4) var(--s6);
  padding-bottom: var(--s2);
}

h3 {
  margin: 0 0 var(--s2);
  color: var(--text-3);
  font-size: var(--text-xs);
  font-weight: 600;
}

p {
  margin: var(--s2) 0 0;
}

.drops {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.drops li {
  display: grid;
  grid-template-columns: 24px 1fr auto;
  gap: 10px;
  align-items: center;
}

.drops img,
.blank {
  width: 24px;
  height: 24px;
  border-radius: 4px;
  object-fit: contain;
}

.blank {
  background: var(--wood-3);
}

.drops strong {
  font-weight: 600;
}
</style>
