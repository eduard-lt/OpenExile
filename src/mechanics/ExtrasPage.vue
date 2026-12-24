<script setup lang="ts">
// The six map extras: Essences, Azmeri Spirits, Strongboxes, Shrines, Rogue Exiles and Summoning
// Circles, each in the frame every mechanic shares. Designed in Penpot (design/penpot/extras.mjs).
// Nothing here reads the game or sends anything to it.
import { computed } from "vue";
import Group from "../ui/Group.vue";
import MechanicPage from "./MechanicPage.vue";
import PicturePath from "./PicturePath.vue";
import AtlasPicks from "./extras/AtlasPicks.vue";
import { BOX_LANES, SHRINE_LANES, type ExtraId } from "./extras/boards.ts";
import BoxSpending from "./extras/BoxSpending.vue";
import ChasePicture from "./extras/ChasePicture.vue";
import CirclePicture from "./extras/CirclePicture.vue";
import EssenceAdvice from "./extras/EssenceAdvice.vue";
import EssenceFinder from "./extras/EssenceFinder.vue";
import ExilePicture from "./extras/ExilePicture.vue";
import KindBoard from "./extras/KindBoard.vue";
import NamedBoxes from "./extras/NamedBoxes.vue";
import SpiritKinds from "./extras/SpiritKinds.vue";
import { mechanic } from "./list.ts";

const props = defineProps<{ id: ExtraId }>();
const emit = defineEmits<{ navigate: [page: string] }>();
const path = computed(() => mechanic(props.id)!.picture);
</script>

<template>
  <MechanicPage :id="id" @navigate="emit('navigate', $event)">
    <template #picture>
      <ChasePicture v-if="id === 'azmeri'" />
      <ExilePicture v-else-if="id === 'exiles'" />
      <CirclePicture v-else-if="id === 'circles'" />
      <PicturePath v-else-if="path" :stops="path" />
    </template>
    <template #tool>
      <template v-if="id === 'essences'">
        <EssenceAdvice />
        <EssenceFinder />
      </template>
      <SpiritKinds v-else-if="id === 'azmeri'" />
      <template v-else-if="id === 'strongboxes'">
        <Group id="boxes" title="Which box is it?"><KindBoard id="boxes" :lanes="BOX_LANES" :columns="[1, 2]" /></Group>
        <BoxSpending />
        <NamedBoxes />
      </template>
      <Group v-else-if="id === 'shrines'" id="shrines" title="Now or later?">
        <KindBoard id="shrines" :lanes="SHRINE_LANES" :columns="[1, 1, 1]" />
      </Group>
      <AtlasPicks :id="id" />
    </template>
  </MechanicPage>
</template>
