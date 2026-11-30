// Saved searches. Same shape as `Preset` in src-tauri/src/settings.rs.

export type Choice = "want" | "avoid";

export interface Preset {
  name: string;
  /** Which builder made it, such as "waystones". */
  item: string;
  choices: Record<string, Choice>;
  wantAll: boolean;
  /** Vendor builder: lowest accepted value per stat. */
  minimums?: Record<string, number>;
  /** The finished search text, for use without the builder. */
  search: string;
}

/** Adds the preset, replacing one with the same name for the same item. */
export function savePreset(presets: Preset[], preset: Preset): Preset[] {
  const same = (other: Preset) =>
    other.item === preset.item && other.name.toLowerCase() === preset.name.toLowerCase();
  const index = presets.findIndex(same);
  if (index === -1) return [...presets, preset];
  return presets.map((other, i) => (i === index ? preset : other));
}

export function deletePreset(presets: Preset[], preset: Preset): Preset[] {
  return presets.filter((other) => other !== preset);
}

/**
 * Choices for modifiers this version still knows. After a game update a modifier can be
 * gone; `dropped` counts those so the page can say so.
 */
export function knownChoices(
  preset: Preset,
  modIds: string[],
): { choices: Record<string, Choice>; dropped: number } {
  const known = new Set(modIds);
  const entries = Object.entries(preset.choices);
  const kept = entries.filter(([id]) => known.has(id));
  return { choices: Object.fromEntries(kept), dropped: entries.length - kept.length };
}
