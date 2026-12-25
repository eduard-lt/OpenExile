<script setup lang="ts">
// What is on offer, least harmful first. The best one is an ivory label: take this.
import Icon from "../../ui/Icon.vue";
import type { Lane, Verdict } from "./choice.ts";
import { OFFER } from "./choice.ts";
import LaneMark from "./LaneMark.vue";
import TrialArt from "./TrialArt.vue";

const props = defineProps<{
  verdicts: readonly Verdict[];
  /** The step each would reach, such as "II". */
  steps?: Record<string, string>;
  /** One more line for some of them. */
  hints?: Record<string, string>;
  /** Offers a button that records the choice. */
  canTake?: boolean;
}>();
const emit = defineEmits<{ remove: [id: string]; take: [id: string] }>();

const isBest = (i: number) => i === 0 && props.verdicts.length > 1 && props.verdicts[0]!.lane !== "bad";
const named = ({ choice }: Verdict) => [choice.name, props.steps?.[choice.id]].filter(Boolean).join(" ");
const WORD: Record<Lane, string> = { good: "Fine too", fine: "Careful", bad: "Avoid" };
const word = (verdict: Verdict, i: number) =>
  isBest(i) ? "Take this" : props.verdicts.length === 1 && verdict.lane === "good" ? "Good pick" : WORD[verdict.lane];
</script>

<template>
  <ol class="offer" aria-label="On offer, least harmful first" aria-live="polite">
    <li v-for="(verdict, i) in verdicts" :key="verdict.choice.id" :class="['card', verdict.lane, { best: isBest(i) }]">
      <TrialArt :name="verdict.choice.art" :size="36" />
      <div class="what">
        <strong>{{ named(verdict) }}</strong>
        <span>{{ verdict.choice.effect }}</span>
      </div>
      <button type="button" class="off" :aria-label="`Take ${verdict.choice.name} off the list`" @click="emit('remove', verdict.choice.id)">
        <Icon name="close" />
      </button>
      <p class="verdict"><LaneMark :lane="verdict.lane" />{{ word(verdict, i) }}</p>
      <p class="reason">{{ [verdict.reason, hints?.[verdict.choice.id]].filter(Boolean).join(" ") }}</p>
      <button v-if="canTake" type="button" class="btn btn-sm took" @click="emit('take', verdict.choice.id)">I took it</button>
    </li>
    <li v-for="n in OFFER - verdicts.length" :key="`empty-${n}`" class="empty">{{ n === 1 ? "Click one below" : "" }}</li>
  </ol>
</template>

<style scoped>
.offer {
  display: grid;
  gap: var(--s2) var(--s3);
  margin: 0;
  padding: 0;
  list-style: none;
}

.card {
  display: grid;
  grid-template-columns: 36px minmax(0, 1fr) 24px;
  grid-template-rows: auto auto 1fr auto;
  gap: 6px 10px;
  align-items: center;
  padding: var(--s3);
  border: 1px solid var(--grain);
  border-radius: var(--radius);
  background: var(--wood-3);
}

.what {
  display: grid;
}

strong {
  font-weight: 600;
}

.what span {
  color: var(--text-2);
  font-size: var(--text-sm);
}

.off {
  display: grid;
  align-self: start;
  place-items: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: none;
  color: inherit;
  cursor: pointer;
}

.off:hover {
  background: color-mix(in srgb, currentColor 14%, transparent);
}

.card p {
  grid-column: 1 / -1;
  align-self: start;
  margin: 0;
  font-size: var(--text-sm);
}

.card .verdict {
  display: flex;
  gap: var(--s2);
  align-items: center;
  margin-top: 2px;
  color: var(--text-2);
  font-weight: 600;
}

.good .verdict {
  color: var(--ok);
}

.bad .verdict {
  color: var(--avoid);
}

.took {
  grid-column: 1 / -1;
  justify-self: start;
}

.best {
  border-color: var(--label-edge);
  background: var(--label);
  color: var(--ink);
}

.best .what span {
  color: var(--ink-2);
}

.best .verdict {
  color: var(--ink);
}

.best .took {
  border-color: var(--ink-2);
  background: transparent;
  color: var(--ink);
}

.best .took:hover {
  background: var(--label-hover);
}

.empty {
  display: grid;
  place-items: center;
  min-height: 44px;
  border: 1px dashed var(--grain-strong);
  border-radius: var(--radius);
  color: var(--text-3);
  font-size: var(--text-sm);
}

.empty:empty {
  display: none;
}

@container mechanic (min-width: 640px) {
  .offer {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .empty {
    min-height: 132px;
  }

  .empty:empty {
    display: block;
  }
}
</style>
