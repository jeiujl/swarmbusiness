import type { Page } from "@playwright/test";
import { isMp4, isWebm, isPng, pictureSize } from "../support/files";
import { DINNER_LINK, forge, inside, SENT_ON } from "../support/shared";
import { colours, Studio, watch } from "../support/studio";
import { Talk } from "../support/talk";
import { expect, test } from "../support/test";

/* Taking the conversation somewhere else: as a picture, a clip or a link that plays it back. */

const SCREENS = { tag: ["@desktop", "@phone"] };

/** Back to the page, for screens where texting opens full-screen Messages. */
const toPage = async (talk: Talk) => {
  if (await talk.fullScreen.isVisible()) await talk.back();
};

test.describe("pictures", () => {
  test("before you’ve said anything it’s a sample, and says so", SCREENS, async ({ page, talk }) => {
    await talk.open();
    const studio = new Studio(page);
    await studio.open("a sample");
    await expect(studio.root.getByText("This one is a sample.")).toBeVisible();
    await expect(studio.preview, "on the picture itself").toHaveAccessibleName(/sample/i);
  });

  test("come out at the right size in every shape", SCREENS, async ({ page, talk }) => {
    await talk.open();
    await talk.play("dinner");
    await talk.tap("Book it");
    await toPage(talk);
    const studio = new Studio(page);
    await studio.open("Dinner for four, booked");
    await expect(studio.preview).not.toHaveAccessibleName(/sample/i);

    for (const [shape, width, height] of [["Story", 1080, 1920], ["Square", 1080, 1080], ["Link", 1200, 630]] as const) {
      await studio.shape(shape);
      const { name, file } = await studio.save("still");
      expect(name).toMatch(/^textpilot-[a-z0-9-]+\.png$/);
      expect(isPng(file), `${name} is a PNG`).toBe(true);
      expect(pictureSize(file), name).toEqual({ width, height });
      expect(await colours(page, file), `${name} has something on it`).toBeGreaterThan(20);
      await expect(studio.note).toContainText(name);
    }
  });

  test("leave out what you untick, but never everything", async ({ page, talk }) => {
    await talk.open();
    await talk.play("dinner");
    await talk.tap("Book it");
    const studio = new Studio(page);
    await studio.open("Dinner for four, booked");
    const rows = studio.root.getByRole("list", { name: "Messages in the picture" }).getByRole("checkbox");
    await expect(studio.preview).toHaveAccessibleName(/You: Book it/);
    await rows.and(page.getByLabel(/^You: Book it$/)).uncheck({ force: true });
    await expect(studio.preview).not.toHaveAccessibleName(/You: Book it/);

    for (const row of await rows.all()) if (await row.isChecked()) await row.uncheck({ force: true }).catch(() => {});
    await expect(studio.note).toContainText("Leave at least one message in.");
    await expect(rows.and(page.locator(":checked"))).toHaveCount(1);
  });

  test("a second errand can be shown instead of the first", async ({ page, talk }) => {
    await talk.open();
    await talk.play("dinner");
    await talk.tap("Book it");
    await talk.say("remind me to call mom at 6");
    const studio = new Studio(page);
    await studio.open("You: ");
    const choice = studio.root.getByRole("group", { name: "Which part of your conversation" });
    await choice.getByRole("button", { name: "remind me to call mom at 6" }).click();
    await expect(studio.preview).toHaveAccessibleName(/call mom/i);
    expect(inside((await studio.link()).pathname.slice(3)), "and the link follows").not.toMatch(/Book it/);
    await choice.getByRole("button", { name: "Book dinner for 4 Friday" }).click();
    await expect(studio.preview).not.toHaveAccessibleName(/call mom/i);
  });
});

test("losing the connection on the way there doesn’t take the page down", async ({ page, talk, context, problems }) => {
  problems.allow(/ERR_INTERNET_DISCONNECTED|ChunkLoadError|Failed to load chunk|error boundary|Failed to load resource/, "going offline on purpose");
  await talk.open();
  await context.setOffline(true);
  await page.locator("#share").evaluate((el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
  await page.waitForLoadState("networkidle"); // Whatever it still had to fetch has failed by now.
  await expect(page.getByRole("heading", { level: 1 }), "the page is still there").toHaveText(/Consider it done/);
  await talk.say("remind me to call mom at 6");
  await expect(talk.card("reminder")).toHaveAttribute("data-state", "set");
});

test.describe("clips", () => {
  test("are real films, made without sending anything anywhere", async ({ page, talk, context }) => {
    test.setTimeout(120_000);
    await talk.open();
    await talk.play("dinner");
    await talk.tap("Book it");
    const studio = new Studio(page);
    await studio.open("Dinner for four, booked");
    const sent: string[] = [];
    context.on("request", (r) => r.method() !== "GET" && sent.push(`${r.method()} ${r.url()}`));

    for (const [shape, width, height] of [["Story", 1080, 1920], ["Square", 1080, 1080]] as const) {
      await studio.shape(shape);
      const { name, file } = await studio.save("clip", 50_000);
      expect(isMp4(file) || isWebm(file), `${name} is a video`).toBe(true);
      expect(name).toMatch(isMp4(file) ? /\.mp4$/ : /\.webm$/);
      const film = await watch(page, file, isMp4(file) ? "video/mp4" : "video/webm");
      expect(film).toMatchObject({ width, height });
      expect(film.duration, "seconds").toBeGreaterThan(4);
      expect(film.duration, "seconds").toBeLessThan(30);
      expect(film.changed, "something happens in it").toBeGreaterThan(0.02);
    }
    expect(sent).toEqual([]);
  });

  test("can be stopped, and nothing is saved", async ({ page, talk }) => {
    await talk.open();
    const studio = new Studio(page);
    await studio.open("a sample");
    let saved = false;
    page.on("download", () => (saved = true));
    await studio.button("clip").click();
    await expect(studio.root.getByRole("progressbar", { name: "Making the clip" })).toBeVisible();
    await studio.root.getByRole("button", { name: "Stop" }).click();
    await expect(studio.button("clip")).toBeEnabled();
    await expect(studio.root.getByRole("progressbar")).toHaveCount(0);
    expect(saved).toBe(false);
  });
});

test.describe("links", () => {
  const LEFTOVERS = /undefined|NaN|\[object|SyntaxError|TypeError|at .+\.tsx?:\d/;

  test("play the conversation for someone who’s never been here", SCREENS, async ({ page, talk, visitor }) => {
    await talk.open();
    await talk.play("dinner");
    await talk.tap("Book it");
    const said = (await talk.read()).filter((m) => m.kind === "text").map((m) => m.text).slice(-3);
    await toPage(talk);
    const studio = new Studio(page);
    await studio.open("Dinner for four, booked");
    const link = await studio.link();
    expect(link.pathname).toMatch(/^\/s\/1[\w-]+$/);
    expect(link.href.length, "short enough for any app").toBeLessThan(2000);

    const theirs = await visitor();
    await theirs.goto(link.pathname);
    const main = theirs.getByRole("main");
    await expect(main).toContainText("Book dinner for 4 Friday");
    for (const line of said) await expect(main).toContainText(line);
    await expect(main.locator('[data-card="reservation"]').last()).toHaveAttribute("data-state", "booked");
    await expect(main, "it’s made up, and says so").toContainText(/\b(?:demo|sample|pretend|made[- ]up)\b/i);
    expect(await theirs.evaluate(() => sessionStorage.getItem("tp-thread")), "watching isn’t texting").toBeNull();

    // On to the real thing, with whoever sent the link on record.
    const [, code] = JSON.parse(inside(link.pathname.slice(3))).splice(1, 2);
    const on = main.getByRole("link").filter({ hasText: /\S/ });
    const hrefs = await on.evaluateAll((all) => all.map((a) => a.getAttribute("href") ?? ""));
    expect(hrefs.join(" "), "a way to try it, carrying the sender’s code").toContain(code);
  });

  test("carry no email address, phone number or sign-up", async ({ page, talk }) => {
    await page.route("**/api/waitlist", (route) => route.fulfill({ json: { ok: true, stored: true } }));
    await talk.open();
    await talk.say("sign me up nadia.reyes@corp-mail.com");
    await talk.say("remind me to email nadia.reyes@corp-mail.com at 5");
    await talk.say("remind me to call 415 867 5309 at 6");
    const studio = new Studio(page);
    await studio.open("You: ");
    const secret = /nadia|corp-mail|867\D?5309/i;
    const choice = studio.root.getByRole("group", { name: "Which part of your conversation" }).getByRole("button");
    expect(await choice.count(), "the sign-up isn’t one of them").toBeGreaterThanOrEqual(2);
    await expect(choice.filter({ hasText: /sign me up/i })).toHaveCount(0);
    for (const one of await choice.all()) {
      await one.click();
      const link = await studio.link();
      const held = inside(link.pathname.slice(3));
      expect(held).not.toMatch(secret);
      expect(decodeURIComponent(link.href)).not.toMatch(secret);
      expect(held.match(/[^\s"]+@[^\s"]+/g) ?? []).toEqual((held.match(/you@example\.com/g) ?? []).slice());
      await expect(studio.preview).not.toHaveAccessibleName(secret);
    }
    expect(await studio.root.innerText(), "not even in the studio, so what you see is what they get").not.toMatch(secret);
    await expect(studio.root).toContainText("swapped for made-up ones");
  });

  test("can be copied by hand when the browser won’t do it", async ({ page, talk }) => {
    await page.addInitScript(() => {
      navigator.clipboard.writeText = () => Promise.reject(new DOMException("No", "NotAllowedError"));
      document.execCommand = () => false;
    });
    await talk.open();
    const studio = new Studio(page);
    await studio.open("a sample");
    await studio.button("link").click();
    await expect(studio.note).toContainText("copy by hand");
    await expect(studio.root.getByRole("textbox", { name: "Your link" })).toHaveValue(/\/s\/1[\w-]+$/);
  });

  const [, good] = DINNER_LINK.split("/s/");
  for (const [what, data] of Object.entries({
    "cut short": good.slice(0, good.length / 2),
    "changed in one place": `${good.slice(0, 9)}${good[9] === "Q" ? "x" : "Q"}${good.slice(10)}`,
    "from a version that doesn’t exist": `9${good.slice(1)}`,
    "not a link of ours": "hello",
    "written by a joker": forge([SENT_ON, 0, "", [{ s: 0, t: "hi", answer: "I guarantee it" }]]),
    "holding something enormous": forge(`[${SENT_ON},0,"",["${"a".repeat(1_200_000)}"]]`),
    "far too long": `1${"A".repeat(6000)}`,
    "full of markup": encodeURIComponent('1"><script>document.title="gotcha"</script>'),
  })) {
    test(`a link that’s ${what} gets a polite answer and a way on`, async ({ page, problems }) => {
      problems.allow(/^404 from GET .*\/s\/|Failed to load resource: .*404/, "the link is broken on purpose");
      const res = await page.goto(`/s/${data}`);
      expect(res!.status(), "not a crash").toBeLessThan(500);
      const main = page.getByRole("main");
      await expect(main.getByRole("heading").first()).toBeVisible();
      expect(await main.innerText()).not.toMatch(LEFTOVERS);
      expect(await page.title()).not.toBe("gotcha");
      await expect(page.locator("[data-nextjs-dialog]")).toHaveCount(0);
      await home(page);
    });
  }

  /** There's a way from here to the page itself, and it works. */
  async function home(page: Page) {
    await page.getByRole("main").locator('a[href="/"], a[href^="/#"], a[href^="/?"]').first().click();
    await expect(page.getByRole("heading", { level: 1, name: /Consider it done/ })).toBeVisible();
  }

  test("say who sent you, all the way to the sign-up", async ({ page, talk }) => {
    const asked: { ref?: string }[] = [];
    await page.route("**/api/waitlist", (route) => {
      asked.push(route.request().postDataJSON());
      return route.fulfill({ json: { ok: true, stored: true } });
    });
    await page.goto("/r/otter4729");
    await expect(page).toHaveURL(/[?&]ref=otter4729/);
    await page.reload();
    await expect(talk.messages.first()).toBeAttached();
    const form = page.locator("#waitlist");
    await form.getByRole("textbox", { name: /email/i }).fill("nadia@example.com");
    await form.getByRole("button", { name: /^Join/ }).click();
    await expect(form).toContainText("You’re on the list.");
    expect(asked).toEqual([expect.objectContaining({ ref: "otter4729" })]);
  });

  test("your own invite link is yours to keep", async ({ page, talk }) => {
    await talk.open();
    const studio = new Studio(page);
    await studio.open("a sample");
    const invite = studio.root.getByText(/\/r\/[a-z]{4,6}[2-9]{4}/).first();
    const address = (await invite.innerText()).trim();
    await page.reload();
    await studio.open("a sample");
    await expect(invite).toHaveText(address);
  });
});
