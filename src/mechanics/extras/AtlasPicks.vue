<script setup lang="ts">
// The Atlas passives that change a map extra most, with what they do in a few words.
import Group from "../../ui/Group.vue";
import { ATLAS, type ExtraId } from "./boards.ts";
import ExtraArt from "./ExtraArt.vue";

defineProps<{ id: ExtraId }>();
</script>

<template>
  <Group id="extra-atlas" title="On your Atlas">
    <template #help>The picks that change it most.</template>
    <ul>
      <li v-for="pick in ATLAS[id]" :key="pick.name">
        <span class="ground"><ExtraArt :name="pick.art" /></span>
        <div>
          <strong>{{ pick.name }}</strong>
          <p>{{ pick.choose ? "Choose: " : "" }}{{ pick.gives }}</p>
          <small v-if="pick.level">From level {{ pick.level }} areas</small>
        </div>
      </li>
    </ul>
  </Group>
</template>

<style scoped>
ul {
  display: grid;
  gap: 10px;
  margin: 0 0 var(--s2);
  padding: 0;
  list-style: none;
}

li {
  display: grid;
  grid-template-columns: 38px minmax(0, 1fr);
  gap: 10px;
  padding: 10px;
  border-radius: var(--radius);
  background: var(--wood-3);
}

.ground {
  display: grid;
  place-items: center;
  height: 38px;
  border-radius: var(--radius);
  background: color-mix(in srgb, var(--mechanic) 13%, transparent);
  color: var(--mechanic);
}

strong {
  font-weight: 600;
}

p,
small {
  display: block;
  margin: 0;
  color: var(--text-2);
  font-size: var(--text-sm);
}

small {
  margin-top: var(--s1);
  font-size: var(--text-xs);
}

@container mechanic (min-width: 640px) {
  ul {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
