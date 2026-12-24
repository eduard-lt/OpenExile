// Pages the player pinned, so they stay in the left rail when their list is closed. Shared by
// every pin button and the rail, and kept for the next start.
import { ref } from "vue";

const store = "openexile.nav.pinned.v1";

/** Reads a saved list of ids; anything broken counts as empty. */
export function parseIds(saved: string | null): string[] {
  try {
    const value: unknown = JSON.parse(saved ?? "[]");
    return Array.isArray(value) ? [...new Set(value.filter((id) => typeof id === "string"))] : [];
  } catch {
    return [];
  }
}

export function readIds(key: string): string[] {
  try {
    return parseIds(localStorage.getItem(key));
  } catch {
    return [];
  }
}

export function saveIds(key: string, ids: Iterable<string>) {
  try {
    localStorage.setItem(key, JSON.stringify([...ids]));
  } catch {
    // Storage full or blocked: the choice still holds until the app closes.
  }
}

/** The list with this id added, or without it if it was there. */
export function toggled(ids: string[], id: string): string[] {
  return ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id];
}

const pinned = ref(readIds(store));

export function isPinned(id: string) {
  return pinned.value.includes(id);
}

export function togglePin(id: string) {
  pinned.value = toggled(pinned.value, id);
  saveIds(store, pinned.value);
}
