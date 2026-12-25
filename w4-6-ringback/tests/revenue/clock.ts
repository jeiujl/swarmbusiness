import { vi } from "vitest";

/** The month the screen tests read ends on this Friday, whatever the computer's calendar says. */
export const TODAY = "2026-12-18";

export const setClock = () =>
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(`${TODAY}T10:00:00`) });

// The store picks its demo day while it loads. Import this file before anything that brings it in.
setClock();
