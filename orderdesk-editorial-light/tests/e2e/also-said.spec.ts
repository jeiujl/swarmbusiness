import { expect, startsWith, test, type Desk } from "./support/app";
import { ACCOUNT, emailFrom, PLENTY } from "./support/world";

/** What the message says besides the parts: shown in their words, with what can be done about it. */

const MESSAGE = [
  "From: Danny Kowal <danny@kowalelectric.example>",
  "Subject: parts",
  "",
  "This is for the Wexler warehouse, tax exempt, will send cert",
  "4 c230a",
  "2 of the 45/5 440v round caps",
  "charge it to dorsey",
  "what did we pay for the c230a last time",
].join("\n");

const section = (desk: Desk) => desk.main.getByRole("region", { name: "Also in the message" });
const words = (desk: Desk, text: string) => section(desk).getByRole("button", { name: text });

test("the account they name is one click away, and says so once it is used", async ({ desk, page }) => {
  await desk.paste(MESSAGE);
  await expect(section(desk)).toContainText("tax exempt");
  await expect(section(desk)).toContainText("The quote charges sales tax until the certificate is on file.");

  await section(desk).getByRole("button", { name: "Use Dorsey Mechanical" }).click();
  await expect(section(desk)).toContainText("The quote is for Dorsey Mechanical.");
  await expect(words(desk, "charge it to dorsey")).toBeFocused();
  await expect(section(desk)).toContainText("They paid $15.47 for C230A");

  await desk.toast("Priced for Dorsey Mechanical").getByRole("button", { name: "Undo" }).click();
  await expect(section(desk).getByRole("button", { name: "Use Dorsey Mechanical" })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("also-said.png") });
});

test("a question of theirs opens the reply with it", async ({ desk }) => {
  await desk.paste(MESSAGE);
  await section(desk).getByRole("button", { name: "Use Dorsey Mechanical" }).click();
  await section(desk).getByRole("button", { name: "Write back" }).click();
  const message = desk.page.getByRole("dialog").getByRole("textbox", { name: "Message" });
  await expect(message).toBeFocused();
  await expect(message).toHaveValue(/You asked: "what did we pay for the c230a last time"\s+You paid \$15\.47/);
});

test("the words and the place they stand in light each other", async ({ desk, page }) => {
  await desk.paste(MESSAGE);
  await words(desk, "charge it to dorsey").click();
  await expect(words(desk, "charge it to dorsey")).toHaveAttribute("aria-pressed", "true");
  const place = page.locator("[data-fact-mark]").filter({ hasText: "charge it to dorsey" });
  await expect(place).toBeVisible();
  await words(desk, "what did we pay").click();
  await expect(words(desk, "charge it to dorsey")).not.toHaveAttribute("aria-pressed", "true");
  await place.click();
  await expect(words(desk, "charge it to dorsey")).toHaveAttribute("aria-pressed", "true");
});

test("a message with nothing else in it has no such section, and none of it holds up the order", async ({ desk }) => {
  await desk.paste(emailFrom(ACCOUNT, `2 ${PLENTY[0].mpn}`));
  await expect(section(desk)).toBeHidden();
  await desk.paste(emailFrom(ACCOUNT, `2 ${PLENTY[0].mpn}\n\nwhat did we pay for the ${PLENTY[0].mpn} last time`));
  await expect(section(desk)).toBeVisible();
  await expect(desk.nextStep).toHaveText(startsWith("Approve order"));
});
