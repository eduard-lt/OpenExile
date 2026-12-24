import { ref } from "vue";
import { preset, type Plan, type TabletId } from "./plan.ts";

/** The map being planned and the mechanic farmed, kept while the player looks at other pages. */
export const plan = ref<Plan>({ ...preset("climb", "breach"), city: false, doryani: false });
export const farm = ref<TabletId>("breach");
