import type { Locator, Page } from "@playwright/test";
import { money } from "@/lib/format";
import { expect, startsWith, test, type Desk } from "./support/app";
import { ACCOUNT, emailFrom, PLENTY, priceFor, priceUnderFloor } from "./support/world";

/** Figures typed and not saved, second clicks nobody meant, and a keyboard that must not lose its place. */

const [ITEM, OTHER] = PLENTY;
const ASKED = priceUnderFloor(ITEM, 10);
const TWO_LINES = emailFrom(ACCOUNT, `2 ${ITEM.mpn}\n5 ${OTHER.mpn}`);


const editor = (desk: Desk, n: number) => desk.page.getByRole("group", { name: `Edit line ${n}` });
const quantity = (desk: Desk, n: number) => editor(desk, n).getByRole("spinbutton", { name: "Quantity" });
const price = (desk: Desk, n: number) => editor(desk, n).getByRole("spinbutton", { name: "Unit price" });

/** Opens the editor of a line and types over the field that has the cursor. */
async function type(desk: Desk, n: number, text: string) {
  await desk.row(n).focus();
  await desk.press("e");
  await quantity(desk, n).fill(text);
}

/** Two quick clicks on the same spot, the way a hand does that is used to double-clicking. */
async function twice(page: Page, target: Locator, across = 0.5) {
  const { x, y, width, height } = (await target.boundingBox())!;
  const at = [x + width * across, y + height * 0.6] as const;
  await page.mouse.click(...at);
  await page.waitForTimeout(120);
  await page.mouse.click(...at);
  // Past the moment in which a second click is let go by.
  await page.waitForTimeout(500);
}

test.describe("what somebody typed counts", () => {
  test("a quantity still open in the editor is on the quote", async ({ desk }) => {
    await desk.paste(TWO_LINES);
    await type(desk, 1, "7");
    await desk.nextStep.click();
    await expect(desk.main.getByRole("heading", { name: /is ready/ })).toBeVisible();
    await expect(desk.row(1)).toContainText(money(priceFor(ITEM, 7, ACCOUNT).recommended * 7));
  });

  test("and so it is with the key, from inside the field", async ({ desk, page }) => {
    await desk.paste(TWO_LINES);
    await type(desk, 1, "7");
    await page.keyboard.press("ControlOrMeta+Enter");
    await expect(desk.main.getByRole("heading", { name: /is ready/ })).toBeVisible();
    await expect(desk.row(1)).toContainText(money(priceFor(ITEM, 7, ACCOUNT).recommended * 7));
  });

  test("it is saved on the way to another line, and to another request", async ({ desk }) => {
    await desk.paste(TWO_LINES);
    await type(desk, 1, "7");
    await desk.row(2).click({ position: { x: 300, y: 10 } });
    await expect(editor(desk, 1)).toBeHidden();
    await expect(desk.row(1)).toContainText(`7 ${ITEM.uom}`);

    await type(desk, 2, "9");
    await desk.main.getByRole("link", { name: "Inbox" }).or(desk.page.getByRole("link", { name: startsWith("Inbox") })).first().click();
    await expect(desk.page).toHaveURL(/inbox/);
    await desk.page.goBack();
    await expect(desk.row(2)).toContainText(`9 ${OTHER.uom}`);
  });

  test("Escape and Cancel take it back", async ({ desk, page }) => {
    await desk.paste(TWO_LINES);
    await type(desk, 1, "7");
    await page.keyboard.press("Escape");
    await expect(editor(desk, 1)).toBeHidden();
    await type(desk, 1, "8");
    await editor(desk, 1).getByRole("button", { name: "Cancel" }).click();
    await expect(desk.row(1)).toContainText(`2 ${ITEM.uom}`);
  });

  test("what cannot be saved stops the approval and says why", async ({ desk }) => {
    await desk.paste(TWO_LINES);
    for (const wrong of ["", "a few"]) {
      await type(desk, 1, wrong);
      await desk.nextStep.click();
      await expect(quantity(desk, 1)).toBeFocused();
      await expect(editor(desk, 1).getByRole("alert")).toHaveText("Enter a quantity or cancel, then approve the order.");
      await expect(desk.main.getByRole("heading", { name: /is ready/ })).toBeHidden();
      await desk.page.keyboard.press("Escape");
    }
    await type(desk, 1, "10");
    await price(desk, 1).fill(ASKED.toFixed(2));
    await desk.nextStep.click();
    await expect(price(desk, 1)).toBeFocused();
    await expect(editor(desk, 1).getByRole("alert")).toHaveText(
      "This price is under the floor. Ask for approval or cancel, then approve the order.",
    );
  });

  test("a line that is still being added is not left behind", async ({ desk, page }) => {
    await desk.paste(TWO_LINES);
    await desk.command("Add a line");
    const row = desk.main.getByRole("listitem", { name: "New line" });
    await row.getByRole("combobox").fill(OTHER.mpn);
    await desk.nextStep.click();
    await expect(row.getByRole("combobox")).toBeFocused();
    await expect(row.getByRole("alert")).toHaveText("Pick an item or cancel this line, then approve the order.");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await expect(row).toBeHidden();
    await desk.approve();
  });

  test("a click beside a form does not throw away what is in it", async ({ desk, page }) => {
    await desk.go("/quotes");
    await desk.command("Change the branding");
    const dialog = desk.dialog("Branding");
    await dialog.getByRole("textbox", { name: "Company name" }).fill("Prairie Supply");
    await page.mouse.click(5, 5);
    await expect(dialog.getByRole("textbox", { name: "Company name" })).toHaveValue("Prairie Supply");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("a price typed in the morning run is taken along to the next question", async ({ desk, page }) => {
    await desk.go("/inbox/run?ids=RFQ-2049,RFQ-2048");
    await desk.main.getByRole("button", { name: /^Answer \d+ questions/ }).click();
    const field = page.getByRole("group", { name: "Answers" }).getByRole("spinbutton");
    // On to the first question about a price.
    await expect(async () => {
      if (!(await field.isVisible())) await page.keyboard.press("j");
      await expect(field).toBeVisible({ timeout: 300 });
    }).toPass();

    await field.fill("");
    await field.pressSequentially("0,5x");
    await page.getByRole("button", { name: startsWith("Approve the") }).or(page.getByRole("button", { name: "Go to approval" })).first().click();
    await expect(field).toBeFocused();
    await expect(page.getByRole("alert").filter({ hasText: "Enter a number or clear the field first." })).toBeVisible();

    await field.fill("900");
    await page.getByRole("heading", { level: 2 }).first().click();
    await page.keyboard.press("j");
    await expect(page.getByText("Priced at $900.00").first()).toBeVisible();
  });

  test("counts changed on their last order go along to the next question", async ({ desk, page }) => {
    await desk.go("/inbox/run?ids=RFQ-2034,RFQ-2049");
    await desk.main.getByRole("button", { name: /^Answer \d+ questions/ }).click();
    await page.getByRole("group", { name: "Answers" }).getByRole("button", { name: /What they ordered on/ }).click();
    const count = page.getByRole("spinbutton", { name: /^How many / }).first();
    await count.fill("9");
    await count.press("Tab");
    await page.getByRole("heading", { level: 2 }).first().click();
    await page.keyboard.press("j");
    await expect(count).toBeHidden();

    await desk.go("/rfq/RFQ-2034");
    await expect(desk.main.locator("[data-line-row]").filter({ hasText: "C240A" })).toContainText("9 EA");
  });
});

test.describe("a second click nobody meant", () => {
  test("on Approve order files it and does nothing else", async ({ desk, page }) => {
    for (const across of [0.2, 0.45, 0.8]) {
      await desk.go("/");
      await desk.paste(TWO_LINES);
      const { pathname } = new URL(page.url());
      await twice(page, desk.nextStep, across);
      await expect(desk.main.getByRole("heading", { name: /is ready/ })).toBeVisible();
      expect(new URL(page.url()).pathname).toBe(pathname);
    }
  });

  test("on Mark as sent does not open the next question", async ({ desk, page }) => {
    await desk.go("/quotes/Q-10431");
    await twice(page, desk.main.getByRole("button", { name: "Mark as sent" }), 0.2);
    await expect(desk.main.getByText(/^Sent /).first()).toBeVisible();
    await expect(page.locator("dialog[open]")).toHaveCount(0);
  });

  test("on Mark as won leaves its question open", async ({ desk, page }) => {
    await desk.go("/quotes/Q-10428");
    await twice(page, desk.main.getByRole("button", { name: "Mark as won" }));
    await expect(page.locator("dialog[open]")).toHaveCount(1);
  });

  test("on an answer does not answer the next one too", async ({ desk, page }) => {
    await desk.go("/approvals");
    await page.getByRole("button", { name: startsWith("Switch to") }).click();
    const waiting = page.getByRole("list", { name: "Waiting for an answer" }).getByRole("listitem").filter({ has: page.getByRole("button", { name: "Decline" }) });
    const before = await waiting.count();
    await twice(page, waiting.first().getByRole("button", { name: startsWith("Approve $") }));
    await expect(waiting).toHaveCount(before - 1);
  });

  test("and somebody quick with the keyboard is not held up", async ({ desk, page }) => {
    await desk.paste(TWO_LINES);
    await desk.nextStep.focus();
    await page.keyboard.press("Enter");
    const revise = desk.main.getByRole("button", { name: "Revise" });
    await revise.focus();
    await page.keyboard.press("Enter");
    await expect(desk.nextStep).toHaveText(startsWith("Approve order"));
  });
});

test("the keyboard goes to what came of it, and it is said once", async ({ desk, page }) => {
  await desk.paste(TWO_LINES);
  await desk.nextStep.focus();
  await page.keyboard.press("Enter");
  const result = desk.main.getByRole("heading", { name: /is ready/ });
  await expect(result).toBeFocused();
  const said = () => page.locator("[aria-live], [role=status]").allInnerTexts();
  expect((await said()).join(" ")).not.toMatch(/is filed/);
  await desk.main.getByRole("button", { name: "Revise" }).focus();
  await page.keyboard.press("Enter");
  await expect(desk.nextStep).toBeFocused();
});
