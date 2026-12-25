<script setup lang="ts">
// The unique Strongboxes: what is special about each, and the one thing to do.
import Group from "../../ui/Group.vue";
import { NAMED_BOXES } from "./boards.ts";
import ExtraArt from "./ExtraArt.vue";
</script>

<template>
  <Group id="named-boxes" title="Boxes with a name">
    <ul>
      <li v-for="box in NAMED_BOXES" :key="box.name">
        <ExtraArt :name="box.art" :size="44" />
        <div>
          <strong>{{ box.name }}</strong>
          <span>{{ box.gives }}</span>
          <em>{{ box.todo }}</em>
        </div>
      </li>
    </ul>
  </Group>
</template>

<style scoped>
ul {
  display: grid;
  gap: var(--s2);
  margin: 0 0 var(--s2);
  padding: 0;
  list-style: none;
}

li {
  display: flex;
  gap: 14px;
  align-items: center;
  padding: 10px var(--s3);
  border-radius: var(--radius);
  background: var(--wood-3);
}

svg,
strong {
  color: var(--rarity-unique);
}

div {
  display: flex;
  flex: 1;
  flex-direction: column;
}

strong {
  font-weight: 600;
}

span,
em {
  font-size: var(--text-sm);
}

span {
  color: var(--text-2);
}

em {
  margin-top: var(--s1);
  font-style: normal;
  font-weight: 600;
}

@container mechanic (min-width: 640px) {
  ul {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px;
  }

  li {
    flex-direction: column;
    gap: var(--s2);
    align-items: stretch;
    padding: var(--s3);
  }

  em {
    margin-top: auto;
    padding-top: var(--s3);
  }
}
</style>
