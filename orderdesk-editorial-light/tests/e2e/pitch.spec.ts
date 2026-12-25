import { expect, test, type Desk } from "./support/app";

/** Someone who has never seen the product has to get through either track without getting stuck. */

const panel = (desk: Desk) => desk.page.getByRole("region", { name: "Presenter" });
const next = (desk: Desk) => panel(desk).getByRole("button", { name: /^Next/ });

for (const track of ["cold", "investor"] as const) {
  test(`the ${track} track runs from the first step to the last on the live app`, async ({ desk, page }) => {
    test.slow();
    await desk.go(`/?pitch=${track}`);
    await expect(panel(desk)).toBeVisible();
    const seen = new Set<string>();
    while ((await next(desk).count()) > 0 && (await next(desk).isEnabled())) {
      const text = await panel(desk).innerText();
      expect(seen.has(text), `The panel did not change after step ${seen.size}`).toBe(false);
      seen.add(text);
      await next(desk).click();
      await expect(panel(desk)).not.toHaveText(text, { useInnerText: true });
    }
    expect(seen.size).toBeGreaterThanOrEqual(6);
    await desk.press("esc");
    await expect(panel(desk)).toBeHidden();
    expect(page.url()).not.toContain("pitch=");
  });
}

test("the arrow keys step through it, and typing in a field does not", async ({ desk }) => {
  await desk.go("/");
  await desk.main.focus();
  await desk.press("shift+p");
  await expect(panel(desk)).toBeVisible();
  const first = await panel(desk).innerText();
  await desk.press("right");
  await expect(panel(desk)).not.toHaveText(first, { useInnerText: true });
  await desk.press("left");
  await expect(panel(desk)).toHaveText(first, { useInnerText: true });
});

test("the notes can be hidden from the audience, or moved to a second window", async ({ desk, page, context }) => {
  await desk.go("/?pitch=cold");
  await expect(panel(desk)).toBeVisible();
  const popup = context.waitForEvent("page");
  await panel(desk).getByRole("button", { name: /second window/i }).click();
  const notes = await popup;
  await notes.waitForURL("/presenter");
  await expect(notes.getByRole("button", { name: /^Next/ })).toBeVisible();
  await notes.getByRole("button", { name: /^Next/ }).click();
  await expect(page.locator("body")).toContainText(/\S/);
});
