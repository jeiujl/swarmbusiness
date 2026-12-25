import { audit, type Rule } from "../support/audit";
import { expect, test } from "../support/test";

/*
 * The layout audit judges every other page, so it gets judged first: each rule
 * has to notice its own mistake and leave good markup alone.
 */

const page = (body: string, css = "") => `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width"><style>
  * { box-sizing: border-box; margin: 0 }
  body { font: 16px/1.4 Arial, sans-serif; padding: 20px }
  button { height: 48px; padding: 0 16px }
  ${css}
</style></head><body><h1>Sample</h1>${body}</body></html>`;

const flawed: { rule: Rule; what: string; html: string }[] = [
  { rule: "sideways-scroll", what: "a box wider than the page", html: page(`<div style="width: 3000px">Wide</div>`) },
  {
    rule: "sideways-scroll",
    what: "a list that scrolls both ways",
    html: page(`<div style="width: 200px; height: 100px; overflow: auto"><div style="width: 260px; height: 400px">Tall</div></div>`),
  },
  { rule: "sideways-scroll", what: "something invisible past the edge", html: page(`<div style="position: absolute; top: 0; left: 0; width: 3000px; height: 9px; visibility: hidden"></div>`) },
  { rule: "cut-by-screen", what: "text running off the side", html: page(`<div style="position: absolute; right: -40px; top: 200px">Over the edge</div>`, "html { overflow-x: clip }") },
  { rule: "cut-text", what: "a box too short for its line", html: page(`<div style="height: 12px; overflow: hidden">Typography</div>`) },
  { rule: "cut-text", what: "a headline set so tight its tails are gone", html: page(`<div style="overflow: hidden"><p style="font: 64px/1 Arial, sans-serif">Typography</p></div>`) },
  { rule: "cut-text", what: "a box too narrow for its line", html: page(`<div style="width: 60px; overflow: hidden; white-space: nowrap">Reservation at eight</div>`) },
  { rule: "cut-text", what: "a hint longer than its field", html: page(`<input aria-label="Email" placeholder="you@example.com" style="width: 60px">`) },
  { rule: "text-outside-box", what: "a label wider than its button", html: page(`<button style="width: 90px; white-space: nowrap; background: #eee">Remind me tomorrow morning</button>`) },
  {
    rule: "text-over-text",
    what: "two lines in the same place",
    html: page(`<div style="position: relative; height: 40px"><p style="position: absolute; top: 4px">Dinner at eight</p><p style="position: absolute; top: 8px">Lunch at noon</p></div>`),
  },
  {
    rule: "text-hidden",
    what: "a line half behind a solid box",
    html: page(`<div style="position: relative; width: 300px"><p>Nothing yet, but soon</p><div style="position: absolute; left: 60px; top: -4px; width: 200px; height: 34px; background: #07f"></div></div>`),
  },
  {
    rule: "covered",
    what: "a button under a see-through sheet",
    html: page(`<div style="position: relative; width: 200px"><button>Book it</button><div style="position: absolute; inset: 0"></div></div>`),
  },
  {
    rule: "slides-over",
    what: "something pinned that doesn’t stop where its neighbour does",
    html: page(`<div style="display: grid; grid-template-columns: 90px 90px"><div style="position: sticky; top: 10px; align-self: start; height: 300px; background: #eee">Poster</div><div style="height: 900px">Choices</div><p>What comes after</p></div><div style="height: 2000px"></div>`),
  },
  { rule: "overlap", what: "two buttons sharing a corner", html: page(`<button>One button</button><button style="margin-left: -20px">Another button</button>`) },
  { rule: "small-target", what: "a tiny button", html: page(`<button aria-label="Close" style="width: 16px; height: 16px; padding: 0"></button>`) },
  {
    rule: "hidden-focus",
    what: "a closed drawer you can still tab into",
    html: page(`<a href="#x">Skip</a><div style="position: fixed; left: 0; top: 0; transform: translateX(-400px)"><button>In the drawer</button></div>`),
  },
  { rule: "image", what: "a picture with no alt or size", html: page(`<img src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7">`) },
  { rule: "headings", what: "a skipped level", html: page(`<h3>Too deep</h3>`) },
  { rule: "headings", what: "two main headings", html: page(`<h1>Again</h1>`) },
  { rule: "duplicate-id", what: "one id on two things", html: page(`<p id="a">One</p><p id="a">Two</p>`) },
];

const fine: { what: string; html: string }[] = [
  { what: "a long page", html: page(`<div style="height: 4000px">Tall</div><button>At the end</button>`) },
  { what: "a carousel", html: page(`<div style="display: flex; overflow-x: auto; width: 300px">${"<button style='flex: none'>A card to swipe to</button>".repeat(6)}</div>`) },
  { what: "a scrolling list with lines half out of view", html: page(`<div tabindex="0" style="height: 90px; overflow-y: auto">${"<p>Another line in the list</p>".repeat(20)}</div>`) },
  { what: "text shortened on purpose", html: page(`<p style="width: 120px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis">A sentence that goes on for a while</p>`) },
  { what: "a tight headline whose letters all fit", html: page(`<div style="overflow: hidden"><p style="font: 64px/1 Arial, sans-serif">Text it</p></div>`) },
  {
    what: "a figure rolled out of view",
    html: page(`<p style="font: 64px/0.95 Arial, sans-serif">$<span style="display: inline-grid; overflow: clip"><b style="grid-area: 1/1">12</b><b style="grid-area: 1/1; transform: translateY(108%)" aria-hidden="true">129</b></span></p>`),
  },
  {
    what: "a header floating over the page",
    html: page(`<div style="height: 1200px; padding-top: 10px"><p>Under the header</p><button>Under it too</button></div>`, "").replace(
      "<h1>",
      `<div style="position: fixed; inset: 0 0 auto; height: 60px; background: rgb(255 255 255 / 0.7); backdrop-filter: blur(20px)"><button>Menu</button></div><h1>`,
    ),
  },
  {
    what: "something pinned beside a longer column",
    html: page(`<div style="display: grid; grid-template-columns: 90px 90px"><div style="position: sticky; top: 10px; align-self: start; height: 300px; background: #eee">Poster</div><div style="height: 900px">Choices</div></div><p>What comes after</p><div style="height: 2000px"></div>`),
  },
  {
    what: "a heading that stays while its list passes under it",
    html: page(`<div tabindex="0" style="height: 200px; overflow-y: auto"><h2 style="position: sticky; top: 0; height: 40px; background: white">This week</h2>${"<p>Another line in the list</p>".repeat(20)}</div>`),
  },
  { what: "a small icon with a generous hit area", html: page(`<button class="icon" aria-label="Close"></button>`, `.icon { position: relative; width: 20px; height: 20px; padding: 0; margin: 20px } .icon::after { content: ""; position: absolute; inset: -14px }`) },
  { what: "a link in a sentence", html: page(`<p>Read <a href="/privacy">how it works</a> before you start texting it things.</p>`) },
  { what: "a closed drawer nobody can reach", html: page(`<div inert style="position: fixed; left: 0; top: 0; transform: translateX(-400px)"><button>In the drawer</button></div>`) },
  { what: "a skip link", html: page("").replace("<h1>", `<a href="#main" style="position: absolute; left: -900px">Skip to content</a><h1>`) },
  { what: "words only a screen reader gets", html: page(`<button>3<span style="position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap"> things you haven’t seen</span></button>`) },
  {
    what: "an open dialog over a busy page",
    html: page(`<button>Behind</button><div role="dialog" aria-modal="true" aria-label="Sheet" style="position: fixed; inset: 0; background: white; padding: 20px"><button>In front</button></div>`),
  },
  {
    what: "a card resting on the corner of another",
    html: page(`<div style="position: relative; height: 160px"><div style="width: 260px; height: 120px; background: #eee; padding: 10px"><p>The first card</p></div><div style="position: absolute; left: 180px; top: 70px; width: 100px; height: 80px; background: #ddd; padding: 10px"><p>Second</p></div></div>`),
  },
  {
    what: "two labels taking turns",
    html: page(`<button style="position: relative"><span>Join the waitlist</span><span aria-hidden="true" style="position: absolute; inset: 0; display: grid; place-items: center; opacity: 0">Joining</span></button>`),
  },
  { what: "a hint that fits its field", html: page(`<input aria-label="Email" placeholder="Email address" style="width: 220px; height: 48px">`) },
  { what: "a label standing in for its checkbox", html: page(`<label style="display: inline-block; padding: 14px"><input type="checkbox"> Pay yearly</label>`) },
];

test.describe("the layout audit", { tag: ["@desktop", "@phone"] }, () => {
  for (const { rule, what, html } of flawed) {
    test(`notices ${what}`, async ({ page }) => {
      await page.setContent(html);
      expect([...new Set((await audit(page)).map((f) => f.rule))]).toContain(rule);
    });
  }

  for (const { what, html } of fine) {
    test(`leaves ${what} alone`, async ({ page }) => {
      await page.setContent(html);
      expect(await audit(page)).toEqual([]);
    });
  }

  test("puts the page back where it was", async ({ page }) => {
    await page.setContent(`${fine[0].html}`);
    await page.evaluate(() => window.scrollTo(0, 700));
    await audit(page);
    expect(await page.evaluate(() => window.scrollY)).toBe(700);
  });
});
