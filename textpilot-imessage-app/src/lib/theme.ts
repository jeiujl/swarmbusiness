"use client";

import { useSyncExternalStore } from "react";
import { THEME_KEY as KEY } from "./theme-script";

export type Theme = "light" | "dark";

const listeners = new Set<() => void>();

export function getTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  listeners.forEach((fn) => fn());
}

export function setTheme(theme: Theme) {
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // Private mode: the theme still applies, it just won't be remembered.
  }
  apply(theme);
}

/** Flips the theme, wiping the new one in from `origin` where the browser can. */
export function toggleTheme(origin?: Element | null) {
  const next: Theme = getTheme() === "dark" ? "light" : "dark";
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!origin || calm || typeof document.startViewTransition !== "function") {
    setTheme(next);
    return;
  }
  const box = origin.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const transition = document.startViewTransition(() => setTheme(next));
  transition.ready
    .then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${reach}px at ${x}px ${y}px)`] },
        { duration: 560, easing: "cubic-bezier(0.32, 0.72, 0, 1)", pseudoElement: "::view-transition-new(root)" },
      );
    })
    .catch(() => {});
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  const media = matchMedia("(prefers-color-scheme: dark)");
  const follow = () => {
    try {
      if (localStorage.getItem(KEY)) return;
    } catch {
      // Fall through and follow the system.
    }
    apply(media.matches ? "dark" : "light");
  };
  media.addEventListener("change", follow);
  return () => {
    listeners.delete(fn);
    media.removeEventListener("change", follow);
  };
}

/** The live theme. Reads "light" on the server and until hydration. */
export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, getTheme, () => "light");
}
