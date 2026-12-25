/**
 * Keyboard shortcuts as plain data. Keys are written the way people say them: "mod+k" is Command K on a
 * Mac and Control K everywhere else, "?" is whatever types a question mark, and "g b" is one key after
 * the other.
 */
export interface Shortcut {
  keys: string;
  /** What it does, as the list of shortcuts puts it: "Open the dispatch board". */
  label: string;
  /** Heading it goes under in that list. */
  group: string;
  run: () => void;
  /** Also works while a dialog is open. Left out, the dialog has the keyboard to itself. */
  inDialogs?: boolean;
  /** Goes on for as long as the key is held, as moving down a list should. */
  repeats?: boolean;
}

/** The parts of a keyboard event that say what was pressed. */
export type Press = Pick<
  KeyboardEvent,
  "key" | "code" | "metaKey" | "ctrlKey" | "altKey" | "shiftKey"
>;

const NAMED: Readonly<Record<string, string>> = {
  " ": "space",
  arrowleft: "left",
  arrowright: "right",
  arrowup: "up",
  arrowdown: "down",
  escape: "esc",
};

/** What was pressed, in the spelling used by `Shortcut.keys`. Null for a lone Shift or Control. */
export function pressed(event: Press, mac: boolean): string | null {
  const { key, code } = event;
  if (["Shift", "Control", "Alt", "Meta", "AltGraph", "Dead", "Unidentified"].includes(key)) {
    return null;
  }
  // On a Greek or Cyrillic layout the K key types something else, and is still the K key.
  const latin = /^Key([A-Z])$/.exec(code)?.[1];
  const isLetter = /^\p{L}$/u.test(key);
  const typed = isLetter && latin && !/^[a-z]$/i.test(key) ? latin : key;
  const name = NAMED[typed.toLowerCase()] ?? typed.toLowerCase();

  const mod = mac ? event.metaKey : event.ctrlKey;
  const other = mac ? event.ctrlKey : event.metaKey;
  // Combinations with the other key belong to the browser or the computer.
  if (other) return null;
  return [
    ...(mod ? ["mod"] : []),
    ...(event.altKey ? ["alt"] : []),
    // Shift is part of how "?" is typed. It only counts beside a letter or a named key.
    ...(event.shiftKey && (isLetter || name.length > 1) ? ["shift"] : []),
    name,
  ].join("+");
}

/** Shortcuts without Command, Control or Alt. People who dictate or use a switch turn these off. */
export function isSingleKey(keys: string): boolean {
  return !/\b(mod|alt)\+/.test(keys) && keys !== "esc";
}

const SHOWN: Readonly<Record<string, string>> = {
  space: "Space",
  esc: "Esc",
  enter: "Enter",
  tab: "Tab",
  backspace: "Backspace",
  delete: "Delete",
  home: "Home",
  end: "End",
  pageup: "Page Up",
  pagedown: "Page Down",
  left: "←",
  right: "→",
  up: "↑",
  down: "↓",
};

/** The key caps to draw, one list for each press: "g b" is two presses of one cap. */
export function keyCaps(keys: string, mac: boolean): string[][] {
  const held: Readonly<Record<string, string>> = mac
    ? { mod: "⌘", alt: "⌥", shift: "⇧" }
    : { mod: "Ctrl", alt: "Alt", shift: "Shift" };
  return keys
    .split(" ")
    .map((press) => split(press).map((part) => held[part] ?? SHOWN[part] ?? part.toUpperCase()));
}

/** The same keys in words, for a screen reader or a tooltip: "Control K", "G then B". */
export function spokenKeys(keys: string, mac: boolean): string {
  const said: Readonly<Record<string, string>> = {
    mod: mac ? "Command" : "Control",
    alt: mac ? "Option" : "Alt",
    shift: "Shift",
    left: "Left arrow",
    right: "Right arrow",
    up: "Up arrow",
    down: "Down arrow",
    esc: "Escape",
    "?": "Question mark",
    "/": "Slash",
  };
  return keys
    .split(" ")
    .map((press) =>
      split(press)
        .map((part) => said[part] ?? SHOWN[part] ?? part.toUpperCase())
        .join(" "),
    )
    .join(" then ");
}

/** For the `aria-keyshortcuts` attribute. Empty for a sequence, which the attribute cannot express. */
export function ariaKeys(keys: string, mac: boolean): string | undefined {
  if (keys.includes(" ")) return undefined;
  const names: Readonly<Record<string, string>> = {
    mod: mac ? "Meta" : "Control",
    alt: "Alt",
    shift: "Shift",
    esc: "Escape",
    left: "ArrowLeft",
    right: "ArrowRight",
    up: "ArrowUp",
    down: "ArrowDown",
  };
  return split(keys)
    .map((part) => names[part] ?? SHOWN[part]?.replace(" ", "") ?? part.toUpperCase())
    .join("+");
}

/** "mod+k" is two keys held together. "+" on its own is the plus key. */
function split(press: string): string[] {
  return press === "+" ? ["+"] : press.split("+");
}
