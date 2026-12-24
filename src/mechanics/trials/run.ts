import { ref } from "vue";

// Where the player is in a run, kept while the app is open so they can look at other pages.
// Nothing is read from the game: they click what they see.

/** Trial of Chaos: the penalties on offer, and the ones taken so far, in order. */
export const penaltyOffer = ref<string[]>([]);
export const taken = ref<string[]>([]);

/** Trial of the Sekhemas: the afflictions on the next rooms, the boons held, and how far. */
export const afflictionOffer = ref<string[]>([]);
export const boons = ref<string[]>([]);
export const late = ref(false);
