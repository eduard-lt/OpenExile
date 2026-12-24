<script setup lang="ts">
// The army picker: tap what the enemy has, or choose the battle, and get four troops, why
// each, and where they stand. The answers come from army.ts.
import { computed } from "vue";
import Group from "../../ui/Group.vue";
import Icon from "../../ui/Icon.vue";
import Select from "../../ui/Select.vue";
import MechanicArt from "../MechanicArt.vue";
import {
  armies, battlesFor, enemyTypes, field, firstTarget, plan, stayHome, tipsFor, troopGlyph, typesIn,
  type Army, type EnemyType,
} from "./army.ts";
import { army, battleName, types, without } from "./choice.ts";

const battles = computed(() => battlesFor(army.value));
const battle = computed(() => battles.value.find(({ name }) => name === battleName.value));
const acts = computed(() => [...new Set(battles.value.map(({ act }) => act))]);

const result = computed(() => plan(types.value, army.value, battle.value, without.value));
const places = computed(() => field(result.value.picks));
const home = computed(() => battle.value && stayHome(battle.value));
const orders = computed(() => {
  const target = battle.value && firstTarget(battle.value);
  if (target) return `Kill ${target.name} first: ${target.why}`;
  return types.value.length ? "Run past their front, kill the back row" : "An all-round army. Tap an enemy to sharpen it.";
});

function setArmy(id: Army) {
  army.value = id;
  if (!battle.value) battleName.value = "";
}

function setBattle(name: string) {
  battleName.value = name;
  types.value = battle.value ? typesIn(battle.value) : [];
}

function toggle(id: EnemyType) {
  // From here on it is the player's own enemy, not the battle's.
  battleName.value = "";
  types.value = types.value.includes(id) ? types.value.filter((type) => type !== id) : [...types.value, id];
}
</script>

<template>
  <Group id="army-picker" title="Army picker">
    <template #help>Tap what the enemy has. You get four troops and where to stand them.</template>

    <div class="top">
      <div class="armies" role="group" aria-label="Your army">
        <button v-for="{ id, name } in armies" :key="id" type="button" :aria-pressed="army === id" @click="setArmy(id)">
          {{ name }}
        </button>
      </div>
      <Select
        :value="battleName"
        :aria-label="army === 'campaign' ? 'Battle' : 'Castle'"
        @change="setBattle(($event.target as HTMLSelectElement).value)"
      >
        <option value="">{{ army === "campaign" ? "Pick the battle" : "Pick the castle" }}</option>
        <template v-if="army === 'campaign'">
          <optgroup v-for="act in acts" :key="act" :label="`Act ${act}`">
            <option v-for="b in battles.filter((b) => b.act === act)" :key="b.name">{{ b.name }}</option>
          </optgroup>
        </template>
        <template v-else>
          <option v-for="b in battles" :key="b.name">{{ b.name }}</option>
        </template>
      </Select>
    </div>

    <div class="types" role="group" aria-label="What the enemy has">
      <button
        v-for="type in enemyTypes"
        :key="type.id"
        type="button"
        :title="type.hint"
        :aria-pressed="types.includes(type.id)"
        @click="toggle(type.id)"
      >
        <MechanicArt :name="type.glyph" :size="34" />{{ type.name }}
      </button>
    </div>

    <div class="answer" aria-live="polite">
      <div class="stand">
        <p class="orders"><strong>You</strong>{{ orders }}</p>
        <div v-for="[row, name] in [['front', 'Front'], ['back', 'Back']] as const" :key="row" class="row">
          <span>{{ name }}</span>
          <div v-for="({ troop }, i) in places[row]" :key="i" class="place">
            <MechanicArt :name="troopGlyph(troop)" :size="26" />{{ troop.name }}
          </div>
        </div>
        <p class="faint">Fewer columns? Leave out the outer ones.</p>
      </div>

      <ul class="bring" aria-label="Bring">
        <li v-for="{ troop, why, from } in result.picks" :key="troop.name">
          <MechanicArt :name="troopGlyph(troop)" :size="28" />
          <span class="words">
            <strong>{{ troop.name }}</strong>
            <span>{{ from === "outpost" ? "Outpost. " : "" }}{{ why.join(". ") }}</span>
          </span>
          <button
            type="button"
            title="I don't have it"
            :aria-label="`I don't have ${troop.name}`"
            @click="without = [...without, troop.name]"
          >
            <Icon name="close" />
          </button>
        </li>
      </ul>
    </div>

    <ul v-if="home || result.open.length" class="notes">
      <li v-if="home" class="home">
        <Icon name="warn" /><span>Leave {{ home.tag }} at home: double damage from {{ home.enemies.join(" and ") }}.</span>
      </li>
      <li v-for="tip in tipsFor(result.open)" :key="tip"><Icon name="info" /><span>{{ tip }}</span></li>
    </ul>

    <p v-if="without.length" class="left">
      <span>Left out: {{ without.join(", ") }}</span>
      <button type="button" class="btn btn-sm" @click="without = []">Bring back</button>
    </p>
  </Group>
</template>

<style scoped>
.top {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s2);
  justify-content: space-between;
}

.armies {
  display: flex;
  padding: 2px;
  border: 1px solid var(--grain-strong);
  border-radius: var(--radius-sm);
  background: var(--wood-0);
}

button {
  font: inherit;
  cursor: pointer;
}

.armies button {
  min-height: 28px;
  padding: 0 var(--s3);
  border: 0;
  border-radius: 4px;
  background: none;
  color: var(--text-2);
  font-size: var(--text-sm);
}

.armies button:hover {
  color: var(--text);
}

.armies button[aria-pressed="true"] {
  background: var(--label);
  color: var(--ink);
  font-weight: 600;
}

.types {
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 1fr));
  gap: var(--s2);
  margin-top: var(--s3);
}

.types button {
  display: grid;
  gap: 6px;
  align-content: center;
  justify-items: center;
  min-height: 78px;
  padding: var(--s2) 2px;
  border: 1px solid var(--grain-strong);
  border-radius: var(--radius-sm);
  background: var(--wood-3);
  color: var(--text);
  font-size: var(--text-xs);
}

.types :deep(svg) {
  color: var(--text-2);
}

.types button:hover {
  border-color: var(--text-3);
  background: var(--wood-4);
}

.types button[aria-pressed="true"] {
  border-color: var(--label-edge);
  background: var(--label);
  color: var(--ink);
  font-weight: 600;
}

.types button[aria-pressed="true"] :deep(svg) {
  color: var(--ink);
}

.answer {
  display: grid;
  grid-template-columns: minmax(0, 11fr) minmax(0, 10fr);
  gap: var(--s4) 20px;
  margin-top: 18px;
}

.stand {
  display: grid;
  gap: 6px;
  align-content: start;
}

p {
  margin: 0;
}

.orders {
  display: flex;
  gap: 10px;
  align-items: center;
  margin-bottom: var(--s1);
  padding: 5px;
  border: 1px dashed var(--grain-strong);
  border-radius: var(--radius-sm);
  background: var(--wood-0);
  font-size: var(--text-sm);
}

.orders strong {
  flex: none;
  padding: 2px var(--s2);
  border-radius: 4px;
  background: var(--label);
  color: var(--ink);
  font-size: var(--text-xs);
  font-weight: 600;
}

.row {
  display: grid;
  grid-template-columns: 38px repeat(4, minmax(0, 1fr));
  gap: 6px;
  align-items: center;
}

.row > span {
  color: var(--text-2);
  font-size: var(--text-xs);
  font-weight: 600;
}

.place {
  display: grid;
  gap: 2px;
  align-content: start;
  justify-items: center;
  height: 100%;
  min-height: 70px;
  padding: 7px 3px 5px;
  border-radius: var(--radius-sm);
  background: color-mix(in srgb, var(--mechanic) 16%, transparent);
  font-size: var(--text-xs);
  line-height: 1.2;
  text-align: center;
}

.place :deep(svg),
.bring li > :deep(svg) {
  color: var(--mechanic);
}

.faint {
  color: var(--text-3);
  font-size: var(--text-xs);
}

.bring {
  display: grid;
  gap: 6px;
  align-content: start;
  margin: 0;
  padding: 0;
  list-style: none;
}

.bring li {
  display: grid;
  grid-template-columns: 28px 1fr 28px;
  gap: var(--s3);
  align-items: center;
  min-height: 56px;
  padding: 6px 10px;
  border-radius: var(--radius-sm);
  background: var(--wood-3);
}

.words {
  display: grid;
  gap: 2px;
}

.words strong {
  font-weight: 600;
}

.words span {
  color: var(--text-2);
  font-size: var(--text-xs);
}

.bring button {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: var(--wood-4);
  color: var(--text-2);
}

.bring button:hover {
  color: var(--text);
}

.notes {
  display: grid;
  gap: 6px;
  margin: var(--s3) 0 0;
  padding: 0;
  font-size: var(--text-sm);
  list-style: none;
}

.notes li {
  display: flex;
  gap: 10px;
  align-items: flex-start;
}

.notes :deep(svg) {
  flex: none;
  margin-top: 1px;
  color: var(--text-3);
}

.notes .home :deep(svg) {
  color: var(--warn);
}

.left {
  display: flex;
  gap: var(--s3);
  align-items: center;
  justify-content: space-between;
  margin-top: var(--s3);
  color: var(--text-2);
  font-size: var(--text-sm);
}

.left button {
  flex: none;
}

@container mechanic (max-width: 719px) {
  .types {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }

  .answer {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
