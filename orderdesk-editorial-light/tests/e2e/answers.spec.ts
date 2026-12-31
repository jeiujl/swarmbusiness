import { money } from "@/lib/format";
import { expect, startsWith, test, type Desk } from "./support/app";
import { ACCOUNT, emailFrom, PLENTY, priceFor } from "./support/world";

/** What customers write back about a quote: yes, no, yes but, and the quote itself with nothing said. */

const [ONE, TWO, THREE] = PLENTY;

/** Files a quote, sends it, and returns its number. */
async function sendQuote(desk: Desk, list = `10 ${ONE.mpn}\n4 ${TWO.mpn}`): Promise<string> {
  await desk.paste(emailFrom(ACCOUNT, list));
  await desk.approve();
  await desk.page.getByRole("button", { name: "Mark as sent" }).click();
  await expect(desk.main).toContainText("Sent Jan 12 by Renee Kowalczyk");
  return desk.page.url().split("/").pop()!;
}

/** Drops a mail on an empty desk the way a person drags one in. */
async function dropMail(desk: Desk, subject: string, body: string) {
  const mail = ["From: Mike Dorsey <mike@example.example>", "To: quotes@pecatonicasupply.example", `Subject: ${subject}`, "Date: Tue, 12 Jan 2027 10:12:00 -0600", "", body].join("\r\n");
  await desk.go("/");
  const transfer = await desk.page.evaluateHandle((mail) => {
    const transfer = new DataTransfer();
    transfer.items.add(new File([mail], "answer.eml", { type: "message/rfc822" }));
    return transfer;
  }, mail);
  for (const event of ["dragenter", "dragover", "drop"]) {
    await desk.main.dispatchEvent(event, { dataTransfer: transfer, bubbles: true, cancelable: true });
  }
  await desk.reviewed();
}

const bar = (desk: Desk) => desk.page.getByRole("region", { name: "Their answer" });
const inList = (desk: Desk, words: string) => desk.main.getByRole("row").filter({ hasText: words });

test("a yes whose quote stands only in the subject closes that quote, with its PO", async ({ desk, page }) => {
  const id = await sendQuote(desk);
  await dropMail(desk, `Re: Quote ${id} from Pecatonica Supply Co.`, "PO 5512\r\n\r\nThanks,\r\nMike");
  await expect(desk.main.getByRole("heading", { name: `They said yes to ${id}, PO 5512` })).toBeVisible();
  await expect(desk.main).not.toContainText("No parts in this message");

  await desk.main.getByRole("button", { name: "Mark as won" }).click();
  const dialog = desk.dialog(`${ACCOUNT.name} said yes`);
  await expect(dialog.getByRole("textbox", { name: "PO number" })).toHaveValue("5512");
  await dialog.getByRole("button", { name: "Mark as won" }).click();
  const became = desk.main.getByRole("heading", { name: `Order for ${id}` });
  await expect(became, "The keyboard stays on what became of it").toBeFocused();
  await expect(desk.main).not.toContainText("ot a request");

  await desk.go("/inbox?state=all");
  await desk.main.getByRole("searchbox").fill("PO 5512");
  await expect(inList(desk, "Mike Dorsey")).toContainText(`Order for ${id}`);
  await desk.go(`/quotes/${id}`);
  await expect(desk.main).toContainText("Won Jan 12 on PO 5512");
  await expect(page.getByRole("link", { name: "Open the quote" })).toHaveCount(0);
});

test("a yes to a quote that is not on file here is written back to, and is no chatter", async ({ desk, page }) => {
  await dropMail(desk, "Re: Quote Q-20417 from Pecatonica Supply Co.", "PO 5512\r\n\r\nThanks,\r\nMike");
  await expect(desk.main.getByRole("heading", { name: "They said yes to Q-20417, PO 5512" })).toBeVisible();
  await expect(desk.main).toContainText("No quote on file here goes by that number.");
  await expect(desk.main.getByRole("button", { name: "Not a request" })).toHaveCount(0);
  await desk.main.getByRole("button", { name: "Write back" }).click();
  await expect(desk.dialog("Write to Mike Dorsey").getByRole("textbox")).toHaveValue(/Thank you for your order, PO 5512\. I could not find quote Q-20417 here\. Can you send me a copy of it\?/);
  await page.keyboard.press("Escape");

  await desk.go("/inbox");
  await expect(inList(desk, "Mike Dorsey").first()).toContainText("Said yesQ-20417 is not on file here");
  await desk.go("/inbox/run");
  await page.getByRole("button", { name: /^Answer \d+ questions?/ }).click();
  await expect(page.getByRole("heading", { name: "They said yes to Q-20417, PO 5512" })).toBeFocused();
  await expect(page.getByRole("button", { name: /^Write back/ })).toBeVisible();
});

test("a no under that subject closes it with their words, and speaks of no order", async ({ desk }) => {
  const id = await sendQuote(desk);
  await dropMail(desk, `RE: Quote ${id}`, "Cancel this one, we went another way.\r\n\r\nMike");
  await expect(desk.main.getByRole("heading", { name: `They said no to ${id}` })).toBeVisible();
  await expect(desk.main).toContainText("Nobody has ordered it yet, so there is nothing to stop.");
  await desk.main.getByRole("button", { name: "Mark as lost" }).click();
  const why = desk.dialog(`Why did we lose ${id}?`);
  await expect(why.getByRole("textbox", { name: "In their words" })).toHaveValue("Cancel this one, we went another way.");
  await expect(why.getByRole("radio", { checked: true }), "The reason that fits is chosen").toHaveCount(1);
  await why.getByRole("button", { name: "Mark as lost" }).click();
  await expect(desk.main.getByRole("heading", { name: `Called off ${id}` })).toBeVisible();
  await expect(desk.main).not.toContainText("goes on until somebody stops it");
  await desk.go(`/quotes/${id}`);
  await expect(desk.main).toContainText("Cancel this one, we went another way.");
});

test("a yes with a change in it opens the next revision with their words, and closes nothing", async ({ desk, page }) => {
  const id = await sendQuote(desk);
  const said = `Go ahead with ${id}, PO 88341, but make it 12 of the ${ONE.mpn} instead of 10.`;
  await desk.paste(emailFrom(ACCOUNT, said));
  await expect(bar(desk)).toContainText(`They want changes to ${id}`);
  await expect(bar(desk)).toContainText(said);
  await expect(bar(desk).getByRole("button", { name: startsWith("Approve") })).toHaveCount(0);
  await expect(bar(desk).getByRole("button", { name: "They said yes" })).toBeVisible();

  await bar(desk).getByRole("button", { name: startsWith("Revise the quote") }).click();
  await expect(desk.main).toContainText(`Revising ${id}. Approving files revision 2.`);
  await expect(desk.main).toContainText("What they want changed");
  await expect(desk.main).toContainText(said);
  await expect(desk.rows).toHaveCount(2);
  await expect(desk.main).toContainText("88341");
  await desk.go("/inbox");
  await desk.main.getByRole("searchbox").fill("88341");
  await expect(inList(desk, "instead of 10"), "Their message is out of the queue").toHaveCount(0);
  await desk.go(`/quotes/${id}`);
  await expect(desk.main, "The quote stands until the next one is approved").toContainText("Sent Jan 12 by Renee Kowalczyk");
  await expect(page.getByRole("button", { name: "Mark as won" })).toBeVisible();
});

test("a yes that asks for more leaves the rest of the message in the queue", async ({ desk }) => {
  const id = await sendQuote(desk);
  await desk.paste(emailFrom(ACCOUNT, `Go ahead with ${id}. Please add 5 ${THREE.mpn}`));
  await bar(desk).getByRole("button", { name: "They said yes" }).click();
  await desk.dialog(`${ACCOUNT.name} said yes`).getByRole("button", { name: "Mark as won" }).click();
  await expect(desk.toast("marked as won")).toContainText("What they want changed is still to do.");
  await expect(desk.main).not.toContainText("message is out of the queue");
  await expect(desk.rows).toHaveCount(1);
});

test("the quoted goods sent back are never filed a second time by accident", async ({ desk }) => {
  const id = await sendQuote(desk);
  await desk.paste(emailFrom(ACCOUNT, `${id}\n10 ${ONE.mpn}\n4 ${TWO.mpn}`));
  await expect(bar(desk)).toContainText(`These are the goods of ${id}`);
  await expect(desk.main.getByRole("button", { name: startsWith("Approve") })).toHaveCount(0);
  await desk.press("mod+enter");
  await expect(desk.page.getByRole("menuitem", { name: "They said yes" })).toBeVisible();
  await desk.press("esc");

  await bar(desk).getByRole("button", { name: "It is a new order" }).click();
  await expect(desk.nextStep).toHaveText(startsWith("Approve order"));
  await expect(desk.nextStep).toBeFocused();
  await expect(desk.main).toContainText(money(priceFor(ONE, 10).recommended * 10 + priceFor(TWO, 4).recommended * 4));
});

test("whoever names a quote and has no account gets the account of that quote offered", async ({ desk }) => {
  const id = await sendQuote(desk);
  await desk.paste(`Go ahead with ${id}, but make it 12 of the ${ONE.mpn}\nRick`);
  await expect(desk.main.getByRole("heading", { name: "No account" })).toBeVisible();
  await desk.main.getByRole("button", { name: `Use ${ACCOUNT.name}, the account of ${id}` }).click();
  await expect(desk.main.getByRole("heading", { name: ACCOUNT.name })).toBeVisible();
  await expect(desk.main.getByRole("button", { name: startsWith("Use ") })).toHaveCount(0);
  await desk.toast(`Priced for ${ACCOUNT.name}`).getByRole("button", { name: "Undo" }).click();
  await expect(desk.main.getByRole("heading", { name: "No account" })).toBeVisible();
});

test("Ctrl and Enter and the command menu do what the main button of the answer does", async ({ desk }) => {
  const id = await sendQuote(desk);
  await dropMail(desk, `Re: Quote ${id}`, "PO 5512");
  const dialog = desk.dialog(`${ACCOUNT.name} said yes`);
  await expect(desk.main.getByRole("button", { name: "Mark as won" })).toBeVisible();
  await desk.press("mod+enter");
  await expect(dialog).toBeVisible();
  await desk.press("esc");
  await expect(dialog).toBeHidden();
  await desk.command("They said yes");
  await expect(dialog).toBeVisible();
});

test("a question about a quote is no goodbye", async ({ desk }) => {
  const id = await sendQuote(desk);
  await desk.paste(emailFrom(ACCOUNT, `Can I still cancel ${id}?`));
  await expect(desk.main.getByRole("heading", { name: `They ask about ${id}` })).toBeVisible();
  await expect(desk.main).toContainText(`Can I still cancel ${id}?`);
  await desk.main.getByRole("button", { name: "Won or lost" }).click();
  await expect(desk.page.getByRole("menuitem", { name: "They said yes" })).toBeVisible();
  await expect(desk.page.getByRole("menuitem", { name: "They said no" })).toBeVisible();
});
