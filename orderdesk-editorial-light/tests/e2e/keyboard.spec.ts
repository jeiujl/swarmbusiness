import { expect, ONE_CLICK, startsWith, test } from "./support/app";
import { ACCOUNT, emailFrom, PLENTY, SHORT, SUBSTITUTE } from "./support/world";

test("a request goes from pasted to filed quote without touching the mouse", async ({ desk, page }) => {
  await desk.go("/");
  await expect(desk.pasteBox).toBeFocused();
  await page.keyboard.insertText(emailFrom(ACCOUNT, `10 ${PLENTY[0].mpn}\n4 ${SHORT.mpn}`));
  await desk.press("mod+enter");
  await desk.reviewed();

  await desk.press("j");
  await desk.press("a");
  await desk.press("j");
  await desk.press("s");
  await expect(desk.row(2)).toContainText(SUBSTITUTE.mpn);
  await desk.press("u");
  await expect(desk.row(2)).toContainText(SHORT.mpn);
  await desk.press("s");

  await expect(desk.nextStep).toHaveText(ONE_CLICK);
  await desk.press("mod+enter");
  const open = page.getByRole("link", { name: "Open quote" });
  await expect(open).toBeVisible();
  await open.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/quotes\/Q-\d+$/);
});

test("Tab reaches the first control on every page, past a link that skips the rail", async ({ desk, page }) => {
  for (const path of ["/inbox", "/quotes", "/catalog", "/roi"]) {
    await desk.go(path);
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: /^Skip to/ })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(desk.main).toBeFocused();
  }
});

test("Escape closes whatever is open and gives the keyboard back to what opened it", async ({ desk, page }) => {
  const PANELS: [path: string, ...openers: string[]][] = [
    ["/inbox", "Owner", "Views"],
    ["/quotes", "Account", "Branding"],
    ["/catalog", "Maker"],
    ["/connections/api", "Another call"],
  ];
  const panel = page.locator(":is([role=dialog], [role=menu]):popover-open, dialog[open]");
  for (const [path, ...openers] of PANELS) {
    await desk.go(path);
    for (const name of openers) {
      const opener = desk.main.getByRole("button", { name: startsWith(name) }).first();
      await opener.focus();
      await page.keyboard.press("Enter");
      await expect(panel, `${name} on ${path}`).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(panel).toBeHidden();
      await expect(opener).toBeFocused();
    }
  }
});
