/**
 * A Wednesday, so “Friday” is two days off, and not the day the server renders
 * with: if the visitor's own date never made it onto the page, tests notice.
 */
export const TODAY = "2026-03-11T10:00:00-07:00";

/** Runs in the page before anything else. Moves the calendar; time still passes at its normal speed. */
export function startOn(iso: string) {
  const Real = Date;
  const shift = new Real(iso).getTime() - Real.now();
  const now = () => Real.now() + shift;
  globalThis.Date = new Proxy(Real, {
    construct: (target, args: [], self) => Reflect.construct(target, args.length ? args : [now()], self),
    apply: () => new Real(now()).toString(),
    get: (target, key) => (key === "now" ? now : Reflect.get(target, key)),
  });
}
