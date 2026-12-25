//! The Path of Building engine and its updates.
//!
//! PoB is downloaded into the app data folder (`pob/`), kept up to date from PoB's own
//! release files, and run as a hidden helper process (see `pob_engine`). The parts without
//! Tauri live in `pob_manifest`, `pob_install`, `pob_engine` and `pob_code`.

use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::Duration;

use serde::Serialize;
use serde_json::{json, Value};
use tauri::{AppHandle, Emitter, Manager, State};

use crate::pob_engine::{self, Engine, Paths};
use crate::pob_install::{self, Progress};
use crate::pob_manifest;
use crate::trade_api::USER_AGENT;

#[derive(Default)]
pub struct PobState {
    engine: Mutex<Option<Engine>>,
    /// A newer copy is in use; the running engine is replaced when the next build is opened.
    stale: AtomicBool,
    /// An install or update is running.
    busy: AtomicBool,
    /// The newest version seen on PoB's GitHub, with its manifest.
    latest: Mutex<Option<(String, String)>>,
    /// Why the last automatic update failed, shown on the page.
    last_error: Mutex<Option<String>>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PobStatus {
    /// The PoB version in use, if one is installed.
    installed: Option<String>,
    /// The newest version on PoB's GitHub, once checked.
    latest: Option<String>,
    update_available: bool,
    /// luajit.exe and its modules are present.
    runtime_ready: bool,
    busy: bool,
    auto_update: bool,
    last_error: Option<String>,
    folder: String,
}

fn root(handle: &AppHandle) -> Result<PathBuf, String> {
    Ok(handle
        .path()
        .app_data_dir()
        .map_err(|_| "Could not find the app data folder.".to_string())?
        .join("pob"))
}

fn paths(handle: &AppHandle, pob: PathBuf) -> Result<Paths, String> {
    let resources = handle
        .path()
        .resource_dir()
        .map_err(|_| "Could not find the app's own files.".to_string())?
        .join("pob");
    let bin = resources.join("bin");
    Ok(Paths { luajit: bin.join("luajit.exe"), modules: bin, bridge: resources.join("bridge.lua"), pob })
}

fn runtime_ready(handle: &AppHandle) -> bool {
    paths(handle, PathBuf::new())
        .map(|p| p.luajit.is_file() && p.modules.join("lua-utf8.dll").is_file() && p.bridge.is_file())
        .unwrap_or(false)
}

fn auto_update(handle: &AppHandle) -> bool {
    handle.state::<crate::App>().settings.lock().unwrap().planner.auto_update
}

fn status(handle: &AppHandle, state: &PobState) -> Result<PobStatus, String> {
    let root = root(handle)?;
    let installed = pob_install::current(&root);
    let latest = state.latest.lock().unwrap().as_ref().map(|(v, _)| v.clone());
    let update_available = match (&installed, &latest) {
        (Some(have), Some(new)) => pob_manifest::is_newer(new, have),
        (None, Some(_)) => true,
        _ => false,
    };
    Ok(PobStatus {
        installed,
        latest,
        update_available,
        runtime_ready: runtime_ready(handle),
        busy: state.busy.load(Ordering::SeqCst),
        auto_update: auto_update(handle),
        last_error: state.last_error.lock().unwrap().clone(),
        folder: root.display().to_string(),
    })
}

#[tauri::command]
pub fn pob_status(handle: AppHandle, state: State<'_, PobState>) -> Result<PobStatus, String> {
    status(&handle, &state)
}

/// Reads PoB's newest manifest from GitHub.
#[tauri::command]
pub async fn pob_check(handle: AppHandle) -> Result<PobStatus, String> {
    let text = tauri::async_runtime::spawn_blocking(|| pob_install::fetch_manifest(USER_AGENT))
        .await
        .map_err(|e| e.to_string())??;
    let manifest = pob_manifest::parse(&text)?;
    let state = handle.state::<PobState>();
    *state.latest.lock().unwrap() = Some((manifest.version, text));
    status(&handle, &state)
}

/// Clears the busy flag however the install ends.
struct Busy<'a>(&'a AtomicBool);
impl Drop for Busy<'_> {
    fn drop(&mut self) {
        self.0.store(false, Ordering::SeqCst);
    }
}

fn install_blocking(handle: &AppHandle) -> Result<String, String> {
    let state = handle.state::<PobState>();
    if state.busy.swap(true, Ordering::SeqCst) {
        return Err("Path of Building is already being downloaded.".into());
    }
    let _busy = Busy(&state.busy);
    if !runtime_ready(handle) {
        return Err(
            "This copy of OpenExile was built without its Lua runtime (luajit.exe), so Path of Building cannot run. \
             Builds from GitHub include it; for your own build run scripts/build-luajit.ps1."
                .into(),
        );
    }
    let cached = state.latest.lock().unwrap().as_ref().map(|(_, text)| text.clone());
    let text = match cached {
        Some(text) => text,
        None => pob_install::fetch_manifest(USER_AGENT)?,
    };
    let root = root(handle)?;
    let emit = |progress: Progress| {
        let _ = handle.emit("pob://progress", progress);
    };
    let test = |dir: &std::path::Path| {
        let p = paths(handle, dir.to_path_buf())?;
        pob_engine::self_test(&p)
    };
    let version = pob_install::install(&root, &text, USER_AGENT, &emit, &test)?;
    // The running engine uses the old copy. It may be in the middle of a build, so the next
    // request that opens one starts the new copy.
    state.stale.store(true, Ordering::SeqCst);
    *state.last_error.lock().unwrap() = None;
    Ok(version)
}

/// Downloads PoB, or updates it to the newest version.
#[tauri::command]
pub async fn pob_install(handle: AppHandle) -> Result<PobStatus, String> {
    let worker = handle.clone();
    tauri::async_runtime::spawn_blocking(move || install_blocking(&worker))
        .await
        .map_err(|e| e.to_string())??;
    status(&handle, &handle.state::<PobState>())
}

/// What My builds calls when it first opens: checks for a newer PoB and, if the
/// player left auto-update on and a copy is installed, updates in the background. The
/// first download always waits for a click (about 90 MB).
#[tauri::command]
pub async fn pob_auto_update(handle: AppHandle) -> Result<PobStatus, String> {
    let checked = pob_check(handle.clone()).await;
    let state = handle.state::<PobState>();
    let current = status(&handle, &state)?;
    if checked.is_ok() && current.installed.is_some() && current.update_available && current.auto_update && !current.busy {
        let worker = handle.clone();
        tauri::async_runtime::spawn_blocking(move || {
            let result = install_blocking(&worker);
            if let Err(error) = &result {
                *worker.state::<PobState>().last_error.lock().unwrap() = Some(error.clone());
            }
            let _ = worker.emit("pob://updated", result.is_ok());
        });
    }
    status(&handle, &state)
}

#[tauri::command]
pub fn pob_roll_back(handle: AppHandle, state: State<'_, PobState>) -> Result<PobStatus, String> {
    if state.busy.load(Ordering::SeqCst) {
        return Err("Wait until the download has finished.".into());
    }
    pob_install::roll_back(&root(&handle)?)?;
    *state.engine.lock().unwrap() = None;
    status(&handle, &state)
}

/// Runs one engine command, starting the engine if needed. A failed engine is dropped so
/// the next request starts a fresh one.
fn with_engine(handle: &AppHandle, cmd: &str, args: Value) -> Result<Value, String> {
    with_engine_within(handle, cmd, args, None)
}

/// Whether a command starts from its own build, so no earlier command's work is lost.
fn opens_build(cmd: &str, args: &Value) -> bool {
    matches!(cmd, "new_build" | "load_xml" | "character" | "from_planner") || (cmd == "numbers" && !args["xml"].is_null())
}

fn with_engine_within(handle: &AppHandle, cmd: &str, args: Value, timeout: Option<Duration>) -> Result<Value, String> {
    let state = handle.state::<PobState>();
    let mut slot = state.engine.lock().unwrap();
    if opens_build(cmd, &args) && state.stale.swap(false, Ordering::SeqCst) {
        *slot = None;
    }
    if !slot.as_mut().is_some_and(Engine::alive) {
        *slot = None;
        let pob = pob_install::current_dir(&root(handle)?).ok_or("Download Path of Building first.")?;
        if !runtime_ready(handle) {
            return Err("This copy of OpenExile has no Lua runtime (luajit.exe), so Path of Building cannot run.".into());
        }
        *slot = Some(Engine::start(&paths(handle, pob)?)?);
    }
    let engine = slot.as_mut().unwrap();
    let result = match timeout {
        Some(timeout) => engine.call_within(cmd, args, timeout),
        None => engine.call(cmd, args),
    };
    if result.is_err() && !slot.as_mut().unwrap().alive() {
        *slot = None;
    }
    result
}

async fn engine_call(handle: AppHandle, cmd: &'static str, args: Value) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || with_engine(&handle, cmd, args))
        .await
        .map_err(|e| e.to_string())?
}

/// The classes and ascendancies on the current tree.
#[tauri::command]
pub async fn pob_classes(handle: AppHandle) -> Result<Value, String> {
    engine_call(handle, "classes", Value::Null).await
}

/// Allocates or removes one passive (by its tree id) and returns the new totals.
#[tauri::command]
pub async fn pob_set_node(handle: AppHandle, node: u64, allocated: bool) -> Result<Value, String> {
    let cmd = if allocated { "alloc" } else { "dealloc" };
    engine_call(handle, cmd, json!({ "node": node })).await
}

/// Opens build XML (a stored version) in the engine. The reply carries the stats and a
/// summary of passives, skills and items.
#[tauri::command]
pub async fn pob_load_xml(handle: AppHandle, xml: String) -> Result<Value, String> {
    engine_call(handle, "load_xml", json!({ "xml": xml })).await
}

/// Every skill in a big build is one calculation, so this may take a while.
const NUMBERS_TIMEOUT: Duration = Duration::from_secs(120);

/// Opens build XML like `pob_load_xml` and adds `numbers`: damage of each skill, Spirit,
/// gear and Path of Building's assumptions, for the build page. With `count` it answers
/// `more` after that many skills; calling it again without `xml` goes on.
#[tauri::command]
pub async fn pob_numbers(handle: AppHandle, xml: Option<String>, count: Option<u32>) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || {
        with_engine_within(&handle, "numbers", json!({ "xml": xml, "count": count }), Some(NUMBERS_TIMEOUT))
    })
    .await
    .map_err(|e| e.to_string())?
}

/// The open build as XML, to store as a version.
#[tauri::command]
pub async fn pob_save_xml(handle: AppHandle) -> Result<String, String> {
    let reply = engine_call(handle, "save_xml", Value::Null).await?;
    reply["xml"].as_str().map(str::to_string).ok_or_else(|| "Path of Building returned no build.".to_string())
}

/// Turns a guide's Build Planner file (as read by src/lab/import.ts) into a PoB build.
#[tauri::command]
pub async fn pob_from_planner(handle: AppHandle, request: Value) -> Result<Value, String> {
    if !request.is_object() {
        return Err("No guide was given.".into());
    }
    engine_call(handle, "from_planner", request).await
}

/// How long the explorer may search, in seconds. The engine stops itself after this; the
/// app waits a little longer for the reply.
const EXPLORE_SECONDS: u64 = 60;

async fn explore(handle: AppHandle, cmd: &'static str, mut args: Value) -> Result<Value, String> {
    args["seconds"] = json!(EXPLORE_SECONDS);
    let timeout = Duration::from_secs(EXPLORE_SECONDS + 60);
    tauri::async_runtime::spawn_blocking(move || with_engine_within(&handle, cmd, args, Some(timeout)))
        .await
        .map_err(|e| e.to_string())?
}

/// Build lab explorer. `kind`: "passives" (next points), "supports" (swaps on the main
/// skill), "ascendancy" (ascendancy points left) or "respec" (move spent points). Plans
/// leave the open build as it was and carry the planned build as XML.
#[tauri::command]
pub async fn pob_explore(handle: AppHandle, kind: String, goal: Value, points: Option<u32>, depth: Option<u32>) -> Result<Value, String> {
    let cmd = match kind.as_str() {
        "passives" => "explore_passives",
        "supports" => "explore_supports",
        "ascendancy" => "explore_ascendancy",
        "respec" => "explore_respec",
        _ => return Err(format!("Unknown kind of search: {kind}")),
    };
    explore(handle, cmd, json!({ "goal": goal, "points": points, "depth": depth })).await
}

/// Small edits to the open build (build lab step 2). Each reply carries the new stats and
/// summary; `pob_save_xml` stores the result.
#[tauri::command]
pub async fn pob_edit(handle: AppHandle, action: String, args: Value) -> Result<Value, String> {
    let cmd = match action.as_str() {
        "character" => "character",
        "set_level" => "set_level",
        "set_main" => "set_main",
        "remove_gem" => "remove_gem",
        "list_supports" => "list_supports",
        "add_support" => "add_support",
        "search_passives" => "search_passives",
        "set_fight" => "set_fight",
        "alloc" => "alloc",
        "dealloc" => "dealloc",
        _ => return Err(format!("Unknown edit: {action}")),
    };
    if !args.is_object() {
        return Err("Edits need their details.".into());
    }
    engine_call(handle, cmd, args).await
}

/// Puts one support gem in place of another in the open build.
#[tauri::command]
pub async fn pob_apply_support(handle: AppHandle, group: u32, slot: u32, gem_id: String) -> Result<Value, String> {
    engine_call(handle, "apply_support", json!({ "group": group, "slot": slot, "gemId": gem_id })).await
}
