//! Build lab, step 1: stored builds with a version history, and imports from codes, share
//! links and guide files. Storage is in `build_lab_store`; the history rules are in
//! `src/lab/history.ts`; the engine work goes through `pob`.

use std::path::PathBuf;

use serde_json::{json, Value};
use tauri::{AppHandle, Manager};

use crate::build_lab_store as store;
use crate::trade_api::USER_AGENT;

fn root(handle: &AppHandle) -> Result<PathBuf, String> {
    Ok(handle
        .path()
        .app_data_dir()
        .map_err(|_| "Could not find the app data folder.".to_string())?
        .join("builds"))
}

/// Every stored build's history file, as text.
#[tauri::command]
pub fn lab_list(handle: AppHandle) -> Result<Vec<String>, String> {
    Ok(store::list(&root(&handle)?))
}

#[tauri::command]
pub fn lab_read(handle: AppHandle, id: String) -> Result<String, String> {
    store::read_meta(&root(&handle)?, &id)
}

#[tauri::command]
pub fn lab_write(handle: AppHandle, id: String, json: String) -> Result<(), String> {
    store::write_meta(&root(&handle)?, &id, &json)
}

#[tauri::command]
pub fn lab_delete(handle: AppHandle, id: String) -> Result<(), String> {
    store::delete_build(&root(&handle)?, &id)
}

#[tauri::command]
pub fn lab_read_xml(handle: AppHandle, id: String, version: String) -> Result<String, String> {
    store::read_xml(&root(&handle)?, &id, &version)
}

#[tauri::command]
pub fn lab_write_xml(handle: AppHandle, id: String, version: String, xml: String) -> Result<(), String> {
    store::write_xml(&root(&handle)?, &id, &version, &xml)
}

#[tauri::command]
pub fn lab_delete_xml(handle: AppHandle, id: String, versions: Vec<String>) -> Result<(), String> {
    let root = root(&handle)?;
    for version in versions {
        store::delete_xml(&root, &id, &version)?;
    }
    Ok(())
}

/// The stored folder, to show the player where their builds are.
#[tauri::command]
pub fn lab_folder(handle: AppHandle) -> Result<String, String> {
    Ok(root(&handle)?.display().to_string())
}

/// A pasted code or share link, turned into build XML (no engine needed).
#[tauri::command]
pub async fn lab_resolve(text: String) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let trimmed = text.trim();
        let (code, site) = if trimmed.starts_with("http://") || trimmed.starts_with("https://") {
            let (site, _) = store::share_link(trimmed)?;
            (store::fetch_code(trimmed, USER_AGENT)?, Some(site))
        } else {
            (trimmed.to_string(), None)
        };
        let xml = crate::pob_code::decode(&code)?;
        Ok(json!({ "xml": xml, "site": site }))
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Build XML as a Path of Building code, to copy and share.
#[tauri::command]
pub fn lab_code(xml: String) -> String {
    crate::pob_code::encode(&xml)
}
