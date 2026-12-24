// The item on the bone picker's bench. It lasts while the app is open: the next item is
// another one.
import { ref } from "vue";
import { benchFor, type Bench } from "./bones.ts";

export const bench = ref<Bench>(benchFor("body"));
/** What pasting an item had to say: it can't take a bone, or could not be read. */
export const pasteNote = ref<{ text: string; warn: boolean; stop?: boolean }>();
