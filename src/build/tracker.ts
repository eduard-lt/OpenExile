// The build tracker's saved list and what to show for a character level. Pure functions;
// BuildPage.vue keeps the list in localStorage.
import {
  appliesAt,
  comesLater,
  MAX_LEVEL,
  parseBuild,
  type Build,
  type Passive,
  type Skill,
  type Slot,
  type Support,
} from "./build-file.ts";

export const STORE = "openexile.builds.v1";

/** Most builds kept. Each is a few hundred kB at most; localStorage holds about 5 MB. */
export const MAX_BUILDS = 12;

export interface SavedBuild {
  id: string;
  /** The .build file as given, so a later version of the app can read it again. */
  file: string;
  fileName: string;
  /** Guide page on Mobalytics, Maxroll or poe.ninja, typed by the player. May be empty. */
  guide: string;
  addedAt: number;
  level: number;
  /** Keys of the parts the player ticked: "skill:2", "support:2:0", "slot:5". */
  done: string[];
}

export interface Library {
  builds: SavedBuild[];
  current: string;
}

export function emptyLibrary(): Library {
  return { builds: [], current: "" };
}

/** Reads the saved list; drops entries that no longer read as builds. */
export function loadLibrary(json: string | null): Library {
  try {
    const raw = JSON.parse(json ?? "null") as Partial<Library> | null;
    const builds = (Array.isArray(raw?.builds) ? raw!.builds : []).filter((b): b is SavedBuild => {
      if (!b || typeof b.id !== "string" || typeof b.file !== "string") return false;
      try {
        parseBuild(b.file);
        return true;
      } catch {
        return false;
      }
    });
    const tidy = builds.map((b) => ({
      id: b.id,
      file: b.file,
      fileName: typeof b.fileName === "string" ? b.fileName : "",
      guide: typeof b.guide === "string" && !checkGuideLink(b.guide).error ? b.guide : "",
      addedAt: typeof b.addedAt === "number" ? b.addedAt : 0,
      level: clampLevel(b.level),
      done: Array.isArray(b.done) ? b.done.filter((k) => typeof k === "string") : [],
    }));
    const current = tidy.some((b) => b.id === raw?.current) ? raw!.current! : (tidy[0]?.id ?? "");
    return { builds: tidy, current };
  } catch {
    return emptyLibrary();
  }
}

export function clampLevel(value: unknown): number {
  const n = typeof value === "number" && Number.isFinite(value) ? Math.round(value) : 1;
  return Math.min(MAX_LEVEL, Math.max(1, n));
}

/**
 * Adds a build file to the list. The same file again replaces the old copy but keeps the
 * player's level and ticks. Throws with a sentence for the player when the file is not a build.
 */
export function addBuild(library: Library, file: string, fileName: string, now: number, id: string): Library {
  parseBuild(file);
  const same = library.builds.find((b) => b.file === file);
  if (same) return { ...library, current: same.id };
  if (library.builds.length >= MAX_BUILDS) {
    throw new Error(`You can keep ${MAX_BUILDS} builds. Remove one first.`);
  }
  const entry: SavedBuild = { id, file, fileName, guide: "", addedAt: now, level: 1, done: [] };
  return { builds: [...library.builds, entry], current: id };
}

export function removeBuild(library: Library, id: string): Library {
  const builds = library.builds.filter((b) => b.id !== id);
  const current = library.current === id ? (builds[0]?.id ?? "") : library.current;
  return { builds, current };
}

export function updateBuild(library: Library, id: string, change: Partial<SavedBuild>): Library {
  return {
    ...library,
    builds: library.builds.map((b) => (b.id === id ? { ...b, ...change, id: b.id, file: b.file } : b)),
  };
}

export function toggleDone(entry: SavedBuild, key: string): string[] {
  return entry.done.includes(key) ? entry.done.filter((k) => k !== key) : [...entry.done, key];
}

// ---- Guide links ------------------------------------------------------------------------

/** Sites whose guide pages can be stored with a build and opened in the browser. */
export const GUIDE_HOSTS = ["mobalytics.gg", "maxroll.gg", "poe.ninja"];

/** Checks a guide link. Mirrors `check_guide_link` in src-tauri/src/build_planner.rs. */
export function checkGuideLink(input: string): { url: string; error: string } {
  const url = input.trim();
  if (!url) return { url: "", error: "" };
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { url, error: "That is not a link." };
  }
  if (parsed.protocol !== "https:") return { url, error: "Guide links start with https://." };
  if (parsed.username || parsed.password) return { url, error: "That link hides where it goes." };
  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
  if (!GUIDE_HOSTS.includes(host)) {
    return { url, error: `Only guide pages on ${GUIDE_HOSTS.join(", ")} can be linked.` };
  }
  if (url.length > 2048) return { url, error: "That link is too long." };
  return { url, error: "" };
}

/** "Mobalytics", "Maxroll" or "poe.ninja" for a stored guide link. */
export function guideSite(url: string): string {
  const host = (() => {
    try {
      return new URL(url).hostname.replace(/^www\./, "");
    } catch {
      return "";
    }
  })();
  if (host === "mobalytics.gg") return "Mobalytics";
  if (host === "maxroll.gg") return "Maxroll";
  return host;
}

// ---- What to do at a level --------------------------------------------------------------

export interface SkillRow {
  key: string;
  skill: Skill;
  supports: { key: string; support: Support }[];
  /** Supports meant for a later level, shown dimmed. */
  laterSupports: { key: string; support: Support }[];
}

export interface SlotRow {
  key: string;
  slot: Slot;
}

export interface LevelView {
  level: number;
  skills: SkillRow[];
  /** Skills that start above this level, soonest first. */
  laterSkills: SkillRow[];
  /** Skills the guide drops before this level. */
  droppedSkills: SkillRow[];
  passives: Passive[];
  /** Passive points the guide adds at the next levels, by level. */
  nextPassives: { level: number; count: number }[];
  slots: SlotRow[];
  laterSlots: SlotRow[];
  /** Passive points marked for one weapon set only. */
  weaponSetPassives: number;
}

function skillRow(skill: Skill, i: number, level: number): SkillRow {
  const supports = skill.supports.map((support, j) => ({ key: `support:${i}:${j}`, support }));
  return {
    key: `skill:${i}`,
    skill,
    supports: supports.filter((s) => appliesAt(s.support.levels, level)),
    laterSupports: supports.filter((s) => comesLater(s.support.levels, level)),
  };
}

const from = (levels: { from: number } | null) => levels?.from ?? 0;

export function viewAt(build: Build, level: number): LevelView {
  const rows = build.skills.map((skill, i) => skillRow(skill, i, level));
  const passives = build.passives.filter((p) => appliesAt(p.levels, level));
  const next = new Map<number, number>();
  for (const p of build.passives) {
    if (p.levels && p.levels.from > level && p.levels.from <= level + 5) {
      next.set(p.levels.from, (next.get(p.levels.from) ?? 0) + 1);
    }
  }
  const slots = build.slots.map((slot, i) => ({ key: `slot:${i}`, slot }));
  return {
    level,
    skills: rows.filter((r) => appliesAt(r.skill.levels, level)),
    laterSkills: rows
      .filter((r) => comesLater(r.skill.levels, level))
      .sort((a, b) => from(a.skill.levels) - from(b.skill.levels)),
    droppedSkills: rows.filter((r) => !!r.skill.levels && r.skill.levels.to < level),
    passives,
    nextPassives: [...next.entries()].sort((a, b) => a[0] - b[0]).map(([lvl, count]) => ({ level: lvl, count })),
    slots: slots.filter((s) => appliesAt(s.slot.levels, level)),
    laterSlots: slots
      .filter((s) => comesLater(s.slot.levels, level))
      .sort((a, b) => from(a.slot.levels) - from(b.slot.levels)),
    weaponSetPassives: passives.filter((p) => p.weaponSet > 0).length,
  };
}

/** Ticked parts out of the parts shown for this level. */
export function progress(view: LevelView, done: string[]): { done: number; total: number } {
  const keys = [
    ...view.skills.flatMap((r) => [r.key, ...r.supports.map((s) => s.key)]),
    ...view.slots.map((s) => s.key),
  ];
  const ticked = new Set(done);
  return { done: keys.filter((k) => ticked.has(k)).length, total: keys.length };
}

/** Level range as text: "Level 12–40", "From level 20", or "" when the guide gives none. */
export function levelText(levels: { from: number; to: number } | null): string {
  if (!levels) return "";
  if (levels.to >= MAX_LEVEL) return levels.from <= 1 ? "" : `From level ${levels.from}`;
  if (levels.from === levels.to) return `Level ${levels.from}`;
  return `Level ${levels.from}–${levels.to}`;
}
