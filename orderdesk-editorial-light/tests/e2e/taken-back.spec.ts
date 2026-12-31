import { money } from "@/lib/format";
import { expect, startsWith, test, type Desk } from "./support/app";
import { ACCOUNT, emailFrom, PLENTY, priceFor } from "./support/world";

/** What customers do to a list they sent already: take a line back, raise a count, call the whole order off. */

const [ONE, TWO, THREE, FOUR] = PLENTY;

const beside = (desk: Desk, position: number) => desk.page.locator(`[data-line-mark-beside~="L${position}"]`);

test("a line they take back is struck out until somebody agrees, and the quote says who left it off", async ({ desk }) => {
  await desk.paste(emailFrom(ACCOUNT, `4 ${ONE.mpn}\n2 ${TWO.mpn}\n\nActually scratch the ${TWO.mpn}, we have one.`));
  await expect(desk.rows).toHaveCount(2);
  await expect(desk.row(2)).toContainText("Left off");
  await expect(desk.main).toContainText(`They took it back: Actually scratch the ${TWO.mpn}`);
  await expect(beside(desk, 2)).toContainText(`scratch the ${TWO.mpn}`);
  await expect(desk.nextStep).toHaveText(startsWith("Check line 2"));

  await desk.main.getByRole("button", { name: startsWith("Leave it off") }).click();
  await expect(desk.main).toContainText(`They took it back: “Actually scratch the ${TWO.mpn}”`);
  await desk.approve();
  await expect(desk.sheet).toContainText(ONE.mpn);
  await expect(desk.sheet).toContainText(`Not on this quote2 ${TWO.mpn}Left off, as you asked.`);
  await expect(desk.sheet).toContainText(`Subtotal${money(priceFor(ONE, 4).recommended * 4)}`);
});

test("a line that was struck out by mistake is put back with one press, and that can be undone", async ({ desk }) => {
  await desk.paste(emailFrom(ACCOUNT, `4 ${ONE.mpn}\n2 ${TWO.mpn}\n\nActually scratch the ${TWO.mpn}, we have one.`));
  await desk.main.getByRole("button", { name: "Keep it" }).click();
  await expect(desk.row(2)).toContainText(money(priceFor(TWO, 2).recommended * 2));
  await expect(desk.main).toContainText(`Kept, though they wrote “Actually scratch the ${TWO.mpn}”.`);
  await desk.main.getByRole("listitem").filter({ hasText: "Kept, though" }).getByRole("button", { name: startsWith("Undo") }).click();
  await expect(desk.row(2)).toContainText("Left off");
  await expect(desk.nextStep).toHaveText(startsWith("Check line 2"));
});

test("an answer to our list by line numbers is read whole", async ({ desk }) => {
  const list = [ONE, TWO, THREE, FOUR].map(({ mpn }, i) => `> ${i + 2} ${mpn}`).join("\n");
  await desk.paste(`Renee,\n\ngo ahead with lines 1 and 3, and line 3 should be 10\n\nMike\n\nOn Tue, Jan 5, 2027 at 9:14 AM Jim Dorsey wrote:\n${list}`);
  await expect(desk.rows).toHaveCount(4);
  await expect(desk.main).toContainText("They took lines 2 and 4 back: go ahead with lines 1 and 3");
  await expect(desk.row(3)).toContainText("10");
  await expect(desk.main).toContainText("Changed from 4 to 10 further up.");
  await expect(beside(desk, 3)).toContainText("line 3 should be 10");

  await desk.main.getByRole("button", { name: startsWith("Leave both off") }).click();
  await expect(desk.nextStep).toHaveText(startsWith("Approve order"));
  await expect(desk.row(2)).toContainText("Left off");
  await expect(desk.row(4)).toContainText("Left off");
});

test("a message that calls a quote off closes that quote, with their words as the reason", async ({ desk, page }) => {
  await desk.paste(emailFrom(ACCOUNT, `4 ${ONE.mpn}`));
  await desk.approve();
  const id = /Q-\d+/.exec(page.url())![0];

  await desk.paste(emailFrom(ACCOUNT, `Hi Renee, please cancel ${id}, the GC went another way.`));
  await expect(desk.main.getByRole("heading", { name: `They said no to ${id}` })).toBeVisible();
  await expect(desk.rows).toHaveCount(0);
  await desk.go("/inbox");
  await desk.main.getByRole("searchbox").fill("the GC went another way");
  const inList = desk.main.getByRole("row").filter({ hasText: "Hi Renee, please cancel" });
  await expect(inList).toContainText("Called off");
  await expect(inList, "The list shows what they wrote, not the header of the mail").not.toContainText("From:");
  await inList.getByRole("button", { name: "Parts" }).click();
  await desk.main.getByRole("button", { name: "Mark as lost" }).click();
  const why = desk.dialog(`Why did we lose ${id}?`);
  await expect(why.getByRole("textbox", { name: "In their words" })).toHaveValue(`please cancel ${id}, the GC went another way.`);
  await why.getByText("Job cancelled or on hold").click();
  await why.getByRole("button", { name: "Mark as lost" }).click();
  await expect(why).toBeHidden();
  await desk.go(`/quotes/${id}`);
  await expect(desk.main).toContainText("Lost");
  await expect(desk.main).toContainText("the GC went another way");
});

test("a run asks about what they took back first, once for all the lines it is about", async ({ desk, page }) => {
  await desk.paste(emailFrom(ACCOUNT, `For Harborline tower\n4 ${ONE.mpn}\n2 ${TWO.mpn}\n3 ${THREE.mpn}\n\nlines 2 and 3 are not needed`));
  await desk.go("/inbox");
  await desk.main.getByRole("searchbox").fill("Harborline tower");
  await expect(desk.main).toContainText("2 lines to check");
  await desk.main.getByRole("checkbox", { name: "Select all shown" }).check();
  await page.getByRole("group", { name: "Selected requests" }).getByRole("button", { name: startsWith("Run") }).click();
  await expect(desk.main.getByRole("heading", { level: 2, name: / read in / })).toBeVisible();
  await desk.press("enter");
  const answers = desk.main.getByRole("group", { name: "Answers" }).getByRole("button");
  await expect(desk.main).toContainText("They took lines 2 and 3 back");
  await expect(answers.first()).toContainText("Leave both off");
  await desk.press("enter");
  await expect(desk.main).toContainText("Left off");
  await desk.press("enter");
  await expect(desk.main.getByRole("heading", { level: 2, name: "1 order ready to go out" })).toBeVisible();
});
