import { expect, ONE_CLICK, startsWith, test } from "./support/app";
import { item, SAMPLES } from "./support/world";

/** The one line in the five samples that nobody can be sure of: the scan says "I2/3" and means 12/3. */
const TO_CHECK: Record<string, number> = { "RFQ-2043": 7 };

/** The five live samples carry the demo. Each one goes from a click to a filed quote. */
for (const { id, sample, expected } of SAMPLES) {
  const { order, title } = sample!;

  test(`sample ${order}, "${title}", goes from one click to a filed quote`, async ({ desk, page }) => {
    await desk.go("/");
    await desk.sample(title).click();
    await expect(page).toHaveURL(`/rfq/${id}`);
    await desk.reviewed();

    await test.step("every line is there, with the right item, and marked in the document", async () => {
      await expect(desk.rows).toHaveCount(expected.lines.length);
      for (const [i, line] of expected.lines.entries()) {
        if (line.skuId) await expect(desk.row(i + 1)).toContainText(item(line.skuId).mpn);
        await expect(desk.words(i + 1)).toHaveCount(1);
      }
    });

    const n = TO_CHECK[id];
    if (n) {
      await test.step("it asks about the line it is not sure of, and one press settles that", async () => {
        await expect(desk.nextStep).toHaveText(startsWith(`Check line ${n}`));
        await desk.nextStep.click();
        const yes = desk.row(n).getByRole("button", { name: `Yes, line ${n} is right` });
        await expect(yes).toBeFocused();
        await page.keyboard.press("Enter");
        await expect(yes).toBeHidden();
        await expect(desk.row(n)).toBeFocused();
      });
    }

    await test.step("one click approves it", async () => {
      await expect(desk.nextStep).toHaveText(ONE_CLICK);
      await desk.approve();
      await expect(page.getByRole("heading", { level: 1 }).first()).toContainText("Q-10432");
    });
  });
}

test("the five samples are offered in order, and say what each one shows", async ({ desk, page }) => {
  await desk.go("/");
  const links = page.locator('[data-tour="samples"]').getByRole("link");
  await expect(links).toHaveCount(5);
  for (const [i, { sample }] of SAMPLES.entries()) {
    await expect(links.nth(i)).toContainText(sample!.title);
    await expect(links.nth(i)).toContainText(sample!.shows);
  }
});
