let startedAt: Date | null = null;

/**
 * The moment this browser session started. Seed requests are dated relative to
 * it, so everything on screen agrees about what "yesterday" is, and none of them
 * moves under somebody's hands at midnight.
 *
 * Browser only. Server HTML must not contain a date that hydration would then
 * contradict; components get the day through useNow, which is null until then.
 */
export const sessionStart = (): Date => (startedAt ??= new Date());

let day: Date | null = null;
const watchers = new Set<() => void>();
const LOOK_EVERY_MS = 60_000;

/** The day it is on the desk. The same object until the calendar turns over. */
export const today = (): Date => (day ??= sessionStart());

/** Follows the calendar in a tab that stayed open overnight. */
export function checkDay() {
  const now = new Date();
  if (now.toDateString() === today().toDateString()) return;
  day = now;
  watchers.forEach((onChange) => onChange());
}

const onLook = () => {
  if (document.visibilityState === "visible") checkDay();
};
let timer: ReturnType<typeof setInterval> | undefined;

/** Tells when the day has changed. Looks once a minute, and when the tab comes to the front. */
export function watchDay(onChange: () => void): () => void {
  if (watchers.size === 0) {
    timer = setInterval(checkDay, LOOK_EVERY_MS);
    document.addEventListener("visibilitychange", onLook);
  }
  watchers.add(onChange);
  return () => {
    watchers.delete(onChange);
    if (watchers.size > 0) return;
    clearInterval(timer);
    document.removeEventListener("visibilitychange", onLook);
  };
}
