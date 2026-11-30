//! Save the clipboard, wait for the game to write to it, read the text, put the old
//! content back. Saved content stays in memory and is dropped right after.

use std::thread::sleep;
use std::time::{Duration, Instant};

use windows::Win32::Foundation::{GlobalFree, HANDLE, HGLOBAL};
use windows::Win32::System::DataExchange::{
    CloseClipboard, EmptyClipboard, EnumClipboardFormats, GetClipboardData,
    GetClipboardSequenceNumber, OpenClipboard, SetClipboardData,
};
use windows::Win32::System::Memory::{
    GlobalAlloc, GlobalLock, GlobalSize, GlobalUnlock, GMEM_MOVEABLE,
};
use windows::Win32::System::Ole::{
    CF_BITMAP, CF_DSPBITMAP, CF_DSPENHMETAFILE, CF_DSPMETAFILEPICT, CF_ENHMETAFILE, CF_GDIOBJLAST,
    CF_METAFILEPICT, CF_OWNERDISPLAY, CF_PALETTE, CF_PRIVATEFIRST, CF_UNICODETEXT,
};

/// One clipboard format and its bytes.
pub struct Entry {
    format: u32,
    bytes: Vec<u8>,
}

/// Holds the clipboard open and closes it when dropped.
struct Open;

impl Open {
    /// Another program may hold the clipboard for a moment, so retry briefly.
    fn new() -> Option<Self> {
        for _ in 0..20 {
            if unsafe { OpenClipboard(None) }.is_ok() {
                return Some(Open);
            }
            sleep(Duration::from_millis(10));
        }
        None
    }
}

impl Drop for Open {
    fn drop(&mut self) {
        let _ = unsafe { CloseClipboard() };
    }
}

/// These formats are GDI handles, not memory blocks, so their bytes cannot be copied.
/// Images are still kept: Windows also offers them as CF_DIB.
fn is_handle_format(format: u32) -> bool {
    [
        CF_BITMAP,
        CF_DSPBITMAP,
        CF_DSPENHMETAFILE,
        CF_DSPMETAFILEPICT,
        CF_ENHMETAFILE,
        CF_METAFILEPICT,
        CF_OWNERDISPLAY,
        CF_PALETTE,
    ]
    .iter()
    .any(|f| u32::from(f.0) == format)
        // Program-private and GDI-object ranges: their handles need not be memory blocks.
        || (u32::from(CF_PRIVATEFIRST.0)..=u32::from(CF_GDIOBJLAST.0)).contains(&format)
}

fn read(format: u32) -> Option<Vec<u8>> {
    unsafe {
        let memory = HGLOBAL(GetClipboardData(format).ok()?.0);
        let size = GlobalSize(memory);
        let data = GlobalLock(memory) as *const u8;
        if data.is_null() {
            return None;
        }
        let bytes = std::slice::from_raw_parts(data, size).to_vec();
        let _ = GlobalUnlock(memory);
        Some(bytes)
    }
}

fn write(entry: &Entry) -> windows::core::Result<()> {
    unsafe {
        let memory = GlobalAlloc(GMEM_MOVEABLE, entry.bytes.len())?;
        let data = GlobalLock(memory) as *mut u8;
        if data.is_null() {
            let _ = GlobalFree(Some(memory));
            return Err(windows::core::Error::from_win32());
        }
        std::ptr::copy_nonoverlapping(entry.bytes.as_ptr(), data, entry.bytes.len());
        let _ = GlobalUnlock(memory);
        // On success Windows owns the memory; on failure it is still ours to free.
        if let Err(error) = SetClipboardData(entry.format, Some(HANDLE(memory.0))) {
            let _ = GlobalFree(Some(memory));
            return Err(error);
        }
        Ok(())
    }
}

/// Copies every format currently on the clipboard. `None` if it could not be opened.
pub fn save() -> Option<Vec<Entry>> {
    let _open = Open::new()?;
    let mut entries = Vec::new();
    let mut format = 0;
    loop {
        format = unsafe { EnumClipboardFormats(format) };
        if format == 0 {
            return Some(entries);
        }
        if is_handle_format(format) {
            continue;
        }
        if let Some(bytes) = read(format) {
            entries.push(Entry { format, bytes });
        }
    }
}

/// Replaces the clipboard with the saved content. Returns false if anything was lost.
pub fn restore(entries: &[Entry]) -> bool {
    let Some(_open) = Open::new() else {
        return false;
    };
    if unsafe { EmptyClipboard() }.is_err() {
        return false;
    }
    // Keep going after a failure so as much as possible comes back.
    let mut complete = true;
    for entry in entries {
        complete &= write(entry).is_ok();
    }
    complete
}

/// Changes every time any program writes to the clipboard. Does not read it.
pub fn sequence() -> u32 {
    unsafe { GetClipboardSequenceNumber() }
}

pub fn wait_for_change(since: u32, timeout: Duration) -> bool {
    let start = Instant::now();
    while sequence() == since {
        if start.elapsed() > timeout {
            return false;
        }
        sleep(Duration::from_millis(10));
    }
    // Let the writer finish adding formats and close the clipboard.
    sleep(Duration::from_millis(30));
    true
}

pub fn text() -> Option<String> {
    let _open = Open::new()?;
    let bytes = read(CF_UNICODETEXT.0.into())?;
    let wide: Vec<u16> = bytes
        .chunks_exact(2)
        .map(|pair| u16::from_le_bytes([pair[0], pair[1]]))
        .take_while(|unit| *unit != 0)
        .collect();
    Some(String::from_utf16_lossy(&wide))
}

/// Puts text on the clipboard, replacing what was there. Used when the user picks a saved
/// search: they asked for it to be copied, so nothing is put back afterwards.
pub fn set_text(text: &str) -> bool {
    let Some(_open) = Open::new() else {
        return false;
    };
    if unsafe { EmptyClipboard() }.is_err() {
        return false;
    }
    let bytes = text
        .encode_utf16()
        .chain(std::iter::once(0))
        .flat_map(u16::to_le_bytes)
        .collect();
    write(&Entry {
        format: CF_UNICODETEXT.0.into(),
        bytes,
    })
    .is_ok()
}
