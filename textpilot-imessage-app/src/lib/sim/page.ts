import { SCENARIOS } from "./data";
import { sim, type DrawerSection, type Origin } from "./store";
import type { ScenarioId } from "./types";

/*
 * For everything outside the phone. The page never talks to the runner itself:
 * it says "send this", and this decides which thread the text lands in.
 */

/** Below this the phone frame gives way to full-screen Messages. */
export const SMALL_SCREEN = "(max-width: 1023px)";

/** From here up there is room for the companion beside the phone. */
export const WIDE_SCREEN = "(min-width: 1280px)";

const matches = (query: string) => typeof window !== "undefined" && matchMedia(query).matches;
export const isSmallScreen = () => matches(SMALL_SCREEN);
export const isWideScreen = () => matches(WIDE_SCREEN);

export function originOf(el: Element): Origin {
  const { x, y, width, height } = el.getBoundingClientRect();
  return { x, y, width, height };
}

/** Bring a thread on screen: full-screen Messages on a phone, the dock when the big phone has scrolled away. */
export function showThread() {
  const s = sim();
  if (isSmallScreen()) s.setImmersive(true);
  else if (!s.phoneInView) s.setDock(true);
}

/** Send a text from the page. It leaves from `el` and lands in the thread. */
export function textFromPage(text: string, options: { el?: Element | null; scenario?: ScenarioId } = {}) {
  const from = options.el ? originOf(options.el) : undefined;
  showThread();
  sim().send(text, { from, scenario: options.scenario });
}

/** Open the companion wherever it fits: beside the phone if that's on screen, otherwise as a sheet. */
export function showCompanion(section?: DrawerSection) {
  const s = sim();
  if (isWideScreen() && s.phoneInView) s.setTray(true);
  else s.setDrawer(true, section);
}

/** Open the companion at one memory, nudge, event or task, and light it up. */
export function showItem(id: string) {
  showCompanion();
  sim().focusItem(id);
}

export const playFromPage = (id: ScenarioId, el?: Element | null) => textFromPage(SCENARIOS[id].text, { el, scenario: id });
