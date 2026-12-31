import { CUSTOMERS } from "@/data/customers";
import { RFQS } from "@/data/rfqs";
import { expect, startsWith, type Desk } from "../support/app";
import { ACCOUNT, DEEPEST, emailFrom, PLENTY, priceUnderFloor, SAMPLES, SHORT } from "../support/world";

/** One screen in one state worth looking at. */
export interface Screen {
  name: string;
  path: string;
  /** Gets from the address to the state. */
  act?: (desk: Desk) => Promise<unknown>;
  /** Only these widths, for states that look the same everywhere else. */
  widths?: number[];
  /** What the browser is right to complain about here. */
  allow?: RegExp;
}

const [ITEM, OTHER] = PLENTY;
const PUSHY = emailFrom(ACCOUNT, `10 ${ITEM.mpn} @ ${priceUnderFloor(ITEM, 10).toFixed(2)}\n5 ${OTHER.mpn}\n4 ${SHORT.mpn}`);

/** Everything there is of the three items we have the most of. */
const THOUSANDS = emailFrom(ACCOUNT, DEEPEST.map(({ mpn, stock }) => `${stock.RFD} ${mpn}`).join("\n"));

/** Nobody makes this. */
const UNKNOWN = "2 Zorbex ZX-9917 flow sensor";

/** Accounting stopped shipments to this one. */
const HELD = CUSTOMERS.find(({ flags }) => flags?.some(({ kind }) => kind === "credit-hold")) ?? ACCOUNT;

const paste = (text: string, then?: (desk: Desk) => Promise<unknown>) => async (desk: Desk) => {
  await desk.paste(text);
  await then?.(desk);
};
const button = (desk: Desk, name: RegExp | string) => desk.page.getByRole("button", { name }).first();
/** A control that takes the place of another lets the second click of a double click go by. Nobody clicks faster than this on purpose. */
const HUMAN_PACE = 450;
const press = (...names: (RegExp | string)[]) => async (desk: Desk) => {
  for (const name of names) {
    await desk.page.waitForTimeout(HUMAN_PACE);
    await button(desk, name).click();
  }
};
const asManager = (then?: (desk: Desk) => Promise<unknown>) => async (desk: Desk) => {
  await desk.switchTo("Dale Brandt");
  await then?.(desk);
};
/** Seeded requests picked by what they are, so new data does not leave a state out. */
const seeded = (is: (rfq: (typeof RFQS)[number]) => boolean) => `/rfq/${(RFQS.find(is) ?? RFQS[0]).id}`;
const mostLines = Math.max(...RFQS.map((rfq) => rfq.expected.lines.length));
const LONGEST = seeded((rfq) => rfq.expected.lines.length === mostLines);

const WORKBENCH: Screen[] = [
  { name: "intake", path: "/" },
  { name: "intake-typed", path: "/", act: (desk) => desk.pasteBox.fill(PUSHY) },
  ...SAMPLES.map(({ id, sample }) => ({
    name: `sample-${sample!.order}`,
    path: `/rfq/${id}`,
    act: (desk: Desk) => desk.reviewed(),
  })),
  { name: "order-longest", path: LONGEST, act: async (desk) => {
    // Quoted already, so what it asks for is open again only after this.
    await press("Revise")(desk);
    await desk.reviewed();
  } },
  { name: "order-quoted", path: LONGEST, act: (desk) => desk.page.getByRole("region", { name: /^Quote Q-/ }).waitFor() },
  { name: "order-one-line", path: "/", act: paste(`2 ${ITEM.mpn}`) },
  { name: "order-thousands", path: "/", act: paste(THOUSANDS) },
  { name: "order-nothing", path: seeded((rfq) => rfq.expected.lines.length === 0), act: (desk) => desk.reviewed() },
  { name: "order-line-selected", path: "/", act: paste(PUSHY, (desk) => desk.press("j")) },
  { name: "order-line-edited", path: "/", act: paste(PUSHY, async (desk) => {
    await desk.press("j");
    await desk.press("e");
  }) },
  { name: "order-why", path: "/", act: paste(PUSHY, press(/match, (high|medium|low) confidence/)) },
  { name: "order-ask", path: "/", act: paste(PUSHY, press(/^Ask for approval/)) },
  { name: "order-source", path: "/", act: paste(emailFrom(ACCOUNT, UNKNOWN), press("Find a source")) },
  { name: "order-adding", path: "/", act: paste(PUSHY, async (desk) => {
    await press("Add a line")(desk);
    await desk.page.getByRole("combobox", { name: "Item" }).fill("breaker 20");
    await desk.page.getByRole("option").first().waitFor();
  }) },
  { name: "order-added", path: "/", act: paste(PUSHY, async (desk) => {
    await press("Add a line")(desk);
    await desk.page.getByRole("combobox", { name: "Item" }).fill(OTHER.mpn);
    await desk.page.getByRole("option", { name: startsWith(OTHER.mpn) }).first().click();
    await desk.page.locator('[data-line-row="A1"]').waitFor();
  }) },
  { name: "order-reply", path: "/", act: paste(emailFrom(ACCOUNT, `${UNKNOWN}\n5 ${OTHER.mpn}`), (desk) => desk.command("Write back with questions")) },
  { name: "order-account", path: "/", act: paste(`2 ${ITEM.mpn}\nthanks`, press(/^(Choose the|Change) account/)) },
  { name: "order-on-hold", path: "/", act: paste(emailFrom(HELD, `2 ${ITEM.mpn}`)) },
  { name: "order-approved", path: "/", act: paste(`2 ${ITEM.mpn}`, async (desk) => {
    await desk.nextStep.click();
    await desk.page.getByRole("link", { name: "Open quote" }).waitFor();
  }) },
];

/** A quote with a held price and a substitute, just filed, and what someone does with it next. */
const filed = (then?: (desk: Desk) => Promise<unknown>) => async (desk: Desk) => {
  await desk.paste(`${PUSHY}\n\nPO 7731, need by Friday`);
  await desk.approve();
  await then?.(desk);
};
const tick = (boxes: number) => async (desk: Desk) => {
  const rows = desk.main.getByRole("checkbox", { name: /^Select (?!all)/ });
  await rows.first().waitFor();
  for (let i = 0; i < Math.min(boxes, await rows.count()); i++) await rows.nth(i).check();
};
const NARROW = [768, 390];

const QUOTE: Screen[] = [
  { name: "quote-filed", path: "/", act: filed(async (desk) => {
    await desk.page.reload();
    await desk.ready();
  }) },
  { name: "quote-thousands", path: "/", act: paste(THOUSANDS, (desk) => desk.approve()) },
  { name: "quote-email", path: "/", act: filed(press("Email it")) },
  { name: "quote-branding", path: "/", act: filed(press("Change the branding")) },
  { name: "quote-lost", path: "/", act: filed(press("Mark as sent", "Mark as lost")) },
  { name: "quote-won", path: "/", act: filed(async (desk) => {
    await press("Mark as sent", "Mark as won")(desk);
    await desk.page.getByRole("dialog").getByRole("button", { name: "Mark as won" }).click();
    await desk.toast("won").waitFor();
  }) },
  { name: "quote-unknown", path: "/quotes/Q-99999" },
  { name: "erp-file", path: "/", act: filed(async (desk) => {
    await press(/^ERP file/)(desk);
    await desk.page.getByRole("menuitem", { name: "Change the columns" }).click();
    await desk.main.getByRole("textbox", { name: "Name of column 1", exact: true }).fill("");
  }) },
];

/** The morning run with everything that is new in it, up to one of its steps. */
const run = (then?: (desk: Desk) => Promise<unknown>) => async (desk: Desk) => {
  await desk.main.getByRole("heading", { name: /^\d+ requests? read in/ }).waitFor();
  await then?.(desk);
};
const toDecide = async (desk: Desk) => {
  await press(/^(Answer \d+ question|Go to approval)/)(desk);
  await desk.main.getByRole("group", { name: "Answers" }).waitFor();
};
const toApprove = async (desk: Desk) => {
  await toDecide(desk);
  await press(/^(Go to approval|Approve the \d+)/)(desk);
  await desk.main.getByRole("heading", { name: /ready to go out$|^No order is ready yet$/ }).waitFor();
};

const RUN: Screen[] = [
  { name: "run-read", path: "/inbox/run", act: run() },
  { name: "run-decide", path: "/inbox/run", act: run(toDecide) },
  { name: "run-group", path: "/inbox/run", act: run(async (desk) => {
    await toDecide(desk);
    await desk.press("shift+a");
  }) },
  { name: "run-approve", path: "/inbox/run", act: run(toApprove) },
  { name: "run-done", path: "/inbox/run", act: run(async (desk) => {
    await toApprove(desk);
    await desk.press("mod+enter");
    await desk.main.getByRole("heading", { name: /quotes? filed in/ }).waitFor();
  }) },
  { name: "run-questions", path: "/inbox/run", widths: NARROW, act: run(async (desk) => {
    await toDecide(desk);
    await press(/^(\d+ left|See the answers)/)(desk);
  }) },
];

const LISTS: Screen[] = [
  { name: "inbox", path: "/inbox" },
  { name: "inbox-selected", path: "/inbox", act: tick(3) },
  { name: "inbox-filter", path: "/inbox", act: press("Owner") },
  { name: "inbox-views", path: "/inbox", act: press("Views") },
  { name: "inbox-no-match", path: "/inbox?q=zzzz" },
  { name: "approvals", path: "/approvals" },
  { name: "approvals-manager", path: "/approvals", act: asManager() },
  { name: "approvals-other-price", path: "/approvals", act: asManager(press(/^Another price/)) },
  { name: "approvals-decline", path: "/approvals", act: asManager(press(/^Decline/)) },
  { name: "approvals-answered", path: "/approvals?state=answered" },
  { name: "quotes", path: "/quotes" },
  { name: "quotes-selected", path: "/quotes", act: tick(3) },
  { name: "quotes-no-match", path: "/quotes?q=zzzz" },
  { name: "catalog", path: "/catalog" },
  { name: "catalog-narrowed", path: "/catalog?q=breaker&stock=out&tier=counter&sort=-margin" },
  { name: "catalog-filter", path: "/catalog", act: press(/^Maker/) },
  { name: "catalog-no-match", path: "/catalog?q=zzzz" },
  { name: "catalog-item", path: `/catalog?item=${SHORT.id}` },
];

const tryFloor = (category: string, tier: string, floor: string) => async (desk: Desk) => {
  await desk.main.getByRole("spinbutton", { name: `${category}, ${tier}, floor` }).fill(floor);
  await desk.main.getByRole("group", { name: "Changed floors" }).waitFor();
};
/** What it does stands beside the table, or behind a button where there is no room for that. */
const itsEffect = async (desk: Desk) => {
  const look = desk.main.getByRole("button", { name: "See the effect" });
  if (await look.isVisible()) await look.click();
  await desk.page.getByRole("region", { name: "On open orders" }).filter({ visible: true }).waitFor({ timeout: 20_000 });
};

const RULES: Screen[] = [
  { name: "margin-rules", path: "/margin-rules" },
  { name: "margin-rules-tried", path: "/margin-rules", act: tryFloor("Circuit breakers", "Contract", "24") },
  { name: "margin-rules-effect", path: "/margin-rules", act: async (desk) => {
    await tryFloor("Conduit and fittings", "Key account", "17")(desk);
    await itsEffect(desk);
  } },
  { name: "margin-rules-refused", path: "/margin-rules", act: tryFloor("Circuit breakers", "Contract", "88") },
];

/** The sample price file, up to one of the steps of an import. */
const imported = (then?: (desk: Desk) => Promise<unknown>) => async (desk: Desk) => {
  await press("Use the sample")(desk);
  await button(desk, /^Check \d+ rows/).waitFor();
  await then?.(desk);
};
const toCheck = press(/^Check \d+ rows/);

const IMPORT: Screen[] = [
  { name: "import-file", path: "/catalog/import" },
  { name: "import-refused", path: "/catalog/import", act: async (desk) => {
    await desk.main.getByRole("textbox").fill("call me about the new breaker prices");
    await press("Read these rows")(desk);
    await desk.main.getByText("We cannot see columns").waitFor();
  } },
  { name: "import-columns", path: "/catalog/import", act: imported() },
  { name: "import-check", path: "/catalog/import", act: imported(toCheck) },
  { name: "import-done", path: "/catalog/import", act: imported(async (desk) => {
    await toCheck(desk);
    await press("Switch to Dale Brandt")(desk);
    await press(/^Update \d+/)(desk);
    await desk.main.getByText("Quotes on file keep the costs").waitFor();
  }) },
];

const report = (name: string, query: string): Screen => ({
  name: `report-${name}`,
  path: `/reports?report=${query}`,
  act: (desk) => desk.main.getByRole("article").waitFor(),
});

const REPORTS: Screen[] = [
  report("desk", "desk"),
  report("margin", "margin"),
  report("not-carried", "not-carried"),
  report("short", "short"),
  report("account", "account"),
  report("customer-copy", "account&copy=customer"),
  report("audit", "audit"),
  report("empty", "margin&period=today&branch=DBQ&rep=dale"),
];

/** A pitch, up to one of its steps and what someone does there. */
const show = (track: "cold" | "investor", step: number, then?: (desk: Desk) => Promise<unknown>) => ({
  path: `/?pitch=${track}`,
  act: async (desk: Desk) => {
    const notes = desk.page.getByRole("region", { name: "Presenter" });
    await notes.waitFor();
    // Opening it pushes the page aside. That was asked for.
    await desk.page.evaluate(() => (window as unknown as { auditShifts: string[] }).auditShifts.splice(0));
    if (step > 0) {
      await notes.getByRole("button", { name: /^Next/ }).click();
      await notes.getByRole("button", { name: /^Step 1 of/ }).click();
      await desk.dialog("All steps").getByRole("listitem").nth(step - 1).getByRole("button").click();
      await notes.getByRole("button", { name: startsWith(`Step ${step} of`) }).waitFor();
      await expect(notes.getByText("Opening", { exact: true })).toHaveCount(0);
    }
    await then?.(desk);
  },
});

const PITCH: Screen[] = [
  { name: "pitch-before", ...show("cold", 0) },
  { name: "pitch-price", ...show("cold", 4) },
  { name: "pitch-numbers", ...show("cold", 10) },
  { name: "pitch-last", ...show("cold", 12) },
  { name: "pitch-steps", ...show("cold", 4, press(/^Step 4 of/)) },
  { name: "pitch-notes-hidden", ...show("cold", 4, (desk) => desk.press("h")) },
  { name: "pitch-manager", ...show("investor", 6) },
  { name: "pitch-no-show", path: "/presenter" },
];

const CONNECTIONS: Screen[] = [
  { name: "connections", path: "/connections" },
  { name: "connections-api", path: "/connections/api", act: (desk) => button(desk, "Get a sandbox key").waitFor() },
  { name: "connections-setup", path: "/connections", act: (desk) => desk.main.getByRole("button", { name: /^Database/ }).click() },
  { name: "connections-answered", path: "/connections/api", act: async (desk) => {
    await desk.goWithKey("/connections/api");
    await press("Run all six")(desk);
    await desk.main.getByText("All six went well").waitFor({ timeout: 30_000 });
  } },
  { name: "connections-calls", path: "/connections/api", act: press("Another call") },
];

const REST: Screen[] = [
  { name: "roi", path: "/roi" },
  { name: "roi-cautious", path: "/roi", act: (desk) => desk.main.getByRole("switch", { name: "Be cautious" }).click() },
  { name: "not-found", path: "/no-such-page", allow: /404/ },
  { name: "palette", path: "/inbox", act: (desk) => desk.press("mod+k") },
  { name: "palette-found", path: "/inbox", act: async (desk) => {
    await desk.press("mod+k");
    await desk.dialog("Command palette").getByRole("combobox").fill(ITEM.mpn);
  } },
  { name: "shortcuts", path: "/inbox", act: (desk) => desk.press("?") },
  { name: "person-menu", path: "/inbox", act: press(/Renee Kowalczyk/), widths: [1440] },
  { name: "menu", path: "/inbox", act: press("Menu"), widths: NARROW },
];

export const SCREENS: Screen[] = [
  ...WORKBENCH,
  ...QUOTE,
  ...RUN,
  ...LISTS,
  ...RULES,
  ...IMPORT,
  ...REPORTS,
  ...PITCH,
  ...CONNECTIONS,
  ...REST,
];
