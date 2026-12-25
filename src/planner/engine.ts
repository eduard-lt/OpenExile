// What the Path of Building engine sends back about itself, and how Settings words it. Mirrors src-tauri/src/pob.rs and src-tauri/pob/bridge.lua.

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
