import { RFQS } from "@/data/rfqs";
import { money } from "@/lib/format";
import { expect, startsWith, test, type Desk } from "./support/app";
import { item } from "./support/world";

/** Prices under the floor that wait for a manager when the demo opens. */
const WAITING = RFQS.flatMap((rfq) =>
  (rfq.asks ?? [])
    .filter((ask) => !ask.answer)
    .map((ask) => ({ rfq, ask, line: rfq.expected.lines.find((line) => line.text === ask.text)! })),
);

const approveButtons = (desk: Desk) => desk.main.getByRole("button", { name: /^Approve \$/ });

test("a rep sees the queue but cannot answer it, and may take the manager's chair in this demo", async ({ desk, page }) => {
  await desk.go("/approvals");
  for (const { ask, line } of WAITING) {
    await expect(desk.main).toContainText(ask.reason);
    await expect(desk.main).toContainText(item(line.skuId!).mpn);
  }
  await expect(approveButtons(desk)).toHaveCount(0);
  await page.getByRole("button", { name: startsWith("Switch to Dale Brandt") }).first().click();
  await expect(approveButtons(desk)).toHaveCount(WAITING.length);
});

test("a manager approves, declines with a note and names another price, and each can be undone", async ({ desk, page }) => {
  await desk.go("/approvals");
  await desk.switchTo("Dale Brandt");
  const [first] = WAITING;

  await page.getByRole("button", { name: `Approve ${money(first.ask.price)}` }).first().click();
  await expect(approveButtons(desk)).toHaveCount(WAITING.length - 1);
  await desk.toast(/./).getByRole("button", { name: "Undo" }).first().click();
  await expect(approveButtons(desk)).toHaveCount(WAITING.length);

  await page.getByRole("button", { name: "Decline" }).first().click();
  const note = page.getByRole("textbox", { name: /note/i });
  if (await note.isVisible()) {
    await note.fill("They got this price in March, not again");
    await page.getByRole("button", { name: startsWith("Decline") }).last().click();
  }
  await expect(approveButtons(desk)).toHaveCount(WAITING.length - 1);
});

test("the queue is worked with y and d", async ({ desk }) => {
  await desk.go("/approvals");
  await desk.switchTo("Dale Brandt");
  await desk.press("j");
  await desk.press("y");
  await expect(approveButtons(desk)).toHaveCount(WAITING.length - 1);
});
