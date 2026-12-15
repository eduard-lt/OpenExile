// Stash tab scroll and scroll click settings. Mirrors `Scroll` and `check` in
// src-tauri/src/settings.rs and src-tauri/src/scroll.rs.

export type HeldKey = "Ctrl" | "Shift" | "Alt";

export const heldKeys: HeldKey[] = ["Ctrl", "Shift", "Alt"];

export interface Scroll {
  stashTabs: boolean;
  stashTabsKey: HeldKey;
  scrollClick: boolean;
  scrollClickKey: HeldKey;
}

/** Why these settings cannot be saved, or null when they can. */
export function scrollProblem(scroll: Scroll): string | null {
  if (scroll.stashTabs && scroll.scrollClick && scroll.stashTabsKey === scroll.scrollClickKey) {
    return "Stash tab scroll and scroll click need different keys.";
  }
  return null;
}

/**
 * Turning a feature on with a key the other feature already uses would be refused, so
 * pick a free key for it instead.
 */
export function withFeature(scroll: Scroll, feature: "stashTabs" | "scrollClick", on: boolean): Scroll {
  const next = { ...scroll, [feature]: on };
  if (!scrollProblem(next)) return next;
  const otherKey = feature === "stashTabs" ? scroll.scrollClickKey : scroll.stashTabsKey;
  const free = heldKeys.find((key) => key !== otherKey)!;
  return feature === "stashTabs" ? { ...next, stashTabsKey: free } : { ...next, scrollClickKey: free };
}
