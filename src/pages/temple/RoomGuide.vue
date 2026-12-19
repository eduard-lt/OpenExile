<script setup lang="ts">
// Every room family by wing: the name on its card, what it does, what it may be placed
// next to, and what raises its tier. Read straight from rules.ts, so it always matches
// what the planner uses.
import { ROMAN, ROOMS, WINGS, joinsText, upgradeText } from "../../temple/rules.ts";
import RoomIcon from "./RoomIcon.vue";

const wings = WINGS.map((wing) => ({ ...wing, rooms: ROOMS.filter((room) => room.wing === wing.id) }));
</script>

<template>
  <div class="rooms">
    <section v-for="wing in wings" :key="wing.id" class="wing" :class="`wing-${wing.id}`">
      <h3><span class="swatch" aria-hidden="true" />{{ wing.name }}</h3>
      <div v-for="room in wing.rooms" :key="room.id" class="room">
        <p class="title">
          <RoomIcon :room="room.id" :size="15" class="icon" />
          <strong>{{ room.tiers[0] }}</strong>
          <span v-if="room.tiers[0] !== room.family" class="faint">{{ room.family }}</span>
          <span v-if="room.limit" class="tag">only {{ room.limit }}</span>
          <span v-if="room.needsPower" class="tag">needs power</span>
          <span v-if="room.restricted" class="tag">after an Architect kill</span>
        </p>
        <p class="does">{{ room.effect }}.</p>
        <dl>
          <dt>Joins</dt>
          <dd>{{ joinsText(room) }}</dd>
          <dt>Tiers</dt>
          <dd>{{ upgradeText(room) }}</dd>
          <template v-if="room.tiers.length > 1">
            <dt>Names</dt>
            <dd>
              <ol class="ladder">
                <li v-for="(name, k) in room.tiers" :key="name">
                  <span class="roman">{{ ROMAN[k] }}</span> {{ name }}
                </li>
              </ol>
            </dd>
          </template>
        </dl>
      </div>
    </section>
  </div>
</template>

<style scoped>
.rooms {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: var(--s4);
}
.wing {
  --wing: var(--text-3);
  display: grid;
  gap: var(--s2);
  align-content: start;
}
h3 {
  display: flex;
  align-items: center;
  gap: var(--s2);
  margin: 0;
  font-size: var(--text-sm);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--text-2);
}
.swatch {
  width: 10px;
  height: 10px;
  border-radius: 2px;
  transform: rotate(45deg);
  background: var(--wing);
}
.room {
  padding: var(--s2) var(--s3);
  border-left: 3px solid var(--wing);
  border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
  background: var(--wood-1);
  font-size: var(--text-sm);
}
.title {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--s1) var(--s2);
  margin: 0;
}
.icon {
  align-self: center;
  color: var(--wing);
}
.ladder {
  margin: 0;
  padding: 0;
  list-style: none;
  color: var(--text-2);
}
.roman {
  display: inline-block;
  min-width: 22px;
  font-family: Georgia, "Times New Roman", serif;
  font-size: var(--text-xs);
  font-weight: 700;
  color: var(--text-3);
}
.does {
  margin: 2px 0 var(--s1);
  color: var(--text-2);
}
.tag {
  padding: 0 var(--s1);
  border: 1px solid var(--grain-strong);
  border-radius: 3px;
  font-size: var(--text-xs);
  color: var(--text-2);
}
.faint {
  color: var(--text-3);
}
dl {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 2px var(--s2);
  margin: 0;
}
dt {
  color: var(--text-3);
  font-size: var(--text-xs);
  font-weight: 600;
  padding-top: 1px;
}
dd {
  margin: 0;
}
.wing-barracks {
  --wing: var(--wing-barracks);
}
.wing-forge {
  --wing: var(--wing-forge);
}
.wing-flesh {
  --wing: var(--wing-flesh);
}
.wing-arcane {
  --wing: var(--wing-arcane);
}
.wing-power {
  --wing: var(--wing-power);
}
.wing-special {
  --wing: var(--wing-special);
}
</style>
