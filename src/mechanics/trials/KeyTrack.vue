<script setup lang="ts">
// How far a key goes: the stages of a Trial on a line, and under it one bar for each key level.
import Group from "../../ui/Group.vue";
import TrialArt from "./TrialArt.vue";

export interface Stage {
  boss?: boolean;
  name?: string;
}
defineProps<{ id: string; stages: readonly Stage[]; keys: readonly { to: number; levels: string; gives: string }[] }>();
</script>

<template>
  <Group :id="id" title="How far a key goes">
    <div class="track" :style="{ '--stages': stages.length }">
      <ol class="line">
        <li v-for="(stage, i) in stages" :key="i" :class="{ boss: stage.boss }">
          <span class="stop"><TrialArt v-if="stage.boss" name="boss" :size="28" /><template v-else>{{ i + 1 }}</template></span>
          <span v-if="stage.boss" class="name">{{ stage.name ?? i + 1 }}<span v-if="!stage.name" class="visually-hidden">, boss</span></span>
        </li>
      </ol>
      <ul class="keys">
        <li v-for="key in keys" :key="key.levels" :style="{ '--to': key.to }">
          <strong>Key {{ key.levels }}</strong><span>{{ key.gives }}</span>
        </li>
      </ul>
    </div>
    <slot />
  </Group>
</template>

<style scoped>
.track {
  margin-bottom: var(--s2);
}

ol,
ul {
  margin: 0;
  padding: 0;
  list-style: none;
}

.line {
  display: grid;
  grid-template-columns: repeat(var(--stages), minmax(0, 1fr));
}

.line li {
  position: relative;
  display: grid;
  grid-template-rows: 46px auto;
  justify-items: center;
  align-items: center;
}

/* The line runs from the middle of one stop to the middle of the next. */
.line li + li::before {
  position: absolute;
  top: 22px;
  right: 50%;
  width: 100%;
  height: 2px;
  background: var(--grain-strong);
  content: "";
}

.stop {
  position: relative;
  z-index: 1;
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border: 1px solid var(--grain-strong);
  border-radius: 50%;
  background: var(--wood-3);
  font-size: var(--text-sm);
  font-weight: 600;
}

.boss .stop {
  width: 44px;
  height: 44px;
  border: 1.5px solid var(--mechanic);
  color: var(--mechanic);
}

.name {
  font-size: var(--text-xs);
  font-weight: 600;
  text-align: center;
}

.keys {
  display: grid;
  gap: 6px;
  margin-top: var(--s3);
}

.keys li {
  display: flex;
  flex-wrap: wrap;
  gap: 0 var(--s3);
  align-items: baseline;
  width: calc(100% * var(--to) / var(--stages));
  padding: 5px 10px;
  border-left: 3px solid var(--mechanic);
  border-radius: var(--radius-sm);
  background: var(--wood-3);
}

.keys strong {
  font-size: var(--text-sm);
  font-weight: 600;
}

.keys span {
  color: var(--text-2);
  font-size: var(--text-xs);
}

@container mechanic (max-width: 639px) {
  .stop {
    width: 24px;
    height: 24px;
  }

  .boss .stop {
    width: 34px;
    height: 34px;
  }

  .boss .stop :deep(svg) {
    width: 22px;
    height: 22px;
  }

  .keys li {
    display: grid;
  }
}
</style>
