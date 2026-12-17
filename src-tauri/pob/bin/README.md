The skill tree planner's Lua runtime goes here: `luajit.exe`, `lua51.dll`, `lua-utf8.dll`
and their licence files. They are built, not committed. Run
`scripts/build-luajit.ps1` from a Developer PowerShell for Visual Studio; CI does the same
before building the installer.

Without them the app still builds and runs; the Skill tree page then says the runtime is
missing.
