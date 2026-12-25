import { createJSONStorage, type PersistStorage, type StateStorage } from "zustand/middleware";

/**
 * localStorage that never throws. Where the browser blocks it, or it is full, choices last until
 * the page closes and nothing else breaks.
 */
const forgiving: StateStorage = {
  getItem: (name) => attempt(() => localStorage.getItem(name)),
  setItem: (name, value) => void attempt(() => localStorage.setItem(name, value)),
  removeItem: (name) => void attempt(() => localStorage.removeItem(name)),
};

function attempt<T>(action: () => T): T | null {
  try {
    return action();
  } catch {
    return null;
  }
}

export function browserStorage<T>(): PersistStorage<T> | undefined {
  return createJSONStorage<T>(() => forgiving);
}

export type Checks<T> = { [K in keyof T]: (value: unknown) => boolean };

/**
 * The saved values this version still understands. A browser can hold choices from an older version,
 * and one that no longer exists would otherwise break every visit.
 */
export function stillValid<T extends object>(saved: unknown, checks: Checks<T>): Partial<T> {
  if (typeof saved !== "object" || saved === null) return {};
  return Object.fromEntries(
    Object.entries(saved).filter(([key, value]) => checks[key as keyof T]?.(value)),
  ) as Partial<T>;
}

export const isText = (value: unknown): value is string => typeof value === "string";
export const isFlag = (value: unknown): value is boolean => typeof value === "boolean";

export function isOneOf<T>(options: readonly T[]): (value: unknown) => value is T {
  return (value): value is T => options.includes(value as T);
}

export function isListOf(check: (value: unknown) => boolean): (value: unknown) => boolean {
  return (value) => Array.isArray(value) && value.every(check);
}

export function isRecordOf(check: (value: unknown) => boolean): (value: unknown) => boolean {
  return (value) =>
    typeof value === "object" && value !== null && Object.values(value).every(check);
}
