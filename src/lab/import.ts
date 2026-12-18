// Build lab, step 1: turning what the player gives us into something the engine can open.
//
// - A Path of Building code: opened as it is.
// - A share link (pobb.in, pob.codes, Maxroll's PoB links, poe2db): the app downloads the
//   code from the same address Path of Building itself uses (build_lab.rs).
// - A guide's Build Planner file (.build, from the Build tracker): the passives and gems that
//   apply at a level, sent to the engine, which places them on the tree (bridge.lua
//   `from_planner`). Items in those files are only unique names, so gear is not imported.
import { appliesAt, MAX_LEVEL, type Build } from "../build/build-file.ts";

export interface PlannerRequest {
  name: string;
  ascendancy: string;
  level: number;
  passives: { id: string; weaponSet?: number }[];
  skills: { id: string; supports: string[] }[];
}

/** The engine request for a guide at one character level. */
export function plannerRequest(build: Build, level: number): PlannerRequest {
  return {
    name: build.name,
    ascendancy: build.ascendancy,
    level,
    passives: build.passives
      .filter((p) => appliesAt(p.levels, level))
      .map((p) => (p.weaponSet ? { id: p.id, weaponSet: p.weaponSet } : { id: p.id })),
    skills: build.skills
      .filter((s) => appliesAt(s.levels, level))
      .map((s) => ({ id: s.id, supports: s.supports.filter((x) => appliesAt(x.levels, level)).map((x) => x.id) })),
  };
}

/**
 * Levels typed as "30, 60, 90" -> [30, 60, 90]: sorted, no repeats, 1 to 100, at most 10.
 * An empty field means the guide's endgame tree only.
 */
export function parseLevels(text: string): { levels: number[]; error: string } {
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) return { levels: [MAX_LEVEL], error: "" };
  const levels = new Set<number>();
  for (const part of parts) {
    const n = Number(part);
    if (!Number.isInteger(n) || n < 1 || n > MAX_LEVEL) return { levels: [], error: `"${part}" is not a level from 1 to 100.` };
    levels.add(n);
  }
  if (levels.size > 10) return { levels: [], error: "Pick at most 10 levels." };
  return { levels: [...levels].sort((a, b) => a - b), error: "" };
}

/** What a pasted text looks like, so the page can say what it will do with it. */
export function inputKind(text: string): "empty" | "link" | "code" {
  const t = text.trim();
  if (!t) return "empty";
  if (/^https?:\/\//i.test(t)) return "link";
  return "code";
}
