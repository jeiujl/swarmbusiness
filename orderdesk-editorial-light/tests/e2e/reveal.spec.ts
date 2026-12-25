import { expect, test, type Desk } from "./support/app";
import { SAMPLES } from "./support/world";

/** The one orchestrated moment. Every other test asks for less motion and gets the result at once. */
test.use({ contextOptions: { reducedMotion: "no-preference" } });

const { title } = SAMPLES[0].sample!;

const skipButton = (desk: Desk) => desk.page.getByRole("button", { name: "Skip", exact: true });

async function startReveal(desk: Desk) {
  await desk.go("/");
  await desk.sample(title).click();
  await expect(skipButton(desk)).toBeVisible();
}

test("the first look at a request plays the five stages and hands over", async ({ desk, page }) => {
  await startReveal(desk);
  const stages = page.locator('[data-tour="stages"]');
  for (const stage of ["Read", "Match", "Stock", "Substitute", "Margin"]) {
    await expect(stages).toContainText(stage);
  }
  await desk.reviewed();
  await expect(desk.nextStep).toBeEnabled();
});

test("a second look does not play it again", async ({ desk, page }) => {
  await startReveal(desk);
  await desk.reviewed();
  await page.reload();
  await desk.ready();
  await expect(desk.nextStep).toBeEnabled({ timeout: 1_500 });
  await expect(skipButton(desk)).toBeHidden();
});

for (const how of ["the Skip button", "the full stop key"]) {
  test(`${how} ends it at once`, async ({ desk }) => {
    await startReveal(desk);
    await (how === "the Skip button" ? skipButton(desk).click() : desk.press("."));
    await expect(skipButton(desk)).toBeHidden({ timeout: 500 });
    await expect(desk.nextStep).toBeEnabled();
  });
}
