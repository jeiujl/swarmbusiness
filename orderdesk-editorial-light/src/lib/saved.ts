import { create } from "zustand";
import type { PersistStorage, StateStorage, StorageValue } from "zustand/middleware";

/**
 * Where the desk is saved in this browser. Every tab reads and writes the same
 * place, so a tab has to notice when another one has saved something: what it
 * holds itself is out of date from then on, and writing it would undo the work.
 *
 * A tab can also play on a copy. Then it reads and writes that, in a place no
 * other tab sees, and the desk itself is left alone until the copy is dropped.
 */

export interface SharedStorage<S extends object> {
  storage: PersistStorage<S>;
  /** True when what is saved is not what this tab last read or wrote. */
  isBehind: () => boolean;
  /** What was saved when this tab last looked, while it holds more than that because the browser is full. Otherwise null. */
  unsaved: () => S | null;
  /** What this tab holds is what is saved, so there is nothing to write until it changes. Unless saved says otherwise. */
  settle: (state: S, saved?: S | null) => void;
  /** True also after a reload in the middle. */
  isCopy: () => boolean;
  copy: (state: S) => void;
  /** Back to what every tab shares. The store still holds the copy until it is told otherwise. */
  dropCopy: () => void;
  /** Takes away what every tab shares, from behind a copy. */
  forget: () => void;
}

type Kind = "localStorage" | "sessionStorage";

/** Null where there is none, and where the browser refuses it. */
function boxOf(kind: Kind): Storage | null {
  try {
    return typeof window === "undefined" ? null : window[kind];
  } catch {
    return null;
  }
}

/** noRoom: something was not saved, because this browser is full or keeps nothing. */
export const useRemembering = create<{ noRoom: boolean }>(() => ({ noRoom: false }));

/**
 * Text kept in this browser. Never throws: work goes on where it cannot be
 * remembered. extra is something whoever keeps it says so about in words of
 * their own when it does not fit.
 */
export function box(kind: Kind, extra = false) {
  const get = (key: string): string | null => {
    try {
      return boxOf(kind)?.getItem(key) ?? null;
    } catch {
      return null;
    }
  };
  const set = (key: string, text: string): boolean => {
    try {
      const store = boxOf(kind);
      if (store) {
        store.setItem(key, text);
        return true;
      }
    } catch {
      // Said below.
    }
    if (!extra && typeof window !== "undefined") useRemembering.setState({ noRoom: true });
    return false;
  };
  const remove = (key: string) => {
    try {
      boxOf(kind)?.removeItem(key);
    } catch {
      // Then there is nothing kept either.
    }
  };
  return { get, set, remove };
}

export function parsed(text: string | null): unknown {
  try {
    return text === null ? null : JSON.parse(text);
  } catch {
    return null;
  }
}

/** For the small stores that keep something of their own. What is not JSON counts as nothing. */
export function smallStorage(kind: Kind): StateStorage {
  const { get, set, remove } = box(kind);
  return {
    getItem: (key) => {
      const text = get(key);
      return parsed(text) === null ? null : text;
    },
    setItem: (key, text) => void set(key, text),
    removeItem: remove,
  };
}

export function sharedStorage<S extends object>(key: string): SharedStorage<S> {
  const desk = box("localStorage");
  const own = box("sessionStorage");
  const copyKey = `${key}-copy`;
  let playing = own.get(copyKey) !== null;
  let text: string | null = null;
  let last: S | null = null;
  let isAhead = false;
  const isSame = (state: S) => last !== null && (Object.keys(state) as (keyof S)[]).every((field) => state[field] === last![field]);

  return {
    storage: {
      getItem: (name) => {
        if (playing) return parsed(own.get(copyKey)) as StorageValue<S> | null;
        text = desk.get(name);
        return parsed(text) as StorageValue<S> | null;
      },
      setItem: (name, value) => {
        // Moving over a line changes nothing that is saved.
        if (isSame(value.state)) {
          isAhead = false;
          return;
        }
        const next = JSON.stringify(value);
        isAhead = playing ? !own.set(copyKey, next) : !desk.set(name, next);
        if (isAhead) return;
        if (!playing) text = next;
        last = value.state;
      },
      removeItem: desk.remove,
    },
    isBehind: () => {
      if (playing) return false;
      const saved = desk.get(key);
      return saved !== null && saved !== text;
    },
    unsaved: () => (isAhead && !playing ? last : null),
    settle: (state, saved = null) => {
      last = saved ?? state;
      isAhead = saved !== null;
    },
    isCopy: () => playing,
    copy: (state) => {
      playing = true;
      own.set(copyKey, JSON.stringify({ state, version: 1 }));
    },
    dropCopy: () => {
      playing = false;
      own.remove(copyKey);
    },
    forget: () => {
      desk.remove(key);
      text = null;
    },
  };
}

const isPlain = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

/**
 * The saved value, keeping every part of what we have that says the same. What
 * did not change stays the same object, so nothing that depends on it is drawn again.
 */
export function keepSame<T>(have: unknown, saved: T): T {
  if (Object.is(have, saved)) return saved;
  if (!isPlain(have) || !isPlain(saved) || Array.isArray(have) !== Array.isArray(saved)) return saved;
  const keys = Object.keys(saved);
  const next = Object.fromEntries(keys.map((key) => [key, keepSame(have[key], saved[key])]));
  const before = Object.keys(have).filter((key) => have[key] !== undefined);
  const same = before.length === keys.length && keys.every((key) => next[key] === have[key]);
  if (same) return have as T;
  return (Array.isArray(saved) ? keys.map((key) => next[key]) : next) as T;
}
