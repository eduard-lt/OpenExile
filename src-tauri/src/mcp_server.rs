//! The local AI connection (Build lab step 4): an MCP server on 127.0.0.1 that AI apps on
//! this PC (Claude Desktop, Claude Code, Codex, opencode, pi...) can use. Off by default.
//!
//! This file does the networking. The protocol is in `mcp_protocol`. Each tool call goes to
//! the main window as the `mcp://call` event, where src/lab/mcp-tools.ts carries it out with
//! the same code the Build lab page uses, and comes back through `mcp_reply`.
//! The server never touches the game; see docs/RULES.md "Local AI connection".

use std::collections::HashMap;
use std::io::{BufReader, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::atomic::{AtomicBool, AtomicU64, AtomicUsize, Ordering};
use std::sync::{mpsc, Arc, Mutex, OnceLock};
use std::thread;
use std::time::Duration;

use serde::Serialize;
use serde_json::{json, Value};
use tauri::{AppHandle, Emitter, Manager};

use crate::mcp_protocol::{self, refuse, response};
use crate::settings::Ai;

/// Longest a tool may take; the explorer itself stops after a minute.
const CALL_TIMEOUT: Duration = Duration::from_secs(150);
/// Connections served at once; more wait in the system's queue.
const MAX_CONNECTIONS: usize = 8;

struct Running {
    port: u16,
    token: Arc<Mutex<String>>,
    stop: Arc<AtomicBool>,
}

type Reply = Result<Value, String>;

#[derive(Default)]
struct State {
    running: Mutex<Option<Running>>,
    pending: Mutex<HashMap<u64, mpsc::Sender<Reply>>>,
    next_id: AtomicU64,
    active: AtomicUsize,
    calls: AtomicU64,
    error: Mutex<Option<String>>,
}

fn state() -> &'static State {
    static STATE: OnceLock<State> = OnceLock::new();
    STATE.get_or_init(State::default)
}

/// Starts, stops or updates the server to match the settings.
pub fn configure(handle: &AppHandle, ai: &Ai) {
    let state = state();
    let mut running = state.running.lock().unwrap();
    let wanted = ai.mcp && !ai.token.is_empty();
    if let Some(current) = running.as_ref() {
        if wanted && current.port == ai.port {
            *current.token.lock().unwrap() = ai.token.clone();
            return;
        }
        current.stop.store(true, Ordering::SeqCst);
        *running = None;
    }
    *state.error.lock().unwrap() = None;
    if !wanted {
        return;
    }
    let listener = match TcpListener::bind(("127.0.0.1", ai.port)) {
        Ok(listener) => listener,
        Err(error) => {
            *state.error.lock().unwrap() =
                Some(format!("Port {} could not be opened ({error}). Pick another port.", ai.port));
            return;
        }
    };
    if let Err(error) = listener.set_nonblocking(true) {
        *state.error.lock().unwrap() = Some(error.to_string());
        return;
    }
    let token = Arc::new(Mutex::new(ai.token.clone()));
    let stop = Arc::new(AtomicBool::new(false));
    *running = Some(Running { port: ai.port, token: token.clone(), stop: stop.clone() });
    let handle = handle.clone();
    thread::spawn(move || accept(listener, handle, token, stop));
}

fn accept(listener: TcpListener, handle: AppHandle, token: Arc<Mutex<String>>, stop: Arc<AtomicBool>) {
    while !stop.load(Ordering::SeqCst) {
        match listener.accept() {
            Ok((stream, _)) => {
                if state().active.load(Ordering::SeqCst) >= MAX_CONNECTIONS {
                    let mut stream = stream;
                    let _ = stream.write_all(response(503, "text/plain", "Busy, try again.").as_bytes());
                    continue;
                }
                state().active.fetch_add(1, Ordering::SeqCst);
                let handle = handle.clone();
                let token = token.lock().unwrap().clone();
                thread::spawn(move || {
                    serve(stream, &handle, &token);
                    state().active.fetch_sub(1, Ordering::SeqCst);
                });
            }
            Err(error) if error.kind() == std::io::ErrorKind::WouldBlock => {
                thread::sleep(Duration::from_millis(100))
            }
            Err(error) => {
                eprintln!("AI connection: {error}");
                thread::sleep(Duration::from_millis(500));
            }
        }
    }
}

fn serve(stream: TcpStream, handle: &AppHandle, token: &str) {
    let _ = stream.set_nonblocking(false);
    let _ = stream.set_read_timeout(Some(Duration::from_secs(10)));
    let mut writer = match stream.try_clone() {
        Ok(writer) => writer,
        Err(_) => return,
    };
    let answer = match mcp_protocol::read_request(&mut BufReader::new(stream)) {
        Err(reason) if reason.contains("too large") => response(413, "text/plain", "Too large."),
        Err(_) => response(400, "text/plain", "Bad request."),
        Ok(request) => match refuse(&request, token) {
            Some((status, reason)) => response(status, "text/plain", reason),
            // GET would open a stream for messages from us; we send none.
            None if request.method != "POST" => {
                response(405, "text/plain", "Only POST is supported.").replacen("\r\n", "\r\nAllow: POST\r\n", 1)
            }
            None => answer(&request.body, handle),
        },
    };
    let _ = writer.write_all(answer.as_bytes());
    let _ = writer.flush();
}

fn answer(body: &[u8], handle: &AppHandle) -> String {
    let Ok(message) = serde_json::from_slice::<Value>(body) else {
        let error = json!({"jsonrpc": "2.0", "id": null, "error": {"code": -32700, "message": "Not JSON."}});
        return response(400, "application/json", &error.to_string());
    };
    if !message.is_object() {
        let error = json!({"jsonrpc": "2.0", "id": null, "error": {"code": -32600, "message": "Send one message per request."}});
        return response(400, "application/json", &error.to_string());
    }
    let version = handle.package_info().version.to_string();
    let call = |name: &str, arguments: &Value| call_app(handle, name, arguments);
    match mcp_protocol::handle(&message, &version, &call) {
        Some(reply) => response(200, "application/json", &reply.to_string()),
        None => response(202, "text/plain", ""),
    }
}

/// Hands a tool call to the main window and waits for its `mcp_reply`.
fn call_app(handle: &AppHandle, name: &str, arguments: &Value) -> Reply {
    let state = state();
    let id = state.next_id.fetch_add(1, Ordering::SeqCst);
    let (sender, receiver) = mpsc::channel();
    state.pending.lock().unwrap().insert(id, sender);
    state.calls.fetch_add(1, Ordering::SeqCst);
    let sent = handle.emit_to("main", "mcp://call", json!({ "id": id, "name": name, "arguments": arguments }));
    let result = match sent {
        Err(error) => Err(format!("OpenExile could not take the call: {error}")),
        Ok(()) => receiver
            .recv_timeout(CALL_TIMEOUT)
            .unwrap_or_else(|_| Err("OpenExile did not answer in time. Is its main window open?".into())),
    };
    state.pending.lock().unwrap().remove(&id);
    result
}

/// The main window's answer to a tool call.
#[tauri::command]
pub fn mcp_reply(id: u64, ok: bool, result: Value) {
    if let Some(sender) = state().pending.lock().unwrap().remove(&id) {
        let reply = if ok {
            Ok(result)
        } else {
            Err(result.as_str().map(str::to_string).unwrap_or_else(|| result.to_string()))
        };
        let _ = sender.send(reply);
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct McpStatus {
    running: bool,
    port: Option<u16>,
    error: Option<String>,
    calls: u64,
}

#[tauri::command]
pub fn mcp_status() -> McpStatus {
    let state = state();
    let running = state.running.lock().unwrap();
    McpStatus {
        running: running.is_some(),
        port: running.as_ref().map(|r| r.port),
        error: state.error.lock().unwrap().clone(),
        calls: state.calls.load(Ordering::SeqCst),
    }
}
