<script setup lang="ts">
// A Rogue Exile and its gear: all of it drops, or all of it leaves.
import { ref } from "vue";
import Group from "../../ui/Group.vue";
import Segments from "../trials/Segments.vue";
import ExtraArt from "./ExtraArt.vue";
import type { ExtraArtName } from "./glyphs.ts";

type Ending = "win" | "lose";
const ENDINGS: { id: Ending; name: string }[] = [
  { id: "win", name: "You win" },
  { id: "lose", name: "It wins" },
];
/** An example. Which slots hold a unique differs with every exile. */
const GEAR: { art: ExtraArtName; unique?: boolean }[] = [
  { art: "helmet" }, { art: "body" }, { art: "amulet" }, { art: "ring", unique: true }, { art: "sword", unique: true }, { art: "boots" },
];
const ending = ref<Ending>("win");
</script>

<template>
  <Group id="exile-fight" title="One fight, two endings">
    <Segments v-model="ending" :options="ENDINGS" label="How the fight ends" />
    <div class="scene">
      <div class="fight" :class="ending" aria-hidden="true">
        <span v-for="piece in GEAR" :key="piece.art" class="piece" :class="{ unique: piece.unique }"><ExtraArt :name="piece.art" :size="36" /></span>
        <span class="exile"><ExtraArt :name="ending === 'win' ? 'exiles' : 'portal'" :size="84" /></span>
      </div>
      <div class="words" aria-live="polite">
        <h3>{{ ending === "win" ? "All of it drops" : "It leaves, with all of it" }}</h3>
        <p>
          {{
            ending === "win"
              ? "A full set of gear, with every unique it fought with."
              : "Die once and it steps through a portal. No second try."
          }}
        </p>
        <p v-if="ending === 'win'" class="key" aria-hidden="true"><span class="unique"><i />Unique</span><span><i />Other gear</span></p>
      </div>
    </div>
  </Group>
</template>

<style scoped>
.scene {
  display: grid;
  gap: var(--s4) var(--s5);
  align-items: center;
  margin: 14px 0 var(--s2);
}

.fight {
  position: relative;
  display: grid;
  grid-template-columns: 64px 64px;
  gap: var(--s3);
  justify-content: space-between;
  padding: var(--s3) 28px;
  border: 1px solid var(--grain);
  border-radius: var(--radius);
  background: var(--wood-0);
}

.piece {
  display: grid;
  place-items: center;
  height: 64px;
  border: 1.5px solid currentColor;
  border-radius: var(--radius);
  background: color-mix(in srgb, currentColor 14%, transparent);
  color: var(--text-2);
}

.unique {
  color: var(--rarity-unique);
}

.lose .piece {
  border: 1px dashed var(--grain-strong);
  background: none;
  color: var(--grain-strong);
}

.exile {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  width: 132px;
  height: 132px;
  margin: auto;
  border: 1px solid var(--grain-strong);
  border-radius: 50%;
  background: var(--wood-3);
  color: var(--text-3);
}

.lose .exile {
  border-color: var(--mechanic);
  background: color-mix(in srgb, var(--mechanic) 15%, transparent);
  color: var(--mechanic);
}

h3 {
  margin: 0;
  font-size: var(--text-xl);
  font-weight: 600;
}

p {
  margin: var(--s1) 0 0;
  color: var(--text-2);
}

.key {
  display: flex;
  gap: var(--s4);
  margin-top: var(--s3);
  font-size: var(--text-sm);
}

.key span {
  display: flex;
  gap: var(--s2);
  align-items: center;
}

.key i {
  width: 14px;
  height: 14px;
  border: 1px solid currentColor;
  border-radius: 3px;
  background: color-mix(in srgb, currentColor 30%, transparent);
}

@container mechanic (min-width: 640px) {
  .scene {
    grid-template-columns: minmax(0, 56fr) minmax(0, 44fr);
  }
}
</style>
