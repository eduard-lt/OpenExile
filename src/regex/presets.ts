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

/** The builders in the order the preset list shows them, with their page names. */
export const presetGroups: { item: string; title: string }[] = [
  { item: "waystones", title: "Waystones" },
  { item: "tablets", title: "Tablets" },
  { item: "relics", title: "Relics" },
  { item: "campaign", title: "Campaign" },
  { item: "vendor", title: "Vendor" },
];

/**
 * Presets grouped by builder for the list over the game, names in alphabetical order.
 * Empty groups are left out. Presets of an unknown builder (say, from a newer version)
 * come last under their stored name, so nothing saved goes missing.
 */
export function groupPresets(presets: Preset[]): { title: string; presets: Preset[] }[] {
  const known = new Set(presetGroups.map((group) => group.item));
  const others = [...new Set(presets.map((p) => p.item).filter((item) => !known.has(item)))];
  const groups = [...presetGroups, ...others.map((item) => ({ item, title: item }))];
  const byName = (a: Preset, b: Preset) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
  return groups
    .map((group) => ({
      title: group.title,
      presets: presets.filter((p) => p.item === group.item).sort(byName),
    }))
    .filter((group) => group.presets.length > 0);
}
