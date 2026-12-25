/**
 * The call every demo opens with, at normal speed and with nothing skipped. The eight seconds are the
 * promise a rep makes out loud, so they are timed by the browser's own clock.
 */
import assert from "node:assert/strict";
import { describe } from "node:test";
import { SHOPS, at, open, scene, textOf } from "./support/app.mjs";
import { ending, key, monthOnScreen } from "./support/simulator.mjs";

/** What the clock beside the track has to stop at, and what it takes for a viewer. */
const TEXT_BACK_SEC = { northline: 8, summit: 7, redcedar: null };
const TOLERANCE_SEC = 0.35;
/** From the press to the ending. DEMO.md is written to fit. */
const SHORTEST_SEC = 28;
const LONGEST_SEC = 48;

/** Notes the moment each station on the track gets its time, by the clock the browser draws with. */
function recordStations(page) {
  return page.evaluate(() => {
    const track = document.querySelector('[aria-label="Recovery track"]');
    const marks = { pressed: null, lit: [], over: null };
    window.__marks = marks;
    addEventListener("click", () => (marks.pressed ??= performance.now()), {
      once: true,
      capture: true,
    });
    new MutationObserver(() => {
      const lit = track.querySelectorAll("li time").length;
      while (marks.lit.length < lit) marks.lit.push(performance.now());
      const done = [...document.querySelectorAll("button")].some((each) =>
        each.textContent.includes("Play it again"),
      );
      if (done) marks.over ??= performance.now();
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
  });
}

// Mostly waiting, so the three are watched side by side.
describe("At normal speed", { concurrency: SHOPS.length }, () => {
  for (const { id, short } of SHOPS) {
    scene(
      `${short}'s first call at normal speed`,
      { size: "desktop", motion: true, timeout: 150_000 },
      async ({ page }) => {
        await open(page, at("/", id));
        const before = await monthOnScreen(page);
        await recordStations(page);
        await key(page, "Simulate missed call").click();
        await key(page, "Play it again").waitFor({ timeout: 90_000 });

        const { pressed, lit, over } = await page.evaluate(() => window.__marks);
        const waited = (lit[1] - lit[0]) / 1000;
        const track = page.getByRole("region", { name: "Recovery track" });
        const said = Number(/([\d.]+)\ss/.exec(await textOf(track))?.[1]);
        const promised = TEXT_BACK_SEC[id] ?? said;
        assert.equal(said, promised, "The clock stopped at another number");
        assert.ok(
          Math.abs(waited - promised) <= TOLERANCE_SEC,
          `The text went out after ${waited.toFixed(2)} s, not ${promised} s`,
        );
        const whole = (over - pressed) / 1000;
        assert.ok(
          whole >= SHORTEST_SEC && whole <= LONGEST_SEC,
          `The call took ${whole.toFixed(1)} s, which does not fit the script`,
        );

        const end = await ending(page);
        assert.equal(end.month.booked, before.booked + 1);
        assert.equal(end.month.revenue, before.revenue + end.value);
        if (id !== "northline") return;

        // Word for word what DEMO.md has the rep say.
        const times = await track
          .locator("time")
          .evaluateAll((all) => all.map((each) => each.dateTime.slice(11)));
        assert.deepEqual(times.slice(0, 2), ["19:42:10", "19:42:18"]);
        assert.equal(end.jobNumber, "NL-4131");
        assert.equal(end.value, 650);
        assert.match(
          end.headline,
          /Booked for 8:30 PM tonight\. That makes 32 recovered jobs this month\./,
        );
        assert.equal(end.month.revenue, 17_825);
        assert.match(end.order, /Marco/);
        assert.match(end.order, /burst/i);
        assert.match(end.thread, /8:30 PM/);
        assert.match(end.thread, /9:15 PM/);
      },
    );
  }
});
