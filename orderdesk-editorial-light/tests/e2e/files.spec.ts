import { readFile } from "node:fs/promises";
import path from "node:path";
import { expect, startsWith, test, type Desk } from "./support/app";

const fixture = (name: string) => path.join(__dirname, "../fixtures/files", name);

const TYPES: Record<string, string> = {
  pdf: "application/pdf",
  eml: "message/rfc822",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  jpg: "image/jpeg",
};

/** Drops a file on the page the way a person drags one in from the desktop. */
async function drop(desk: Desk, name: string, content?: string) {
  const data = (content === undefined ? await readFile(fixture(name)) : Buffer.from(content)).toString("base64");
  const type = TYPES[name.split(".").pop()!] ?? "text/plain";
  const transfer = await desk.page.evaluateHandle(
    ({ data, name, type }) => {
      const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
      const transfer = new DataTransfer();
      transfer.items.add(new File([bytes], name, { type }));
      return transfer;
    },
    { data, name, type },
  );
  for (const event of ["dragenter", "dragover", "drop"]) {
    await desk.main.dispatchEvent(event, { dataTransfer: transfer, bubbles: true, cancelable: true });
  }
}

/** Part number and quantity on each line, in order. */
const FILES: { name: string; what: string; lines: [mpn: string, qty: number][] }[] = [
  {
    name: "larkmoor-rfq.pdf",
    what: "a purchasing department's PDF",
    lines: [["QO120", 36], ["QO260", 6], ["LPJ-60SP", 12], ["THHN-12-STR-BLK-500", 2], ["THHN-12-STR-WHT-500", 2]],
  },
  {
    name: "harlem-rd.eml",
    what: "an email saved from a mail program",
    lines: [["QO120", 12], ["QO230", 4]],
  },
  {
    name: "harlem-rd-takeoff.xlsx",
    what: "a takeoff spreadsheet",
    lines: [["HOM120", 24], ["HOM230", 4], ["HOM120CAFI", 6], ["NMB-12-2-250", 3], ["FRN-R-30", 12]],
  },
  {
    name: "rural-street.docx",
    what: "a letter with a table in it",
    lines: [["QO2100", 2], ["QO120", 8], ["QO120DF", 1]],
  },
];

for (const { name, what, lines } of FILES) {
  test(`dropping ${what} makes an order of it`, async ({ desk }) => {
    await desk.go("/");
    await drop(desk, name);
    await desk.reviewed();
    for (const [i, [mpn, qty]] of lines.entries()) {
      await expect(desk.row(i + 1)).toContainText(mpn);
      await expect(desk.row(i + 1)).toContainText(String(qty));
    }
  });
}

test("a list nobody can read is asked about, and what somebody types in for it goes on the order", async ({ desk, page }) => {
  await desk.go("/");
  await drop(desk, "old-excel.eml");
  await desk.reviewed();
  await expect(desk.rows).toHaveCount(2);
  const read = desk.rows.filter({ hasText: "QO230" });
  await read.focus();
  await page.keyboard.press("e");
  await read.getByRole("spinbutton", { name: "Quantity" }).fill("7");
  await page.keyboard.press("Enter");
  await expect(read).toContainText("Quantity changed from 4 to 7.");
  const unread = desk.rows.filter({ hasText: "po 4471.xls" });
  await expect(unread).toContainText("Not read");
  await expect(desk.nextStep).toHaveText(startsWith("Approve without line"));

  await page.getByRole("button", { name: "Type in what it says" }).click();
  const dialog = desk.dialog("Edit the text");
  await expect(dialog).toContainText("Type or paste what po 4471.xls says where the cursor is.");
  await page.keyboard.type("12 QO120\n6 HOM230");
  await dialog.getByRole("button", { name: "Read it again" }).click();

  await desk.reviewed();
  await expect(desk.rows).toHaveCount(3);
  await expect(desk.rows.filter({ hasText: "QO120" })).toContainText("12");
  await expect(desk.rows.filter({ hasText: "HOM230" })).toContainText("6");
  await expect(desk.rows.filter({ hasText: "po 4471.xls" })).toHaveCount(0);
  await expect(desk.rows.filter({ hasText: "QO120" }), "the first of them is where the keyboard is").toBeFocused();
  // Who sent it still holds, and so does what was decided.
  await expect(desk.main).toContainText("Lena Ortiz");
  await expect(read).toContainText("Quantity changed from 4 to 7.");
  const note = desk.toast("2 lines added from po 4471.xls");
  await expect(note).toContainText("What you decided is kept.");

  await test.step("and it can be taken back", async () => {
    await note.getByRole("button", { name: "Undo" }).click();
    await expect(unread).toContainText("Not read");
    await expect(read).toContainText("Quantity changed from 4 to 7.");
  });

  await test.step("the request is on the desk once", async () => {
    await desk.go("/inbox");
    await expect(desk.main.getByRole("checkbox", { name: "Select PO 4471, list attached" })).toHaveCount(1);
  });
});

test("Choose a file does the same as dropping one", async ({ desk, page }) => {
  await desk.go("/");
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Choose a file" }).click();
  await (await chooser).setFiles(fixture("larkmoor-rfq.pdf"));
  await desk.reviewed();
  await expect(desk.row(1)).toContainText("QO120");
});

for (const name of ["list-on-a-pad.jpg", "list-on-a-pad.pdf"]) {
  test(`${name}, a picture with no text in it, is refused with a way forward and loses nothing`, async ({ desk, page }) => {
    await desk.go("/");
    await desk.pasteBox.fill("the guys said 12 of the 20 amp ones");
    await drop(desk, name);
    await expect(page.getByRole("alert").or(page.getByRole("status")).filter({ hasText: /\S/ }).first()).toBeVisible();
    await expect(desk.main).toContainText(/paste|type/i);
    await expect(desk.pasteBox).toHaveValue("the guys said 12 of the 20 amp ones");
  });
}

for (const at of ["/inbox", "/quotes", "/approvals", "/reports"]) {
  test(`a request dropped on ${at} opens as a new one, and the app stays where it is`, async ({ desk, page }) => {
    await desk.go(at);
    await drop(desk, "harlem-rd.eml");
    await expect(page).toHaveURL("/");
    await desk.reviewed();
    await expect(desk.row(1)).toContainText("QO120");
    await desk.go("/inbox");
    await expect(desk.main).toContainText("9 requests on your desk");
  });
}

test("a file dropped in the middle of a run waits in the inbox, and the run goes on", async ({ desk }) => {
  await desk.go("/inbox/run?ids=RFQ-2034,RFQ-2041");
  await expect(desk.main.getByRole("heading", { level: 2, name: startsWith("2 requests read in") })).toBeVisible();
  await desk.press("enter");
  const question = desk.main.getByRole("article").getByRole("heading", { level: 2 }).first();
  const asked = await question.innerText();
  await drop(desk, "harlem-rd.eml");
  const note = desk.toast("In the inbox as a new request");
  await expect(note).toBeVisible();
  await expect(question).toHaveText(asked);
  await note.getByRole("button", { name: "Open it" }).click();
  await desk.reviewed();
  await expect(desk.row(1)).toContainText("QO120");
});

test("what cannot be read is said on the page it was dropped on", async ({ desk, page }) => {
  await desk.go("/inbox");
  await drop(desk, "list-on-a-pad.jpg");
  await expect(desk.toast(/./)).toContainText(/paste|type/i);
  await expect(page).toHaveURL("/inbox");
});

test("a price list dropped on the catalog goes to the import", async ({ desk, page }) => {
  await desk.go("/catalog");
  await drop(desk, "vendor-prices.csv", "Catalog No,Description,Net\nQO120,1P 20A plug-on breaker,7.10\nQO115,1P 15A plug-on breaker,7.10\n");
  await expect(page).toHaveURL("/catalog/import");
  await expect(desk.main).toContainText("vendor-prices.csv");
});
