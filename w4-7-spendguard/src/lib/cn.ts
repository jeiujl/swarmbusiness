import { clsx, type ClassValue } from "clsx";

/** Joins class names. Put the caller's `className` last. */
export function cn(...values: ClassValue[]): string {
  return clsx(values);
}
