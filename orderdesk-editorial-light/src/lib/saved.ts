import type { PersistStorage, StorageValue } from "zustand/middleware";

/**
 * Where the desk is saved in this browser. Every tab reads and writes the same
 * place, so a tab has to notice when another one has saved something: what it
 * holds itself is out of date from then on, and writing it would undo the work.
 */

export interface SharedStorage<S extends object> {
  storage: PersistStorage<S> | undefined;
  /** True when what is saved is not what this tab last read or wrote. */
  isBehind: () => boolean;
  /** What this tab holds is what is saved, so there is nothing to write until it changes. */
  settle: (state: S) => void;
}

/** Null where there is none, and where the browser refuses it. */
function localStore(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function sharedStorage<S extends object>(key: string): SharedStorage<S> {
  const store = localStore();
  let text: string | null = null;
  let last: S | null = null;
  const isSame = (state: S) => last !== null && (Object.keys(state) as (keyof S)[]).every((field) => state[field] === last![field]);

  // Pages are prerendered in Node, where there is nothing to save to and nothing to complain about.
  const nowhere = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  if (!store) return { storage: typeof window === "undefined" ? nowhere : undefined, isBehind: () => false, settle: () => {} };

  return {
    storage: {
      getItem: (name) => {
        text = store.getItem(name);
        return text === null ? null : (JSON.parse(text) as StorageValue<S>);
      },
      setItem: (name, value) => {
        // Moving over a line changes nothing that is saved.
        if (isSame(value.state)) return;
        const next = JSON.stringify(value);
        try {
          store.setItem(name, next);
          text = next;
          last = value.state;
        } catch {
          // Storage is full. The session carries on; it just will not be remembered.
        }
      },
      removeItem: (name) => store.removeItem(name),
    },
    isBehind: () => {
      const saved = store.getItem(key);
      return saved !== null && saved !== text;
    },
    settle: (state) => {
      last = state;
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
