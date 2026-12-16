<script setup lang="ts">
import { computed } from "vue";
import { parseItem } from "./item-text.ts";

// A copied item laid out the way players read it: name in its rarity colour, then each
// block of the item. Template for the price check and item info overlays planned for 0.2.
// `compact` shows only the name and kind, as above a price check.
const props = defineProps<{ text: string; compact?: boolean }>();
const item = computed(() => parseItem(props.text));
</script>

<template>
  <article class="item" :class="item.rarity">
    <header class="title">
      <div v-for="(name, index) in item.names" :key="index" :class="index === 0 ? 'name' : 'base'">
        {{ name }}
      </div>
      <div class="kind">
        <template v-if="item.rarityText">{{ item.rarityText }}</template>
        <template v-if="item.rarityText && item.itemClass"> · </template>
        <template v-if="item.itemClass">{{ item.itemClass }}</template>
      </div>
    </header>
    <section v-for="(block, b) in compact ? [] : item.sections" :key="b" class="block">
      <div
        v-for="(line, l) in block"
        :key="l"
        class="line"
        :class="{ property: line.key, state: line.state, tagged: line.tag }"
      >
        <template v-if="line.key">
          <span class="key">{{ line.key }}</span> <span class="value">{{ line.value }}</span>
        </template>
        <template v-else>{{ line.text }}</template>
        <span v-if="line.tag" class="tag">{{ line.tag }}</span>
      </div>
    </section>
  </article>
</template>

<style scoped>
.item {
  --rarity: var(--rarity-normal);
  border: 1px solid var(--grain);
  border-radius: var(--radius);
  background: var(--wood-0);
  overflow: hidden;
}

.magic {
  --rarity: var(--rarity-magic);
}

.rare {
  --rarity: var(--rarity-rare);
}

.unique {
  --rarity: var(--rarity-unique);
}

.gem {
  --rarity: var(--rarity-gem);
}

.currency {
  --rarity: var(--rarity-currency);
}

.title {
  padding: var(--s2) var(--s3);
  border-bottom: 1px solid var(--grain);
  background: var(--wood-2);
  text-align: center;
}

.name {
  color: var(--rarity);
  font-size: var(--text-lg);
  font-weight: 700;
  line-height: 1.25;
}

.base {
  color: var(--rarity);
  font-weight: 600;
  opacity: 0.85;
}

.kind {
  margin-top: 2px;
  color: var(--text-3);
  font-size: var(--text-xs);
}

.block {
  padding: var(--s2) var(--s3);
  text-align: center;
}

.block + .block {
  border-top: 1px solid var(--grain);
}

.line {
  color: var(--rarity-magic);
  font-size: var(--text-sm);
  line-height: 1.45;
}

.property {
  color: var(--text);
}

.key {
  color: var(--text-3);
}

.state {
  color: var(--avoid);
  font-weight: 600;
}

.tag {
  margin-left: var(--s1);
  padding: 0 4px;
  border-radius: 3px;
  background: var(--wood-3);
  color: var(--text-2);
  font-size: 10px;
  font-weight: 600;
  text-transform: uppercase;
  vertical-align: 1px;
}
</style>
