# Builds the Lua runtime the skill tree planner uses to run Path of Building:
# luajit.exe, lua51.dll and lua-utf8.dll, into src-tauri/pob/bin.
#
# LuaJIT is built from the exact commit Path of Building pins in its own runtime
# (PathOfBuilding-SimpleGraphic, vcpkg-ports/ports/luajit). That commit supports the `+=`
# operators PoB's code uses; older LuaJIT builds do not.
#
# Needs git and the Visual Studio C++ build tools (the same ones Rust uses on Windows). It
# finds them by itself; a Developer PowerShell is not needed. From the repository root:
#
#   powershell -ExecutionPolicy Bypass -File scripts/build-luajit.ps1
#
# `npm run tauri build` and `npm run tauri dev` run it by themselves when the files are
# missing (scripts/ensure-luajit.mjs). CI runs it too (see .github/workflows).

$ErrorActionPreference = "Stop"

$LuaJitCommit = "2460b3ff93a1c955de3d62cfc825de7d68dc272e"   # LuaJIT v2.1, 2026-07-20
$LuaUtf8Commit = "a845c5b7f89995b7e1f10e34608fd2fa37ea9d87"  # starwing/luautf8, 2026-11-13

# Loads the 64-bit Visual Studio C++ environment into this PowerShell when cl.exe is not
# already on the PATH.
function Import-VsDevEnv {
    if (Get-Command cl.exe -ErrorAction SilentlyContinue) { return }
    $vswhere = Join-Path ${env:ProgramFiles(x86)} "Microsoft Visual Studio\Installer\vswhere.exe"
    if (-not (Test-Path $vswhere)) {
        throw "The Visual Studio C++ build tools were not found (no vswhere.exe). Install 'Desktop development with C++' from the Visual Studio Installer."
    }
    $vs = & $vswhere -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath
    if (-not $vs) {
        throw "Visual Studio is installed without the C++ build tools. Add 'Desktop development with C++' in the Visual Studio Installer."
    }
    $vcvars = Join-Path $vs "VC\Auxiliary\Build\vcvars64.bat"
    $lines = cmd /c "`"$vcvars`" >nul && set"
    foreach ($line in $lines) {
        if ($line -match "^([^=]+)=(.*)$") { Set-Item -Path "env:$($Matches[1])" -Value $Matches[2] }
    }
    if (-not (Get-Command cl.exe -ErrorAction SilentlyContinue)) {
        throw "Could not load the Visual Studio C++ tools from $vcvars."
    }
}

Import-VsDevEnv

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
# msvcbuild.bat runs its helper tools (minilua, buildvm) from its own folder by bare name,
# which Windows refuses when NoDefaultCurrentDirectoryInExePath is set.
$env:NoDefaultCurrentDirectoryInExePath = $null
Push-Location (Join-Path $lj "src")
try {
    cmd /c (Join-Path $lj "src\msvcbuild.bat")
    if ($LASTEXITCODE -ne 0) { throw "msvcbuild.bat failed" }
} finally {
    Pop-Location
}

$u8 = Join-Path $work "luautf8"
Get-Source "https://github.com/starwing/luautf8" $LuaUtf8Commit $u8
Push-Location $u8
try {
    $ljsrc = Join-Path $lj "src"
    cl /nologo /O2 /MD /DLUA_BUILD_AS_DLL "/I$ljsrc" /LD lutf8lib.c "$ljsrc\lua51.lib" /Fe:lua-utf8.dll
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
