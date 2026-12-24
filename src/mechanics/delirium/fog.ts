// The fog bank a Grand Mirror leaves on the Atlas: how Delirious it is, after which map, and
// what to do with it now. The player types what the game shows; nothing is read from it.

/** Where the readings are kept on the PC. */
export const STORE = "openexile.delirium.fog.v1";
export const START = 10;
export const FULL = 100;
export const CAP = 200;

/** How Delirious the bank was at the start and after each map, oldest first. */
export type Readings = number[];

export const clamp = (percent: number) => Math.min(CAP, Math.max(0, Math.round(percent) || 0));
export const now = (readings: Readings) => readings[readings.length - 1] ?? START;
export const mapsDone = (readings: Readings) => Math.max(0, readings.length - 1);

/** Fog only thickens, so a lower number is a typing slip and is not taken. */
export function log(readings: Readings, percent: number): Readings {
  const value = clamp(percent);
  return value > now(readings) ? [...readings, value] : readings;
}

/** About how many maps like the last ones until `target`; unknown before the first map. */
export function mapsTo(readings: Readings, target: number): number | undefined {
  const left = target - now(readings);
  if (left <= 0) return 0;
  const gain = (now(readings) - (readings[0] ?? START)) / mapsDone(readings);
  return gain > 0 ? Math.ceil(left / gain) : undefined;
}

export interface Advice {
  stage: "raise" | "open" | "full";
  title: string;
  text: string;
}

export function advice(percent: number): Advice {
  if (percent >= CAP) return { stage: "full", title: "Now use your best Waystones", text: "It can't get thicker. This is where the loot is." };
  if (percent >= FULL) return { stage: "open", title: "A Simulacrum is open. Keep going", text: "Loot still grows up to 200%, so hold back your best Waystones." };
  return { stage: "raise", title: "Raise it with cheap maps", text: "Every Rare and Unique you kill thickens the whole bank." };
}

/** What was saved, or a fresh bank when it makes no sense. */
export function restore(saved: string | null): Readings {
  try {
    const found: unknown = JSON.parse(saved ?? "");
    if (Array.isArray(found) && found.length && found.every((n) => typeof n === "number" && n >= 0 && n <= CAP)) return found;
  } catch {
    // Nothing saved yet.
  }
  return [START];
}
