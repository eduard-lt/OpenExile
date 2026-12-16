//! Reads the lines added to a growing log file, and nothing before them. Used by the
//! trading helper on the game's Client.txt (see docs/RULES.md): it starts at the end of
//! the file, so old chat is never read.

use std::fs::File;
use std::io::{self, Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};

/// The most read in one go. Client.txt grows by a few lines a second; after a long pause
/// (the PC slept) only the newest part is read.
const READ_LIMIT: u64 = 256 * 1024;

#[derive(Default)]
pub struct Tail {
    path: Option<PathBuf>,
    /// Where the next read starts.
    position: u64,
    /// The start of a line whose end has not been written yet.
    partial: Vec<u8>,
}

impl Tail {
    /// Forgets the file, so the next read starts again at its end.
    pub fn reset(&mut self) {
        *self = Self::default();
    }

    /// The complete lines written since the last call. The first call for a file reads
    /// nothing and only notes where the file ends.
    pub fn read(&mut self, path: &Path) -> io::Result<Vec<String>> {
        let mut file = File::open(path)?;
        let length = file.metadata()?.len();
        if self.path.as_deref() != Some(path) {
            self.path = Some(path.to_path_buf());
            self.position = length;
            self.partial.clear();
            return Ok(Vec::new());
        }
        if length < self.position {
            // The file was cut or replaced (a new game install, a cleared log): start over
            // at its new end rather than reading it all.
            self.position = length;
            self.partial.clear();
            return Ok(Vec::new());
        }
        if length - self.position > READ_LIMIT {
            self.position = length - READ_LIMIT;
            self.partial.clear();
        }
        file.seek(SeekFrom::Start(self.position))?;
        let mut bytes = Vec::new();
        file.take(length - self.position).read_to_end(&mut bytes)?;
        self.position += bytes.len() as u64;
        self.partial.extend_from_slice(&bytes);
        let Some(last) = self.partial.iter().rposition(|&byte| byte == b'\n') else {
            if self.partial.len() as u64 > READ_LIMIT {
                self.partial.clear();
            }
            return Ok(Vec::new());
        };
        let rest = self.partial.split_off(last + 1);
        let done = std::mem::replace(&mut self.partial, rest);
        Ok(String::from_utf8_lossy(&done)
            .lines()
            .map(|line| line.trim_end_matches('\r').to_string())
            .filter(|line| !line.is_empty())
            .collect())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs::{self, OpenOptions};
    use std::io::Write;

    fn temp(name: &str) -> PathBuf {
        let dir =
            std::env::temp_dir().join(format!("openexile-tail-{name}-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        dir.join("Client.txt")
    }

    fn append(path: &Path, text: &str) {
        let mut file = OpenOptions::new()
            .append(true)
            .create(true)
            .open(path)
            .unwrap();
        file.write_all(text.as_bytes()).unwrap();
    }

    #[test]
    fn starts_at_the_end_and_reads_only_new_lines() {
        let path = temp("new");
        fs::write(&path, "old line 1\r\nold line 2\r\n").unwrap();
        let mut tail = Tail::default();
        assert!(tail.read(&path).unwrap().is_empty());
        append(&path, "new line\r\n");
        assert_eq!(tail.read(&path).unwrap(), vec!["new line"]);
        assert!(tail.read(&path).unwrap().is_empty());
        fs::remove_dir_all(path.parent().unwrap()).unwrap();
    }

    #[test]
    fn waits_for_the_end_of_a_half_written_line() {
        let path = temp("partial");
        fs::write(&path, "").unwrap();
        let mut tail = Tail::default();
        tail.read(&path).unwrap();
        append(&path, "2026/12/16 @From Buyer: Hi, I would");
        assert!(tail.read(&path).unwrap().is_empty());
        append(&path, " like to buy\r\nnext");
        assert_eq!(
            tail.read(&path).unwrap(),
            vec!["2026/12/16 @From Buyer: Hi, I would like to buy"]
        );
        append(&path, "\r\n");
        assert_eq!(tail.read(&path).unwrap(), vec!["next"]);
        fs::remove_dir_all(path.parent().unwrap()).unwrap();
    }

    #[test]
    fn a_shorter_file_starts_over_at_its_end() {
        let path = temp("cut");
        fs::write(&path, "a long first line\r\n").unwrap();
        let mut tail = Tail::default();
        tail.read(&path).unwrap();
        fs::write(&path, "short\r\n").unwrap();
        assert!(tail.read(&path).unwrap().is_empty());
        append(&path, "after\r\n");
        assert_eq!(tail.read(&path).unwrap(), vec!["after"]);
        fs::remove_dir_all(path.parent().unwrap()).unwrap();
    }

    #[test]
    fn a_large_jump_reads_only_the_newest_part() {
        let path = temp("jump");
        fs::write(&path, "").unwrap();
        let mut tail = Tail::default();
        tail.read(&path).unwrap();
        let filler = "x".repeat(99) + "\n";
        append(&path, &filler.repeat(5000));
        append(&path, "last\n");
        let lines = tail.read(&path).unwrap();
        assert_eq!(lines.last().map(String::as_str), Some("last"));
        assert!(lines.len() < 2700);
        fs::remove_dir_all(path.parent().unwrap()).unwrap();
    }

    #[test]
    fn a_missing_file_is_an_error() {
        let mut tail = Tail::default();
        assert!(tail.read(Path::new("/no/such/Client.txt")).is_err());
    }
}
