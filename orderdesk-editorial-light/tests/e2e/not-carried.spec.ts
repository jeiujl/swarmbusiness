import { expect, startsWith, test, type Desk } from "./support/app";
import { ACCOUNT, PLENTY, SHORT, emailFrom } from "./support/world";

/**
 * Goods that a distributor does not carry are asked for every day. Whatever the
 * reader made of the words, there are the same two ways out: somebody else has
 * it, or the quote says that we do not.
 */

const [PART] = PLENTY;
/** Nothing in the catalog is the first, and for the second there is only a poor guess. */
const WIRE = `4 ${PART.mpn}\n100 ft #14 MTW red\n100 ft #14 MTW blue`;

const button = (desk: Desk, n: number, name: string) => desk.row(n).getByRole("button", { name: startsWith(name) });

test("a guess at something we do not carry is said to be that, and reads on the quote like the rest of it", async ({ desk }) => {
  await desk.paste(emailFrom(ACCOUNT, WIRE));
  await expect(desk.nextStep, "a guess is nothing to approve").toHaveText(startsWith("Check line 3"));

  await button(desk, 3, "We don't carry it").click();
  await expect(desk.row(3)).toContainText("Not in our catalog");
  await expect(desk.row(3)).toContainText("We do not carry this. The quote says so.");
  await expect(button(desk, 3, "We don't carry it"), "it is answered").toHaveCount(0);
  await expect(desk.row(3), "the keyboard stays on the line").toBeFocused();
  await expect(desk.nextStep).toHaveText(startsWith("Approve without 2 lines"));

  await button(desk, 2, "We don't carry it").click();
  await expect(desk.nextStep).toHaveText(startsWith("Approve without 2 lines"));
  await expect(desk.main.getByText("The quote says we do not stock them")).toBeVisible();

  await test.step("the answer can be taken back", async () => {
    await button(desk, 3, "Undo the item").click();
    await expect(desk.nextStep).toHaveText(startsWith("Check line 3"));
    await button(desk, 3, "We don't carry it").click();
  });

  await desk.approve();
  const sentence = "We do not stock this. Ask us to find a source and a price.";
  await expect(desk.sheet.getByText(sentence)).toHaveCount(2);
});

test("the search for an item ends in the same two ways out", async ({ desk, page }) => {
  await desk.paste(emailFrom(ACCOUNT, WIRE));
  await button(desk, 3, "None of these").or(button(desk, 3, "Something else")).first().click();
  const editor = desk.row(3).getByRole("group", { name: "Edit line 3" });
  await editor.getByRole("button", { name: startsWith("Find a source") }).click();
  const dialog = desk.dialog("Find a source for line 3");
  await expect(dialog).toContainText("100 ft #14 MTW blue");
  await page.keyboard.press("Escape");
  await expect(desk.row(3), "the keyboard is back on the line").toBeFocused();

  await button(desk, 3, "None of these").or(button(desk, 3, "Something else")).first().click();
  await editor.getByRole("button", { name: startsWith("We don't carry it") }).click();
  await expect(desk.row(3)).toContainText("We do not carry this. The quote says so.");
  await expect(desk.row(3)).toBeFocused();
});

test("something they ask for on the phone that we do not carry goes on the order in a few words", async ({ desk, page }) => {
  await desk.paste(emailFrom(ACCOUNT, `4 ${PART.mpn}`));
  await desk.main.getByRole("button", { name: "Add a line" }).click();
  const line = desk.main.getByRole("listitem", { name: "New line" });
  await line.getByRole("button", { name: "We don't carry it" }).click();
  await expect(line.getByRole("alert")).toHaveText("Say in a few words what they asked for.");
  await expect(line.getByRole("combobox")).toBeFocused();

  await line.getByRole("spinbutton").fill("2");
  await line.getByRole("combobox").fill("wall clock, 12 in");
  await line.getByRole("button", { name: "We don't carry it" }).click();
  await expect(desk.rows.nth(1)).toContainText("2 wall clock, 12 in");
  await expect(desk.rows.nth(1)).toContainText("We do not carry this. The quote says so.");
  await expect(desk.nextStep).toHaveText(startsWith("Approve without line 2"));

  await test.step("a second one is bought in", async () => {
    await page.waitForTimeout(450);
    await desk.main.getByRole("button", { name: "Add a line" }).click();
    await line.getByRole("combobox").fill("water cooler");
    await line.getByRole("button", { name: "Find a source" }).click();
    await expect(desk.dialog("Find a source for line 3")).toContainText("water cooler");
    await page.keyboard.press("Escape");
    await expect(desk.rows.nth(2)).toContainText("Nothing in the catalog fits this.");
  });

  await page.reload();
  await desk.ready();
  await page.getByRole("region", { name: "Read earlier in this browser" }).getByRole("button").first().click();
  await expect(desk.rows.nth(1), "it is remembered").toContainText("2 wall clock, 12 in");
  await desk.approve();
  await expect(desk.sheet).toContainText("2 wall clock, 12 in");
});

test("accepting the fixes and approving in one press says what the quote goes out without", async ({ desk }) => {
  await desk.paste(emailFrom(ACCOUNT, `100 ft #14 MTW red\n9 ${SHORT.mpn}`));
  await expect(desk.nextStep).toHaveText(startsWith("Accept 1 fix and approve without line 1"));
  await desk.approve();
  await expect(desk.sheet).toContainText("We do not stock this.");
});
