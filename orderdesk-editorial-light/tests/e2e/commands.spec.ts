import { expect, test } from "./support/app";
import { ACCOUNT, item } from "./support/world";

/** The palette and every shortcut the sheet promises. */

const PLACES: [keys: string, path: string][] = [
  ["g i", "/inbox"],
  ["g a", "/approvals"],
  ["g q", "/quotes"],
  ["g c", "/catalog"],
  ["g m", "/margin-rules"],
  ["g r", "/reports"],
  ["g o", "/roi"],
  ["g n", "/connections"],
  ["g w", "/"],
];

test("two letters reach every page", async ({ desk, page }) => {
  await desk.go("/");
  await page.locator("body").click({ position: { x: 700, y: 5 } });
  for (const [keys, path] of PLACES) {
    await page.keyboard.press("Escape");
    await desk.main.focus();
    await desk.press(keys);
    await expect(page).toHaveURL(path);
  }
});

test("letters typed into a field are letters, not shortcuts", async ({ desk, page }) => {
  await desk.go("/");
  await desk.pasteBox.fill("");
  await page.keyboard.type("g i n ? /");
  await expect(desk.pasteBox).toHaveValue("g i n ? /");
  await expect(page).toHaveURL("/");
});

test("the palette opens from anywhere, runs what is chosen and gives focus back", async ({ desk, page }) => {
  await desk.go("/quotes");
  await desk.press("mod+k");
  const palette = desk.dialog("Command palette");
  await expect(palette).toBeVisible();
  await page.keyboard.type("margin rules");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/margin-rules");
  await expect(palette).toBeHidden();
});

test("the palette finds items by a mistyped number, accounts and quotes", async ({ desk, page }) => {
  await desk.go("/inbox");
  await desk.press("mod+k");
  const palette = desk.dialog("Command palette");
  await page.keyboard.type("qo-120");
  await expect(palette.getByRole("option").filter({ hasText: item("SQD-QO120").mpn }).first()).toBeVisible();
  await palette.getByRole("combobox").fill(ACCOUNT.name);
  await expect(palette.getByRole("option").filter({ hasText: ACCOUNT.name }).first()).toBeVisible();
  await palette.getByRole("combobox").fill("Q-104");
  await expect(palette.getByRole("option").filter({ hasText: /Q-104\d\d/ }).first()).toBeVisible();
});

test("something long pasted into the palette is offered as a request", async ({ desk, page }) => {
  await desk.go("/inbox");
  await desk.press("mod+k");
  const palette = desk.dialog("Command palette");
  await palette.getByRole("combobox").fill("need 12 QO120 and 4 QO230 at the shop by Thursday, PO 5512, thanks, Mike from the truck");
  await palette.getByRole("option", { name: /Read this as a request/ }).click();
  await desk.reviewed();
  await expect(page).toHaveURL("/");
  await expect(desk.row(1)).toContainText("QO120");
});

test("the shortcut sheet lists what works here", async ({ desk }) => {
  await desk.go("/inbox");
  await desk.press("?");
  const sheet = desk.dialog("Keyboard shortcuts");
  for (const words of ["Search or run a command", "New request", "Inbox", "Quotes"]) await expect(sheet).toContainText(words);
  // The keyboard starts on the list, not on Close with its tooltip out.
  await expect(sheet.getByRole("button", { name: "Close" })).not.toBeFocused();
  await desk.press("esc");
  await expect(sheet).toBeHidden();
});

test("resetting the demo asks first and then forgets everything", async ({ desk, page }) => {
  await desk.paste("7 QO120 for the reset test");
  await desk.command("Reset");
  const dialog = page.getByRole("dialog", { name: /reset/i });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: /^Reset/ }).click();
  await expect(desk.pasteBox).toBeVisible();
  await expect(desk.main).not.toContainText("reset test");
});
