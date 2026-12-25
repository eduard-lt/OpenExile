import { ref } from "vue";
import type { LevelId } from "./wombs.ts";

/** What the player picked, kept while they look at other pages. */
export const picked = ref({ womb: "lavish", goal: "catalysts", level: "high" as LevelId });
