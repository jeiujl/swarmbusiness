import { expect, test, type Desk } from "./support/app";
import { ACCOUNT, PLENTY, emailFrom } from "./support/world";

/**
 * People call after they have written: "don't send it, I'll come by", "make that
 * Thursday", "the PO is 88341". What they say goes on the order by hand, and the
 * freight, the days and the quote follow.
 */

const [PART, OTHER] = PLENTY;

/** Small enough that freight is charged, and in a hurry, so it goes by courier. */
const HURRY = emailFrom(ACCOUNT, `Need these ASAP please.\n\n4 ${PART.mpn}\n2 ${OTHER.mpn}\n\nPO 77120`);
const WALK_IN = `4 ${PART.mpn}\n2 ${OTHER.mpn}\n\nthanks, Lou`;

const details = (desk: Desk) => desk.dialog("Order details");
const save = (desk: Desk) => details(desk).getByRole("button", { name: "Save details" });
const total = (desk: Desk) => desk.main.locator(".page-foot").getByText(/^\$[\d,.]+$/);
const fact = (desk: Desk, label: string) =>
  desk.main.locator("dl > div").filter({ has: desk.page.locator("dt", { hasText: new RegExp(`^${label}$`) }) });

test("a customer who picks it up after all does not pay for the courier", async ({ desk, page }) => {
  await desk.paste(HURRY);
  const withCourier = await total(desk).textContent();
  await expect(fact(desk, "Delivery")).toContainText("Rush courier");

  await fact(desk, "Delivery").getByRole("button").click();
  await expect(details(desk).getByRole("radio", { name: "Rush courier" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(details(desk).getByRole("radio", { name: "Will call" })).toBeChecked();
  await expect(details(desk)).toContainText("Takes the $65.00 courier off.");
  await expect(details(desk)).toContainText(`The total goes from ${withCourier} to `);
  await expect(total(desk), "nothing changes before it is saved").toHaveText(withCourier!);

  await save(desk).click();
  await expect(fact(desk, "Delivery")).toHaveText(/Will call, set by you$/);
  await expect(total(desk)).not.toHaveText(withCourier!);
  await expect(desk.main.locator(".page-foot")).toContainText("will call");
  await expect(fact(desk, "Delivery").getByRole("button"), "the keyboard is back where it was").toBeFocused();

  await desk.toast("Order details changed").getByRole("button", { name: "Undo" }).click();
  await expect(total(desk)).toHaveText(withCourier!);
  await expect(fact(desk, "Delivery")).toHaveText(/Rush courier$/);
});

test("what was said on the phone is on the quote, and their own words can be put back", async ({ desk, page }) => {
  await desk.paste(HURRY);
  await desk.press("d");
  const po = details(desk).getByRole("textbox", { name: "PO" });
  await expect(po).toHaveValue("77120");
  await po.fill("88341");
  await details(desk).getByRole("textbox", { name: "Job" }).fill("Unit 4 rooftop");
  await details(desk).getByRole("textbox", { name: "Ship to" }).fill("44 Harbor Rd, Rockford, IL 61101");

  await test.step("a day that has passed is refused, and the field says why", async () => {
    await details(desk).getByLabel("Need by").fill("2027-01-04");
    await save(desk).click();
    await expect(details(desk)).toContainText("That day has passed. Pick a later one.");
    await expect(details(desk).getByLabel("Need by")).toBeFocused();
    await details(desk).getByLabel("Need by").fill("2027-01-21");
  });
  await page.keyboard.press("Enter");
  await expect(details(desk)).toBeHidden();
  await expect(fact(desk, "PO")).toHaveText(/88341, set by you$/);
  await expect(fact(desk, "Need by")).toHaveText(/Thu, Jan 21.*, set by you$/);

  await test.step("the way back to what they wrote", async () => {
    await desk.press("d");
    await details(desk).getByRole("button", { name: /Put back “77120”/ }).click();
    await expect(po).toHaveValue("77120");
    await save(desk).click();
    await expect(fact(desk, "PO")).toHaveText(/77120$/);
  });

  await desk.approve();
  for (const words of ["77120", "Unit 4 rooftop", "44 Harbor Rd", "Thu, Jan 21"]) await expect(desk.sheet).toContainText(words);
});

test("a walk-in is named on the quote, and asked for an address when the goods are shipped", async ({ desk }) => {
  await desk.paste(WALK_IN);
  await expect(desk.main).toContainText("we have no address for them");
  await desk.main.getByRole("button", { name: "Add the address" }).click();
  await expect(details(desk).getByRole("textbox", { name: "Ship to" })).toBeFocused();
  await details(desk).getByRole("textbox", { name: "Ship to" }).fill("12 Mill St, Belvidere, IL 61008");
  await details(desk).getByRole("textbox", { name: "Company" }).fill("Pike & Sons Heating");
  await save(desk).click();
  await expect(desk.main.getByRole("heading", { name: "Pike & Sons Heating" })).toBeVisible();
  await expect(desk.main).not.toContainText("we have no address for them");

  await desk.approve();
  await expect(desk.sheet).toContainText("Pike & Sons Heating");
  await expect(desk.sheet).toContainText("12 Mill St");
  await expect(desk.sheet).not.toContainText("Counter sale");
});

test("a day that is long over is asked about once, and is not on the quote", async ({ desk, page }) => {
  const mail = [
    `From: ${ACCOUNT.contacts[0].name} <${ACCOUNT.contacts[0].email}>`,
    "Subject: parts",
    "Date: Thu, 10 Dec 2026 08:12:00 -0600",
    "",
    `4 ${PART.mpn}`,
    `2 ${OTHER.mpn}`,
    "need by Friday",
  ].join("\n");
  await desk.go("/");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Choose a file" }).click();
  await (await chooser).setFiles({ name: "from december.eml", mimeType: "message/rfc822", buffer: Buffer.from(mail) });
  await desk.reviewed();

  const asked = desk.main.getByText("They needed it by Fri, Dec 11. That was 32 days ago.");
  await expect(asked).toBeVisible();
  await expect(fact(desk, "Need by")).toHaveText(/Fri, Dec 11, 32 days ago$/);

  await test.step("one press leaves it out, and one takes that back", async () => {
    await desk.main.getByRole("button", { name: "Leave the date out" }).click();
    await expect(asked).toBeHidden();
    await expect(fact(desk, "Need by")).toHaveText(/None, set by you$/);
    await expect(desk.main.getByRole("button", { name: "Edit details" }), "the keyboard stays in the header").toBeFocused();
    await desk.toast("The date is off the order").getByRole("button", { name: "Undo" }).click();
    await expect(asked).toBeVisible();
  });

  await test.step("the other sets a new one", async () => {
    await desk.main.getByRole("button", { name: "Set another day" }).click();
    await expect(details(desk).getByLabel("Need by")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(details(desk)).toBeHidden();
  });

  await desk.approve();
  await expect(desk.sheet).toContainText(PART.mpn);
  await expect(desk.sheet).not.toContainText("Dec 11");
  await expect(desk.sheet).not.toContainText("Needed by");
});

test("a quote that went out in time does not ask about its day when that day is over", async ({ desk }) => {
  await desk.go("/rfq/RFQ-2005");
  await expect(fact(desk, "Need by")).toHaveText(/Thu, Dec 10, 33 days ago$/);
  await expect(desk.main.getByText(/^Q-10402 was won/)).toBeVisible();
  await expect(desk.main.getByText(/They needed it by/)).toBeHidden();
});

test("a half-filled form is not thrown away by one key, and nothing moves as an order is approved", async ({ desk, page }) => {
  await desk.paste(HURRY);
  await desk.command("Edit details");
  await details(desk).getByRole("textbox", { name: "Job" }).fill("Boiler room");
  await page.keyboard.press("Escape");
  await expect(details(desk)).toBeVisible();
  await page.waitForTimeout(450); // the question has only just taken the place of the buttons
  await details(desk).getByRole("button", { name: "Keep editing" }).click();
  await page.waitForTimeout(450);
  await save(desk).click();

  const strip = desk.main.locator("[data-tour=\"stages\"]");
  const before = await strip.boundingBox();
  await desk.nextStep.click();
  await expect(desk.main.getByText(/^Filed as Q-\d+$/)).toBeVisible();
  expect(await strip.boundingBox()).toEqual(before);
  await expect(desk.main.getByRole("button", { name: "Edit details" })).toBeHidden();
  await desk.press("d");
  await expect(details(desk)).toBeHidden();
});

test("the button for the details never takes a row of its own", async ({ desk, page }) => {
  const button = desk.main.getByRole("button", { name: "Edit details" });
  const middle = (one: typeof button) => one.boundingBox().then((box) => Math.round(box!.y + box!.height / 2));
  await desk.go("/rfq/RFQ-2039");
  await desk.reviewed();
  const lastFact = desk.main.locator("header dl > div:has(dt)").last();
  const end = (box: { y: number; height: number } | null) => box!.y + box!.height;
  expect(end(await button.boundingBox()), "beside the last of the facts").toBeLessThan(end(await lastFact.boundingBox()) + 8);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await middle(button), "with the account on a phone").toBe(await middle(desk.main.getByRole("button", { name: "More for this order" })));
});
