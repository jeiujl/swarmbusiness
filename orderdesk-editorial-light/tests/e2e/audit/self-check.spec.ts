import { expect, test } from "@playwright/test";
import type { Finding } from "./inspect";
import { audit, settled, walkFocus, watchShifts } from "./measure";

/**
 * An audit that finds nothing is only good news if it would have found
 * something. This page has one of every flaw, next to the same thing done right.
 */
const PAGE = `<!doctype html><html lang="en"><title>Flaws</title><style>
  body { margin: 0; font: 14px/20px sans-serif; color: #0f172a }
  main { padding: 20px; width: 1000px }
  main > * { display: block; margin: 0 0 24px }
  button, a, input { font: inherit }
  .big { min-width: 120px; min-height: 44px }
  .clip { width: 120px; overflow: hidden; white-space: nowrap }
  .stack { position: relative; height: 24px }
  .stack span { position: absolute; left: 0; top: 0 }
  .lid { position: absolute; inset: 0; background: white }
  .row a { outline: none; display: inline-block }
  .row:has(a:focus-visible) { outline: 2px solid #1d4ed8 }
</style><main>
  <h1>Flaws</h1>
  <h2>Fine</h2>
  <h4>Skips a level</h4>
  <p style="font-size: 10px">Eleven is too small</p>
  <p style="color: #a8b3c4">Pale words on white</p>
  <p style="color: #475569">Dark enough on white</p>
  <p style="background: #0f172a; color: #334155">Dark on dark</p>
  <p class="clip">A long line that is cut off with no way to read it</p>
  <p class="clip" title="A long line that can be read on hover">A long line that can be read on hover</p>
  <div class="stack"><span>Two lines printed</span><span>on top of each other</span></div>
  <div style="position: relative; width: 130px"><button class="big">Under a lid</button><div class="lid"></div></div>
  <button style="width: 24px; height: 24px; padding: 0">S</button>
  <button class="big">Big enough</button>
  <button class="big"><svg width="16" height="16"></svg></button>
  <button class="big" style="outline: none">No ring</button>
  <label>Faint <input class="big" style="appearance: none; border: 1px solid #dde3ea" value="Outline"></label>
  <label>Narrow <input class="big" style="width: 130px" placeholder="Search for a hint that does not fit"></label>
  <label>Wide <input class="big" style="width: 400px" placeholder="Search for a hint with room"></label>
  <div style="height: 40px; overflow: auto"><p style="height: 40px; margin: 0">In view</p><p style="color: #a8b3c4">Scrolled away</p></div>
  <img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" width="20" height="20">
  <i id="twice"></i><i id="twice"></i>
  <p class="row"><a class="big" href="#row">The row around it lights up</a></p>
  <div><template shadowrootmode="open">
    <p style="color: #a8b3c4">Pale on the sheet</p>
    <p style="width: 120px; overflow: hidden; white-space: nowrap">Cut off on the sheet, for good</p>
    <p style="font-size: 10px">Print may be small</p>
  </template></div>
  <p>Total: $NaN</p><p>1 lines</p><p>Price \u00b7 Stock</p><p>Wait \u2014 what</p><p>Done!</p>
  <p>A seamless flow</p><p>New RFQ</p><p>RFQ-2041 is an id</p><p style="text-transform: uppercase">Shouting</p>
  <button class="big">Next \u2192</button>
  <div style="width: 1200px; height: 2px; margin: 0">&nbsp;</div>
</main></html>`;

const has = (findings: Finding[], rule: string, words: string) =>
  findings.some((f) => f.rule === rule && f.detail.includes(words));

test("the audit notices one of every flaw, and leaves the good ones alone", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1400 });
  await page.setContent(PAGE);
  await settled(page);
  const { findings: focus, stops } = await walkFocus(page);
  const findings = [...(await audit(page, { touch: true })), ...focus];

  const caught: [string, string][] = [
    ["overflow", "too wide"],
    ["cut-off", "no way to read it"],
    ["cut-off", "a hint that does not fit"],
    ["overlap", "Two lines printed"],
    ["covered", "Under a lid"],
    ["tap-target", '"S" is 24 by 24px'],
    ["small-text", "Eleven is too small"],
    ["contrast", "Pale words on white"],
    ["contrast", "Dark on dark"],
    ["contrast", "Pale on the sheet"],
    ["cut-off", "Cut off on the sheet"],
    ["field-outline", "outline of 1."],
    ["no-name", "button"],
    ["duplicate-id", "twice"],
    ["headings", "Skips a level"],
    ["image-alt", "<img>"],
    ["focus", "No ring"],
    ["broken-value", "$NaN"],
    ["plural", "1 lines"],
    ["middle-dot", "Price"],
    ["dash", "Wait"],
    ["exclamation", "Done!"],
    ["fluff", "seamless"],
    ["vocabulary", "New RFQ"],
    ["capitals", "Shouting"],
    ["arrow", "Next"],
  ];
  expect(caught.filter(([rule, words]) => !has(findings, rule, words))).toEqual([]);

  const fine = [
    "Dark enough", "read on hover", "Big enough", "RFQ-2041", '"Fine"', "with room", "In view", "Scrolled away",
    "lights up", "may be small",
  ];
  expect(findings.filter((f) => fine.some((words) => f.detail.includes(words)))).toEqual([]);
  expect(stops.length).toBeGreaterThan(6);
});

test("the audit notices things that move after the page has painted", async ({ page }) => {
  await watchShifts(page);
  await page.goto("about:blank");
  await page.setContent(`<!doctype html><title>Moves</title><h1>Moves</h1><p id="late"></p><p>Pushed down</p>`);
  await settled(page);
  await page.evaluate(() => {
    document.getElementById("late")!.style.height = "300px";
  });
  await expect
    .poll(async () => (await audit(page, { touch: false })).filter((f) => f.rule === "layout-shift").length)
    .toBeGreaterThan(0);
});
