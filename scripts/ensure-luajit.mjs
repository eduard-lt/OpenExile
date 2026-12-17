// Runs before `tauri build` and `tauri dev` (tauri.conf.json): builds the skill tree
// planner's Lua runtime (src-tauri/pob/bin) once if it is missing, so every Windows build
// can run Path of Building, and stops the build if it cannot. The files are built, not
// committed; see build-luajit.ps1.
// Elsewhere (Linux, macOS) it does nothing: the app is Windows only.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const bin = join(root, "src-tauri", "pob", "bin");
const needed = ["luajit.exe", "lua51.dll", "lua-utf8.dll"];

if (process.platform !== "win32") {
  process.exit(0);
}
if (needed.every((name) => existsSync(join(bin, name)))) {
  process.exit(0);
}
console.log("Building the Lua runtime for the Skill tree page (once; about a minute)...");
try {
  execFileSync(
    "powershell",
    ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", join(root, "scripts", "build-luajit.ps1")],
    { stdio: "inherit" },
  );
} catch {
  // Fail the build: an installer without the runtime has a Skill tree page that cannot work.
  console.error("Could not build the Lua runtime for the Skill tree page. See the output above.");
  process.exit(1);
}
const missing = needed.filter((name) => !existsSync(join(bin, name)));
if (missing.length) {
  console.error(`The Lua runtime build finished without ${missing.join(", ")}.`);
  process.exit(1);
}
