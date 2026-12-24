<script setup lang="ts">
// What raises the reward, the check key on a Remnant's reward list, and where Expedition
// leads. Tablet numbers are from the 0.5.5 patch notes; see docs/EXPEDITION-TEST.md.
import Group from "../../ui/Group.vue";
import Icon from "../../ui/Icon.vue";
import Keys from "../../ui/Keys.vue";

defineProps<{ checkKey: string }>();

const TABLETS = ["+1 Expedition", "+1 Remnant, 35% denser", "+1 Expedition", "+1 Remnant, 35% denser"];
const PATH = [
  { name: "Expedition in a map", what: "Flags and chests drop Logbooks" },
  { name: "Logbook", what: "Opens a stretch of ocean" },
  { name: "Grand Expedition", what: "A whole map, 15 charges" },
  { name: "Olroth", what: "Drops the Shattered Triskelion" },
  { name: "The Aberration", what: "6 Atlas points" },
];
</script>

<template>
  <Group id="expedition-worth" title="What makes it pay">
    <div class="columns">
      <section>
        <h3>Rune slots on a Remnant</h3>
        <span class="slots low" aria-hidden="true"><i v-for="n in 10" :key="n" :class="{ on: n <= 5 }" /></span>
        <p>5 or fewer: rarely worth it in a Grand one</p>
        <span class="slots" aria-hidden="true"><i v-for="n in 10" :key="n" :class="{ on: n <= 7 }" /></span>
        <p class="strong">7 or more: the best rewards</p>
        <p>Each rune adds a wave of monsters.</p>
      </section>

      <section>
        <h3>Expedition Tablets on one map</h3>
        <ol class="tablets">
          <li v-for="(adds, i) in TABLETS" :key="i">
            <span class="stack" aria-hidden="true"><i v-for="n in 4" :key="n" :class="{ on: n <= i + 1 }" /></span>
            <span class="visually-hidden">Tablet {{ i + 1 }}:</span>{{ adds }}
          </li>
        </ol>
      </section>

      <section>
        <h3>Waystone tier for a Grand Expedition</h3>
        <div class="tier">
          <div class="track"><div /></div>
          <p class="from"><strong>T6</strong><i aria-hidden="true" /><span>lowest allowed</span></p>
          <p class="to"><strong>T15</strong><i aria-hidden="true" /><span>most Remnants</span></p>
        </div>
        <p>Rarity on the map helps monsters, not chests or Remnants.</p>
      </section>
    </div>

    <p v-if="checkKey" class="key">
      <Keys :keys="checkKey" />
      <span>with a Remnant's reward list open in the game shows what each reward is worth.</span>
    </p>
  </Group>

  <Group id="expedition-path" title="Where it leads">
    <ol class="path">
      <li v-for="(step, i) in PATH" :key="step.name">
        <div><strong>{{ step.name }}</strong><span>{{ step.what }}</span></div>
        <Icon v-if="i < PATH.length - 1" name="chevron" />
      </li>
    </ol>
  </Group>
</template>

<style scoped>
.columns {
  display: grid;
  gap: var(--s5);
}

h3 {
  margin: 0 0 var(--s3);
  font-size: var(--text-md);
  font-weight: 600;
}

p {
  margin: var(--s1) 0 var(--s3);
  color: var(--text-2);
  font-size: var(--text-sm);
}

p.strong {
  color: var(--text);
}

i {
  display: block;
}

.slots {
  display: flex;
  gap: 6px;
}

.slots i {
  width: 16px;
  height: 16px;
  border: 1.5px solid var(--grain-strong);
  border-radius: 50%;
}

.slots .on {
  border-color: var(--text);
  background: var(--text);
}

.slots.low .on {
  border-color: var(--text-3);
  background: var(--text-3);
}

.tablets {
  display: grid;
  gap: var(--s1);
  margin: 0;
  padding: 0;
  list-style: none;
}

.tablets li {
  display: flex;
  gap: var(--s3);
  align-items: center;
  min-height: 30px;
  padding: 0 10px;
  border-radius: var(--radius-sm);
  background: var(--wood-3);
  font-size: var(--text-sm);
}

.stack {
  display: flex;
  gap: 5px;
}

.stack i {
  width: 11px;
  height: 16px;
  border: 1px solid var(--grain-strong);
  border-radius: 2px;
}

.stack .on {
  border-color: var(--text-2);
  background: var(--text-2);
}

/* The two stops sit at 33% and 82% of the track, with their words around them. */
.tier {
  position: relative;
  height: 74px;
}

.track {
  position: absolute;
  top: 33px;
  right: 0;
  left: 0;
  height: 8px;
  border-radius: 4px;
  background: var(--wood-3);
}

.track div {
  height: 100%;
  margin: 0 18% 0 33%;
  background: var(--text-2);
}

.tier p {
  position: absolute;
  top: 0;
  display: grid;
  justify-items: center;
  margin: 0;
  color: var(--text);
  white-space: nowrap;
}

.from {
  left: 33%;
  transform: translateX(-50%);
}

.to {
  left: 82%;
  transform: translateX(-50%);
}

.tier strong {
  height: 27px;
  font-weight: 600;
}

.tier i {
  width: 18px;
  height: 18px;
  border: 2px solid var(--text);
  border-radius: 50%;
  background: var(--wood-2);
}

.tier span {
  margin-top: var(--s2);
  color: var(--text-2);
  font-size: var(--text-xs);
}

.key {
  display: flex;
  gap: var(--s3);
  align-items: center;
  margin: var(--s4) 0 var(--s2);
  color: var(--text);
  font-size: var(--text-md);
}

.path {
  display: grid;
  gap: var(--s1);
  margin: 0 0 var(--s2);
  padding: 0;
  list-style: none;
}

.path li {
  display: grid;
  justify-items: center;
  gap: var(--s1);
  color: var(--text-3);
}

.path div {
  display: grid;
  align-content: start;
  width: 100%;
  padding: var(--s2) 10px;
  border-radius: var(--radius-sm);
  background: var(--wood-3);
}

.path strong {
  color: var(--text);
  font-weight: 600;
}

.path span {
  color: var(--text-2);
  font-size: var(--text-xs);
}

@container (min-width: 760px) {
  .columns {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .path {
    grid-template-columns: repeat(4, 1fr auto) 1fr;
  }

  .path li {
    display: contents;
  }

  .path .icon {
    align-self: center;
    transform: rotate(-90deg);
  }
}
</style>
