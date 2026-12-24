import { ref } from "vue";
import type { BuildTrait } from "./runes.ts";

/** What the player ticked in the rune picker, kept while they look at other pages. */
export const build = ref<BuildTrait[]>([]);
