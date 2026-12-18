The skill tree planner's Lua runtime goes here: `luajit.exe`, `lua51.dll`, `lua-utf8.dll`
and their licence files. They are built, not committed: `npm run tauri build` and
`npm run tauri dev` build them once when they are missing (scripts/ensure-luajit.mjs runs
scripts/build-luajit.ps1, which finds the Visual Studio C++ tools by itself). CI does the
same before building the installer.

If they cannot be built, the build stops with an error. A plain `cargo build` or
`cargo test` does not need them; an app run that way says on the Skill tree page that the
runtime is missing.
