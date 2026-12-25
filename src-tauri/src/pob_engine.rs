//! The Path of Building engine: `luajit.exe` running PoB headless with our bridge script
//! (`pob/bridge.lua`) as a child process. Requests and replies are JSON, one per line.
//!
//! A child process instead of Lua inside the app: if PoB fails, hangs or runs out of
//! memory, only the helper stops, and the next request starts a fresh one.
//!
//! No Tauri here, so this can be tested away from Windows with any LuaJIT build.

use std::collections::VecDeque;
use std::io::{BufRead, BufReader, Write};
use std::path::{Path, PathBuf};
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::mpsc::{self, Receiver, RecvTimeoutError};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use serde_json::{json, Value};

/// PoB loads its data in about 2-3 s; slow disks and antivirus scans can take longer.
const START_TIMEOUT: Duration = Duration::from_secs(90);
/// One calculation takes well under a second; loading a large build a few.
const CALL_TIMEOUT: Duration = Duration::from_secs(30);
/// Lines of PoB's own output kept for error messages.
const LOG_LINES: usize = 40;

/// Where the engine's parts are.
#[derive(Clone, Debug)]
pub struct Paths {
    /// `luajit.exe` (or `luajit` elsewhere).
    pub luajit: PathBuf,
    /// Folder holding Lua C modules such as `lua-utf8.dll`.
    pub modules: PathBuf,
    /// Our `bridge.lua`.
    pub bridge: PathBuf,
    /// One PoB copy: the folder holding `src/` and `runtime/lua/`.
    pub pob: PathBuf,
}

pub struct Engine {
    child: Child,
    stdin: ChildStdin,
    replies: Receiver<String>,
    log: Arc<Mutex<VecDeque<String>>>,
    next_id: u64,
    pub version: String,
}

/// Relative to PoB's `src` folder, the working folder, so that a user name with letters
/// outside the system code page in the app data path cannot break LuaJIT's file opening.
fn lua_path() -> String {
    "?.lua;../runtime/lua/?.lua;../runtime/lua/?/init.lua".to_string()
}

/// Where Lua looks for C modules such as `lua-utf8.dll`.
///
/// On Windows `!` stands for the folder of `luajit.exe`, which is where the modules are, so
/// no path needs spelling out. The full path follows as a fallback, without the `\\?\`
/// prefix Tauri's resource folder can carry: Lua would read its `?` as the module-name
/// placeholder and look in a path that does not exist (the "module 'lua-utf8' not found"
/// seen on 2026-12-20).
fn lua_cpath(modules: &Path) -> String {
    let folder = plain_path(&modules.display().to_string());
    if cfg!(windows) {
        format!("!\\?.dll;{folder}\\?.dll")
    } else {
        format!("{folder}/?.so")
    }
}

/// Drops the Windows extended-length prefix (`\\?\C:\...`, `\\?\UNC\server\...`).
fn plain_path(path: &str) -> String {
    if let Some(rest) = path.strip_prefix(r"\\?\UNC\") {
        format!(r"\\{rest}")
    } else if let Some(rest) = path.strip_prefix(r"\\?\") {
        rest.to_string()
    } else {
        path.to_string()
    }
}

impl Engine {
    /// Starts PoB and waits until it has loaded and opened a blank build.
    pub fn start(paths: &Paths) -> Result<Engine, String> {
        for (what, path) in [("LuaJIT", &paths.luajit), ("the bridge script", &paths.bridge)] {
            if !path.is_file() {
                return Err(format!("{what} is missing: {}", path.display()));
            }
        }
        let src = paths.pob.join("src");
        if !src.join("Launch.lua").is_file() {
            return Err(format!("No Path of Building copy at {}", paths.pob.display()));
        }
        let mut command = Command::new(&paths.luajit);
        command
            .arg(&paths.bridge)
            .current_dir(&src)
            .env("LUA_PATH", lua_path())
            .env("LUA_CPATH", lua_cpath(&paths.modules))
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            const CREATE_NO_WINDOW: u32 = 0x0800_0000;
            command.creation_flags(CREATE_NO_WINDOW);
        }
        let mut child = command.spawn().map_err(|e| format!("Could not start LuaJIT ({e})"))?;
        let stdin = child.stdin.take().ok_or("LuaJIT has no input")?;
        let stdout = child.stdout.take().ok_or("LuaJIT has no output")?;
        let stderr = child.stderr.take().ok_or("LuaJIT has no error output")?;

        let (tx, replies) = mpsc::channel();
        std::thread::spawn(move || {
            for line in BufReader::new(stdout).lines() {
                let Ok(line) = line else { break };
                if tx.send(line).is_err() {
                    break;
                }
            }
        });
        let log = Arc::new(Mutex::new(VecDeque::new()));
        let log_writer = Arc::clone(&log);
        std::thread::spawn(move || {
            for line in BufReader::new(stderr).lines() {
                let Ok(line) = line else { break };
                let mut log = log_writer.lock().unwrap();
                if log.len() == LOG_LINES {
                    log.pop_front();
                }
                log.push_back(line);
            }
        });

        let mut engine = Engine { child, stdin, replies, log, next_id: 1, version: String::new() };
        let ready = engine.read_reply(0, START_TIMEOUT)?;
        engine.version = ready.get("version").and_then(Value::as_str).unwrap_or("?").to_string();
        Ok(engine)
    }

    /// The last lines PoB printed, for error messages.
    pub fn recent_log(&self) -> String {
        self.log.lock().unwrap().iter().cloned().collect::<Vec<_>>().join("\n")
    }

    fn read_reply(&mut self, id: u64, timeout: Duration) -> Result<Value, String> {
        loop {
            let line = match self.replies.recv_timeout(timeout) {
                Ok(line) => line,
                Err(RecvTimeoutError::Timeout) => {
                    let _ = self.child.kill();
                    return Err("Path of Building took too long to answer and was stopped.".into());
                }
                Err(RecvTimeoutError::Disconnected) => {
                    let _ = self.child.wait();
                    std::thread::sleep(Duration::from_millis(50));
                    let log = self.recent_log();
                    return Err(if log.is_empty() {
                        "Path of Building stopped unexpectedly.".into()
                    } else {
                        format!("Path of Building stopped unexpectedly. Its last output:\n{log}")
                    });
                }
            };
            let Ok(reply) = serde_json::from_str::<Value>(&line) else { continue };
            if reply.get("id").and_then(Value::as_u64) != Some(id) {
                continue;
            }
            if reply.get("ok").and_then(Value::as_bool) == Some(true) {
                return Ok(reply);
            }
            let error = reply.get("error").and_then(Value::as_str).unwrap_or("Path of Building refused the request.");
            return Err(error.to_string());
        }
    }

    /// Sends one command and waits for its reply. `args` must be a JSON object.
    pub fn call(&mut self, cmd: &str, args: Value) -> Result<Value, String> {
        self.call_within(cmd, args, CALL_TIMEOUT)
    }

    /// Like `call`, for long requests such as the build lab's explorer.
    pub fn call_within(&mut self, cmd: &str, args: Value, timeout: Duration) -> Result<Value, String> {
        let id = self.next_id;
        self.next_id += 1;
        let mut request = match args {
            Value::Object(map) => map,
            Value::Null => Default::default(),
            _ => return Err("Engine arguments must be an object.".into()),
        };
        request.insert("id".into(), json!(id));
        request.insert("cmd".into(), json!(cmd));
        let line = serde_json::to_string(&request).map_err(|e| e.to_string())?;
        writeln!(self.stdin, "{line}")
            .and_then(|_| self.stdin.flush())
            .map_err(|_| "Path of Building is no longer running.".to_string())?;
        self.read_reply(id, timeout)
    }

    /// Whether the process is still there.
    pub fn alive(&mut self) -> bool {
        matches!(self.child.try_wait(), Ok(None))
    }
}

impl Drop for Engine {
    fn drop(&mut self) {
        let _ = writeln!(self.stdin, "{{\"id\":0,\"cmd\":\"quit\"}}");
        let _ = self.stdin.flush();
        for _ in 0..20 {
            if !matches!(self.child.try_wait(), Ok(None)) {
                return;
            }
            std::thread::sleep(Duration::from_millis(25));
        }
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

/// The self-test every new PoB copy must pass before the app switches to it: PoB starts,
/// opens a blank build, picks a class, calculates a positive life total and saves.
pub fn self_test(paths: &Paths) -> Result<(), String> {
    let mut engine = Engine::start(paths)?;
    let classes = engine.call("classes", Value::Null)?;
    let class = classes["classes"][0]["name"].as_str().ok_or("Path of Building listed no classes.")?.to_string();
    let build = engine.call("new_build", json!({ "class": class }))?;
    let life = build["stats"]["Life"].as_f64().unwrap_or(0.0);
    if life <= 0.0 {
        return Err(format!("Path of Building calculated no life for a blank {class}."));
    }
    if build["nodes"].as_array().is_none_or(Vec::is_empty) {
        return Err("Path of Building allocated no starting passive.".into());
    }
    engine.call("save_xml", Value::Null)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn strips_extended_length_prefix() {
        assert_eq!(plain_path(r"\\?\C:\Users\eduar\AppData\Local\OpenExile\pob\bin"), r"C:\Users\eduar\AppData\Local\OpenExile\pob\bin");
        assert_eq!(plain_path(r"\\?\UNC\server\share\bin"), r"\\server\share\bin");
        assert_eq!(plain_path("/opt/bin"), "/opt/bin");
    }

    #[test]
    fn module_path_has_no_stray_placeholder() {
        let cpath = lua_cpath(Path::new(r"\\?\C:\App\pob\bin"));
        // Exactly one `?` per entry: the module-name placeholder.
        for entry in cpath.split(';') {
            assert_eq!(entry.matches('?').count(), 1, "{entry}");
        }
    }
}
