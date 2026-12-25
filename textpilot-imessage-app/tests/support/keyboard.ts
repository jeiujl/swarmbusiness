import { expect, type ElementHandle, type Locator, type Page } from "@playwright/test";

export type Stop = {
  /** What a screen reader would say, such as `button "Send"`. */
  name: string;
  /** At least part of it is on the screen, with nothing in front. */
  seen: boolean;
  /** It looks different from when the keyboard is somewhere else. */
  marked: boolean;
};

/** Whatever has the keyboard, and whether anyone could tell by looking. Null when nothing does. */
export async function here(page: Page): Promise<Stop | null> {
  const focused = page.locator(":focus");
  if (!(await focused.count())) return null;
  const name = (await focused.ariaSnapshot()).split("\n")[0].replace(/^- |:$/g, "");
  const el = (await focused.elementHandle()) as ElementHandle<HTMLElement>;

  const { seen, clip, caret } = await el.evaluate((it) => {
    const r = it.getBoundingClientRect();
    const left = Math.max(0, r.left - 8);
    const top = Math.max(0, r.top - 8);
    const clip = { x: left, y: top, width: Math.min(innerWidth, r.right + 8) - left, height: Math.min(innerHeight, r.bottom + 8) - top };
    const spots = [0.5, 0.2, 0.8].flatMap((x) => [0.5, 0.2, 0.8].map((y) => [r.left + r.width * x, r.top + r.height * y]));
    const seen = spots.some(([x, y]) => {
      const hit = document.elementFromPoint(x, y);
      return hit !== null && (it.contains(hit) || (hit.closest("label") as HTMLLabelElement | null)?.control === it);
    });
    return { seen, clip, caret: it.matches("textarea, input:not([type=radio], [type=checkbox], [type=range])") };
  });

  // The words change colour, a ring appears: rather than guess how, compare what's on screen with and without.
  let marked = caret;
  if (!caret && clip.width > 0 && clip.height > 0) {
    const look = () => page.screenshot({ clip, animations: "disabled" });
    const having = await look();
    await el.evaluate((it) => it.blur());
    marked = !having.equals(await look());
    await el.evaluate((it) => it.focus({ preventScroll: true }));
  }
  return { name, seen, marked };
}

/** Every stop has to have a name, be on screen and stand out. */
export function check(stop: Stop) {
  expect.soft(stop, `the keyboard is on ${stop.name}`).toEqual({ name: expect.stringMatching(/\S+ ".+"/), seen: true, marked: true });
}

/** Presses Tab until something has the keyboard, looking at every stop on the way. */
export async function tabTo(page: Page, target: Locator, key: "Tab" | "Shift+Tab" = "Tab", most = 40) {
  const passed: string[] = [];
  while (passed.length < most) {
    await page.keyboard.press(key);
    const stop = await here(page);
    if (stop) check(stop);
    if (await target.evaluate((el) => el === document.activeElement)) return;
    passed.push(stop?.name ?? "nothing");
  }
  throw new Error(`${target} can’t be reached with ${key}. Passed ${passed.join(", ")}`);
}
