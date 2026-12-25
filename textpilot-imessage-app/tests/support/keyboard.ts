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
  const el = (await focused.elementHandle()) as ElementHandle<HTMLElement>;
  const spoken = (await focused.ariaSnapshot()).split("\n")[0].replace(/^- |:$/g, "");
  // Playwright has no role for these, though every screen reader does.
  const name = (await el.evaluate((it) => it.matches("summary"))) ? spoken.replace(/^text: (.+)$/, 'question "$1"') : spoken;

  const measure = () => el.evaluate(async (it) => {
    // The page glides to whatever gets the keyboard, so look once it has arrived.
    let at = "";
    for (let still = 0, frames = 0; still < 3 && frames < 150; frames++) {
      await new Promise(requestAnimationFrame);
      const { x, y } = it.getBoundingClientRect();
      still = at === `${x} ${y}` ? still + 1 : 0;
      at = `${x} ${y}`;
    }
    const r = it.getBoundingClientRect();
    const left = Math.max(0, r.left - 8);
    const top = Math.max(0, r.top - 8);
    const clip = { x: left, y: top, width: Math.min(innerWidth, r.right + 8) - left, height: Math.min(innerHeight, r.bottom + 8) - top };
    const spots = [0.5, 0.2, 0.8].flatMap((x) => [0.5, 0.2, 0.8].map((y) => [r.left + r.width * x, r.top + r.height * y]));
    // A slider or a switch is often invisible itself, with what you see drawn around it.
    const drawn = getComputedStyle(it).opacity === "0" ? it.parentElement! : it;
    const seen = spots.some(([x, y]) => {
      const hit = document.elementFromPoint(x, y);
      return hit !== null && (drawn.contains(hit) || (hit.closest("label") as HTMLLabelElement | null)?.control === it);
    });
    return { seen, clip, caret: it.matches("textarea, input:not([type=radio], [type=checkbox], [type=range])") };
  });

  const look = async (clip: { x: number; y: number; width: number; height: number }) => {
    // A picture shows the last frame there was, so make sure there's been one since.
    await el.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    return page.screenshot({ clip, animations: "disabled" });
  };

  // The words change colour, a ring appears: rather than guess how, compare what's on screen with and without.
  let { seen, clip, caret: marked } = await measure();
  for (let tries = 0; !marked && tries < 3 && clip.width > 0 && clip.height > 0; tries++) {
    const having = await look(clip);
    await el.evaluate((it) => it.blur());
    marked = !having.equals(await look(clip));
    await el.evaluate((it) => it.focus({ preventScroll: true }));
    // No difference may only mean it was on the move: the phone makes room when the companion comes out.
    if (!marked) ({ seen, clip } = await measure());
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
