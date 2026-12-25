import { ref } from "vue";
import { readCuts, REROLL, type Purse } from "./spend.ts";

/** What the player typed, kept while the app is open. `reading` is the last Favours reading taken over. */
export const purse = ref<Purse & { reading: string }>({
  tribute: 0, cost: null, want: true, rerolls: 1, rerollCost: REROLL, reading: "", ...readCuts(),
});
