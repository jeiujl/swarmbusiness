import { expect, test } from "./support/app";
import { ACCOUNT, emailFrom } from "./support/world";

test("any message becomes an order: lines, account, PO and date", async ({ desk, page }) => {
  await desk.paste(
    emailFrom(ACCOUNT, "morning, can you get me\n\n8 QO120\n2 ea QO230\n\nPO 55817, need it Thursday\nthanks"),
  );
  await expect(desk.rows).toHaveCount(2);
  await expect(desk.row(1)).toContainText("QO120");
  await expect(desk.row(2)).toContainText("QO230");
  await expect(desk.main).toContainText(ACCOUNT.name);
  await expect(desk.main).toContainText("55817");
  await expect(desk.main).toContainText(/Thu(rsday)?, Jan(uary)? 14/);
  await expect(page).toHaveURL("/");
});

test("Ctrl and Enter reads what is in the box", async ({ desk, page }) => {
  await desk.go("/");
  await desk.pasteBox.fill("6 QO120");
  await desk.press("mod+enter");
  await desk.reviewed();
  await expect(desk.row(1)).toContainText("QO120");
  await expect(page.getByRole("textbox", { name: "Paste a request" })).toBeHidden();
});

test("the empty box takes the cursor, and there is nothing to read until something is in it", async ({ desk, page }) => {
  await desk.go("/");
  await expect(desk.pasteBox).toBeFocused();
  await expect(desk.pasteBox).toHaveValue("");
  await desk.press("mod+enter");
  await expect(desk.pasteBox).toBeVisible();
  await page.keyboard.type("4 QO115");
  await page.getByRole("button", { name: "Read this request" }).click();
  await desk.reviewed();
  await expect(desk.row(1)).toContainText("QO115");
});

test("a price list is not taken for an order, and the text stays where it was", async ({ desk }) => {
  const list = (lines: number) => Array.from({ length: lines }, (_, i) => `${(i % 9) + 1} QO120`).join("\n");
  await desk.go("/");
  await desk.pasteBox.fill(list(1_501));
  await desk.press("mod+enter");
  await expect(desk.main).toContainText("This has 1,501 lines. One order takes up to 1,500.");
  await expect(desk.pasteBox).toHaveValue(list(1_501));

  // One line less is fine, and the keys still answer at once in an order this long.
  // The longest order there is may take a machine that is busy with other tests a while.
  test.slow();
  await desk.pasteBox.fill(list(1_500));
  await desk.press("mod+enter");
  await expect(desk.rows).toHaveCount(1_500, { timeout: 60_000 });
  await desk.reviewed();
  const last = desk.row(1_500);
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport();
  await expect(last).toContainText("QO120");
});

test("a message that is not a request gets no invented lines", async ({ desk, page }) => {
  await desk.paste("Hi all, are you open the Friday after Thanksgiving? The guys want to stop by for coffee. Rick");
  await expect(desk.rows).toHaveCount(0);
  await expect(desk.nextStep).toHaveText(/^Nothing to quote/);
  await expect(page.getByRole("button", { name: "Not a request" })).toBeVisible();
});

test("the HTML a copy brings along is taken out of a message, and never run", async ({ desk, page }) => {
  await desk.paste(`2 QO120 <img src=x onerror="window.pwned=1"><script>window.pwned=1</script>\n3 QO230`);
  await expect(desk.row(1)).toContainText("QO120");
  await expect(desk.row(2)).toContainText("QO230");
  await expect(desk.main).not.toContainText("pwned");
  expect(await page.evaluate(() => "pwned" in window)).toBe(false);
});

test("what still looks like markup after that is shown as text and never run", async ({ desk, page }) => {
  // Written out, the way a form sends it, and as a tag nobody knows.
  await desk.paste(`2 QO120 &lt;img src=x onerror=window.pwned=1&gt; <x-a onclick="window.pwned=1">hot</x-a>\n3 QO230`);
  await expect(desk.main).toContainText("<img src=x onerror=window.pwned=1>");
  await expect(desk.main).toContainText(`<x-a onclick="window.pwned=1">`);
  await page.getByText("hot").first().click();
  expect(await page.evaluate(() => "pwned" in window)).toBe(false);
  await expect(desk.row(2)).toContainText("QO230");
});

test("a 60,000 character thread is read without freezing the page", async ({ desk }) => {
  const thread = Array.from({ length: 900 }, (_, i) => `> On line ${i} someone wrote about the parking lot and the gate code.`);
  await desk.go("/");
  await desk.pasteBox.fill(`12 QO120\n4 QO230\n\n${thread.join("\n")}`.slice(0, 60_000));
  const started = Date.now();
  await desk.press("mod+enter");
  await desk.reviewed();
  expect(Date.now() - started).toBeLessThan(4_000);
  await expect(desk.row(1)).toContainText("QO120");
});

test("what was pasted is still there after a reload, and can be opened again", async ({ desk, page }) => {
  await desk.paste("9 QO120 for the Harlem job");
  await page.reload();
  await desk.ready();
  const earlier = page.getByRole("button", { name: /Harlem|Pasted request/ }).or(page.getByRole("link", { name: /Harlem|Pasted request/ }));
  await expect(desk.rows.or(earlier).first()).toBeVisible();
  if ((await desk.rows.count()) === 0) await earlier.first().click();
  await expect(desk.row(1)).toContainText("QO120");
});
