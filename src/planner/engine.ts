// Skill tree planner, step 1: what the Path of Building engine sends back, and how the
// Skill tree page words it. Mirrors src-tauri/src/pob.rs and src-tauri/pob/bridge.lua.

export interface PobStatus {
  installed: string | null;
  latest: string | null;
  updateAvailable: boolean;
  runtimeReady: boolean;
  busy: boolean;
  autoUpdate: boolean;
  lastError: string | null;
  folder: string;
}

export interface PobProgress {
  stage: "manifest" | "copy" | "download" | "test" | "done";
  done: number;
  total: number;
  bytes: number;
}

/** A build as the engine reports it (bridge.lua `info`). */
export interface BuildInfo {
  version: string;
  treeVersion?: string;
  class?: string;
  ascendancy?: string;
  level?: number;
  pointsUsed?: number;
  ascendancyPointsUsed?: number;
  nodes: number[];
  stats: Record<string, number>;
  /** Added by the app: how long the request took. */
  ms?: number;
}

export interface ClassInfo {
  name: string;
  ascendancies: { id: string; name: string }[];
}

/** One line under the progress bar. */
export function progressText(p: PobProgress | null): string {
  if (!p) return "";
  const mb = (p.bytes / 1_000_000).toFixed(1);
  switch (p.stage) {
    case "manifest":
      return "Reading Path of Building's file list…";
    case "copy":
      return `Keeping unchanged files: ${p.done.toLocaleString("en")} of ${p.total.toLocaleString("en")}`;
    case "download":
      return p.total === 0
        ? "Nothing new to download."
        : `Downloading: ${p.done.toLocaleString("en")} of ${p.total.toLocaleString("en")} files (${mb} MB)`;
    case "test":
      return "Testing the new copy: starting Path of Building and calculating a blank build…";
    case "done":
      return "Done.";
  }
}

/** 0 to 1 for the progress bar, or null while there is no count to show. */
export function progressShare(p: PobProgress | null): number | null {
  if (!p || p.total === 0) return null;
  if (p.stage === "done") return 1;
  if (p.stage === "test") return 1;
  return Math.min(1, p.done / p.total);
}

const STAT_ROWS: { key: string; label: string; kind: "int" | "pct" | "dps" }[] = [
  { key: "Life", label: "Life", kind: "int" },
  { key: "EnergyShield", label: "Energy shield", kind: "int" },
  { key: "Mana", label: "Mana", kind: "int" },
  { key: "Spirit", label: "Spirit", kind: "int" },
  { key: "Armour", label: "Armour", kind: "int" },
  { key: "Evasion", label: "Evasion", kind: "int" },
  { key: "FireResist", label: "Fire resistance", kind: "pct" },
  { key: "ColdResist", label: "Cold resistance", kind: "pct" },
  { key: "LightningResist", label: "Lightning resistance", kind: "pct" },
  { key: "ChaosResist", label: "Chaos resistance", kind: "pct" },
  { key: "CombinedDPS", label: "Damage per second (main skill)", kind: "dps" },
  { key: "Str", label: "Strength", kind: "int" },
  { key: "Dex", label: "Dexterity", kind: "int" },
  { key: "Int", label: "Intelligence", kind: "int" },
];

/** The stats worth showing, worded and formatted, in a fixed order. */
export function statRows(stats: Record<string, number>): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  for (const row of STAT_ROWS) {
    const value = stats[row.key];
    if (typeof value !== "number" || !Number.isFinite(value)) continue;
    let text: string;
    if (row.kind === "pct") text = `${Math.round(value)}%`;
    else if (row.kind === "dps") text = value >= 1000 ? Math.round(value).toLocaleString("en") : value.toFixed(1);
    else text = Math.round(value).toLocaleString("en");
    rows.push({ label: row.label, value: text });
  }
  return rows;
}

/** "Witch (Infernalist), level 92, 110 passive points, 8 ascendancy points" */
export function buildLine(info: BuildInfo): string {
  const who = info.ascendancy ? `${info.class} (${info.ascendancy})` : (info.class ?? "Unknown class");
  const parts = [who];
  if (info.level) parts.push(`level ${info.level}`);
  if (info.pointsUsed != null) parts.push(`${info.pointsUsed} passive point${info.pointsUsed === 1 ? "" : "s"}`);
  if (info.ascendancyPointsUsed) parts.push(`${info.ascendancyPointsUsed} ascendancy point${info.ascendancyPointsUsed === 1 ? "" : "s"}`);
  return parts.join(", ");
}
