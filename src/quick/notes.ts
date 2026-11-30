// Notes the player can show over the game. Mirrors `Note` in src-tauri/src/settings.rs.

export interface Note {
  name: string;
  text: string;
}

/** Keeps the in-game note pointing at the same note after one is deleted. */
export function shownAfterDelete(shown: number, deleted: number, count: number): number {
  const left = count - 1;
  if (left <= 0) return 0;
  if (deleted < shown) return shown - 1;
  return Math.min(shown, left - 1);
}

/** Keeps the in-game note pointing at the same note after two notes swap places. */
export function shownAfterMove(shown: number, from: number, to: number): number {
  if (shown === from) return to;
  if (shown === to) return from;
  return shown;
}

/** "Note 3" style name that is not taken yet. */
export function newNoteName(notes: readonly Note[]): string {
  const taken = new Set(notes.map((note) => note.name.trim().toLowerCase()));
  let number = notes.length + 1;
  while (taken.has(`note ${number}`)) number += 1;
  return `Note ${number}`;
}
