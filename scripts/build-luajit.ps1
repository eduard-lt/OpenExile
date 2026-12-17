# Builds the Lua runtime the skill tree planner uses to run Path of Building:
# luajit.exe, lua51.dll and lua-utf8.dll, into src-tauri/pob/bin.
#
# LuaJIT is built from the exact commit Path of Building pins in its own runtime
# (PathOfBuilding-SimpleGraphic, vcpkg-ports/ports/luajit). That commit supports the `+=`
# operators PoB's code uses; older LuaJIT builds do not.
#
# Needs git and the Visual Studio C++ build tools. Run it from a "Developer PowerShell for
# VS" (or after vcvars64.bat), from the repository root:
#
#   powershell -ExecutionPolicy Bypass -File scripts/build-luajit.ps1
#
# CI runs the same script (see .github/workflows).

$ErrorActionPreference = "Stop"

$LuaJitCommit = "2460b3ff93a1c955de3d62cfc825de7d68dc272e"   # LuaJIT v2.1, 2026-07-20
$LuaUtf8Commit = "a845c5b7f89995b7e1f10e34608fd2fa37ea9d87"  # starwing/luautf8, 2026-11-13

if (-not (Get-Command cl.exe -ErrorAction SilentlyContinue)) {
    throw "cl.exe was not found. Open a Developer PowerShell for Visual Studio and run this again."
}

$root = Split-Path -Parent $PSScriptRoot
$out = Join-Path $root "src-tauri\pob\bin"
$work = Join-Path ([System.IO.Path]::GetTempPath()) "openexile-luajit"
if (Test-Path $work) { Remove-Item -Recurse -Force $work }
New-Item -ItemType Directory -Force $work | Out-Null
New-Item -ItemType Directory -Force $out | Out-Null

function Get-Source($url, $commit, $dir) {
    git init --quiet $dir
    git -C $dir fetch --quiet --depth 1 $url $commit
    if ($LASTEXITCODE -ne 0) { throw "Could not fetch $url at $commit" }
    git -C $dir checkout --quiet FETCH_HEAD
}

$lj = Join-Path $work "LuaJIT"
Get-Source "https://github.com/LuaJIT/LuaJIT" $LuaJitCommit $lj
Push-Location (Join-Path $lj "src")
try {
    cmd /c msvcbuild.bat
    if ($LASTEXITCODE -ne 0) { throw "msvcbuild.bat failed" }
} finally {
    Pop-Location
}

$u8 = Join-Path $work "luautf8"
Get-Source "https://github.com/starwing/luautf8" $LuaUtf8Commit $u8
Push-Location $u8
try {
    $ljsrc = Join-Path $lj "src"
    cl /nologo /O2 /MD /DLUA_BUILD_AS_DLL /DLUA_LIB "/I$ljsrc" /LD lutf8lib.c "$ljsrc\lua51.lib" /Fe:lua-utf8.dll
    if ($LASTEXITCODE -ne 0) { throw "Building lua-utf8.dll failed" }
} finally {
    Pop-Location
}

Copy-Item (Join-Path $lj "src\luajit.exe") $out -Force
Copy-Item (Join-Path $lj "src\lua51.dll") $out -Force
Copy-Item (Join-Path $u8 "lua-utf8.dll") $out -Force
Copy-Item (Join-Path $lj "COPYRIGHT") (Join-Path $out "LuaJIT-COPYRIGHT.txt") -Force
Copy-Item (Join-Path $u8 "LICENSE") (Join-Path $out "luautf8-LICENSE.txt") -Force

# Quick check: the `+=` operator PoB uses must work.
$check = "local n = 1; n += 1; assert(n == 2); print('ok')" | & (Join-Path $out "luajit.exe") -
if ($check -ne "ok") { throw "The built luajit.exe failed its check." }
Write-Host "Built luajit.exe, lua51.dll and lua-utf8.dll into $out"
