// How the overlay colours a message from the Rust side (src-tauri/src/item_copy.rs and
// trade_search.rs). Only the colour and icon depend on this; the words are shown as sent.
// A message this does not know stays neutral.

export type Tone = "ok" | "warn" | "error" | "info";

// Checked in this order: a message that did nothing is an error even if it also mentions
// the clipboard; one that still got the player there is a warning even if a reason inside
// it says "failed".
const NOTHING_DONE = [/^No trade search/i, /copied nothing/i, /not text/i, /^Price check failed/i];
const WARN = [/could NOT/, /far under the exchange/, /Exchange price unknown/, /instead/i, /left out/i, /Loose match/, /could not be read/i, /nothing listed/i];
const FAILED = [/^Could not/i, /failed/i];
const OK = [/^Item copied/i, /^Trade search opened/i, /^Price check: /i, /^Temple read\./];

const any = (patterns: RegExp[], message: string) => patterns.some((pattern) => pattern.test(message));

export function reportTone(message: string): Tone {
  // The words after it are a player's name and an item, which must not change the colour.
  if (message.startsWith("Trade whisper: ")) return "info";
  // Currency still got its answer, even when the reason after it says the trade site failed.
  if (message.startsWith("Exchange price only")) return "info";
  if (any(NOTHING_DONE, message)) return "error";
  if (any(WARN, message)) return "warn";
  if (any(FAILED, message)) return "error";
  if (any(OK, message)) return "ok";
  return "info";
}

/** "F6 show/hide · F7 copy hovered item" as pairs of keys and what they do. */
export function keyHelp(keys: string): { keys: string; does: string }[] {
  return keys
    .split(" · ")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const space = part.indexOf(" ");
      return space === -1 ? { keys: part, does: "" } : { keys: part.slice(0, space), does: part.slice(space + 1) };
    });
}
