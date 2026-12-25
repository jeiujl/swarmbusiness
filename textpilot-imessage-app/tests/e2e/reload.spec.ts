import { Talk } from "../support/talk";
import { expect, test, TODAY } from "../support/test";

test.describe("coming back", () => {
  test("the thread survives a reload, and picks up where it was", async ({ talk, page }) => {
    await talk.open();
    await talk.play("dinner");
    await talk.tap("Book it");
    const before = await talk.read();

    await page.reload();
    await talk.settled();
    expect(await talk.read()).toEqual(before);
    expect(await talk.offered()).toContain("Text the group");

    await talk.tap("Text the group");
    await expect(talk.card("outbound")).toHaveAttribute("data-state", "draft");
  });

  test("a reload in the middle of a reply still gets the whole reply", async ({ talk, page }) => {
    await talk.open("/?auto=0");
    await talk.preset("dinner").click();
    await expect(talk.typing).toBeVisible();
    await page.reload();
    await talk.settled();
    await expect(talk.card("reservation")).toHaveAttribute("data-state", "held");
    await expect(talk.lastReply).toContainText("Want it?");
  });

  test("the opening demo doesn’t run again over someone’s own thread", async ({ talk, page }) => {
    await talk.open();
    await talk.say("add oat milk to my list");
    const before = await talk.read();
    await page.clock.install({ time: TODAY });
    await page.goto("/");
    await expect(talk.messages).toHaveCount(before.length);
    await page.clock.runFor(20_000);
    expect(await talk.read()).toEqual(before);
    await expect(talk.composer).toHaveValue("");
  });

  test("a new tab starts a new thread", async ({ talk, visitor, context }) => {
    await talk.open();
    const fresh = await talk.read();
    await talk.say("add oat milk to my list");

    const another = new Talk(await context.newPage());
    await another.open();
    expect(await another.read()).toEqual(fresh);

    const stranger = new Talk(await visitor());
    await stranger.open();
    expect(await stranger.read()).toEqual(fresh);
  });

  test("a spoiled save starts fresh instead of breaking the page", async ({ talk, page }) => {
    await talk.open();
    const fresh = await talk.read();
    for (const kept of ["not json", "{}", '{"base":0,"log":[{"t":"text","text":"hi"}]}', "[]", "null"]) {
      await page.evaluate((value) => sessionStorage.setItem("tp-thread", value), kept);
      await page.reload();
      await expect(talk.messages).toHaveCount(fresh.length);
      expect(await talk.read(), `after keeping ${kept}`).toEqual(fresh);
    }
  });
});
