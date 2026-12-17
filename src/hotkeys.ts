// Turns key presses into the text the settings file stores, such as "Ctrl+Shift+F6".

const MODIFIER_CODES = /^(Control|Shift|Alt|Meta)(Left|Right)$/;

export type Capture = { kind: "wait" } | { kind: "cancel" } | { kind: "set"; keys: string };

export function capture(event: KeyboardEvent): Capture {
  const modifiers = [
    event.ctrlKey && "Ctrl",
    event.altKey && "Alt",
    event.shiftKey && "Shift",
    event.metaKey && "Super",
  ].filter((name): name is string => Boolean(name));

  if (MODIFIER_CODES.test(event.code)) return { kind: "wait" };
  if (modifiers.length === 0) {
    if (event.code === "Escape") return { kind: "cancel" };
    if (event.code === "Backspace" || event.code === "Delete") return { kind: "set", keys: "" };
  }
  return { kind: "set", keys: [...modifiers, event.code].join("+") };
}

/** Same rule as `label` in src-tauri/src/hotkeys.rs. */
export function label(keys: string): string {
  return keys
    .split("+")
    .map((part) => (part === "Backquote" ? "`" : part.replace(/^(Key|Digit)/, "")))
    .join("+");
}
