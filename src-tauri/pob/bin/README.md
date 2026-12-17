The skill tree planner's Lua runtime goes here: `luajit.exe`, `lua51.dll`, `lua-utf8.dll`
and their licence files. They are built, not committed: `npm run tauri build` and
`npm run tauri dev` build them once when they are missing (scripts/ensure-luajit.mjs runs
scripts/build-luajit.ps1, which finds the Visual Studio C++ tools by itself). CI does the
same before building the installer.

Without them the app still builds and runs; the Skill tree page then says the runtime is
missing.
