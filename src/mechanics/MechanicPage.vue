<script setup lang="ts">
// The frame every mechanic shares, so a player learns the layout once: picture, do this,
// tool, worth money, patch and doubts. All but the tool are filled from list.ts; a page with
// more to show replaces a part through the slot of the same name.
import { computed, ref } from "vue";
import Group from "../ui/Group.vue";
import Icon from "../ui/Icon.vue";
import PinButton from "../ui/PinButton.vue";
import MechanicArt from "./MechanicArt.vue";
import MechanicStrip from "./MechanicStrip.vue";
import PicturePath from "./PicturePath.vue";
import WorthList from "./WorthList.vue";
import { mechanic, pageOf, type MechanicId } from "./list.ts";

const props = defineProps<{ id: MechanicId; /** The tool may use the whole window, such as the Temple board. */ wideTool?: boolean }>();
const emit = defineEmits<{ navigate: [page: string] }>();
const entry = computed(() => mechanic(props.id)!);

// Who knows a mechanic folds its picture and steps away, and it stays folded.
const store = "openexile.mechanics.folded.v1";
function readFolded(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(store) ?? "[]");
    return Array.isArray(saved) ? saved.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}
const folded = ref(readFolded().includes(props.id));
function toggle() {
  folded.value = !folded.value;
  const others = readFolded().filter((id) => id !== props.id);
  try {
    localStorage.setItem(store, JSON.stringify(folded.value ? [...others, props.id] : others));
  } catch {
    // Storage full or blocked: folding still works for this visit.
  }
}
</script>

<template>
  <div class="mechanic" :style="{ '--mechanic': entry.colour }">
    <MechanicStrip :current="id" @navigate="emit('navigate', $event)" />

    <header class="head">
      <span class="ground"><MechanicArt :name="entry.id" :size="36" /></span>
      <div>
        <h1 tabindex="-1">{{ entry.name }}</h1>
        <p>{{ entry.line }}</p>
      </div>
      <PinButton :id="pageOf(entry.id)" :name="entry.name" />
    </header>

    <section class="part">
      <h2>
        <button type="button" class="fold" :aria-expanded="!folded" aria-controls="mechanic-how" @click="toggle">
          <Icon name="chevron" class="fold-chevron" />How it works
        </button>
      </h2>
      <div v-show="!folded" id="mechanic-how" class="how">
        <slot name="picture"><PicturePath v-if="entry.picture" :stops="entry.picture" /></slot>
        <slot name="steps">
          <Group v-if="entry.steps" id="mechanic-steps" title="Do this">
            <ol class="steps">
              <li v-for="(step, i) in entry.steps" :key="step">
                <span class="count" aria-hidden="true">{{ i + 1 }}</span>{{ step }}
              </li>
            </ol>
          </Group>
          <dl v-if="entry.numbers" class="numbers">
            <div v-for="[number, meaning] in entry.numbers" :key="meaning">
              <dt>{{ number }}</dt>
              <dd>{{ meaning }}</dd>
            </div>
          </dl>
        </slot>
      </div>
    </section>

    <div v-if="$slots.tool" class="tool" :class="{ part: !wideTool }"><slot name="tool" /></div>

    <p v-if="entry.pages" class="part pages">
      <span>Also in OpenExile</span>
      <button
        v-for="page in entry.pages"
        :key="page.id"
        type="button"
        class="btn btn-sm"
        @click="emit('navigate', page.id)"
      >
        {{ page.name }}
      </button>
    </p>

    <div class="part worth"><slot name="worth"><WorthList :mechanic="entry" /></slot></div>

    <footer class="part doubts">
      <slot name="doubts">
        <h2>Patch and doubts</h2>
        <p>Patch 1.0.1. From player guides, not yet checked in the game.</p>
        <p v-for="doubt in entry.doubts" :key="doubt">{{ doubt }}</p>
      </slot>
    </footer>
  </div>
</template>

<style scoped>
.mechanic {
  container: mechanic / inline-size;
}

/* Stays readable on a wide window. */
.part {
  max-width: 1100px;
}

.head {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 20px;
}

.ground {
  display: grid;
  flex: none;
  place-items: center;
  width: 56px;
  height: 56px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--mechanic) 13%, transparent);
  color: var(--mechanic);
}

h1 {
  margin: 0;
  font-family: var(--font-display);
  font-size: var(--text-xl);
  font-weight: 600;
  line-height: 1.2;
}

.head p {
  margin: 2px 0 0;
  color: var(--text-2);
}

h2 {
  margin: 0;
}

.fold {
  display: flex;
  align-items: center;
  gap: var(--s2);
  padding: var(--s1) var(--s2) var(--s1) 0;
  border: 0;
  border-radius: var(--radius-sm);
  background: none;
  color: var(--text);
  font: inherit;
  font-size: var(--text-lg);
  font-weight: 600;
  cursor: pointer;
}

.fold-chevron {
  color: var(--text-3);
  transition: transform var(--fast) var(--ease);
}

.fold[aria-expanded="false"] .fold-chevron {
  transform: rotate(-90deg);
}

.how {
  display: grid;
  gap: var(--s4);
  margin-top: var(--s2);
}

.how > :deep(*) {
  min-width: 0;
}

/* The grid gap already spaces the groups. */
.how :deep(.group + .group) {
  margin-top: 0;
}

.steps {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px var(--s5);
  margin: 0;
  padding: 0 0 var(--s2);
  list-style: none;
}

.steps li {
  display: grid;
  grid-template-columns: 22px 1fr;
  gap: var(--s3);
  padding-block: 1px;
}

.count {
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--wood-4);
  font-size: var(--text-xs);
  font-weight: 600;
}

.numbers {
  display: grid;
  grid-auto-columns: minmax(0, 1fr);
  grid-auto-flow: column;
  gap: var(--s4);
  margin: 0;
  padding: var(--s3) var(--s4);
  border: 1px solid var(--grain);
  border-radius: var(--radius);
  background: var(--wood-2);
}

dt {
  font-size: var(--text-xl);
  font-weight: 600;
  line-height: 1.3;
}

dd {
  margin: 0;
  color: var(--text-2);
  font-size: var(--text-xs);
}

.tool,
.pages,
.worth {
  margin-top: var(--s4);
}

.pages {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--s2);
  margin-bottom: 0;
}

.pages span {
  margin-right: var(--s1);
  color: var(--text-2);
  font-size: var(--text-sm);
}

.doubts {
  margin-top: 20px;
}

.doubts h2 {
  color: var(--text-2);
  font-size: var(--text-sm);
  font-weight: 600;
}

.doubts p {
  margin: var(--s1) 0 0;
  color: var(--text-3);
  font-size: var(--text-sm);
}

@container mechanic (max-width: 639px) {
  .steps {
    grid-template-columns: minmax(0, 1fr);
  }

  .numbers {
    grid-auto-flow: row;
    gap: var(--s2);
  }

  .numbers > div {
    display: grid;
    grid-template-columns: 84px 1fr;
    align-items: baseline;
  }

  dt {
    font-size: var(--text-lg);
  }
}
</style>
