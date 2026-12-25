import { CUSTOMERS } from "@/data/customers";
import { RFQS } from "@/data/rfqs";
import type { Desk } from "../support/app";
import { ACCOUNT, emailFrom, PLENTY, priceUnderFloor, SAMPLES, SHORT } from "../support/world";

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

/** Accounting stopped shipments to this one. */
const HELD = CUSTOMERS.find(({ flags }) => flags?.some(({ kind }) => kind === "credit-hold")) ?? ACCOUNT;

const paste = (text: string, then?: (desk: Desk) => Promise<unknown>) => async (desk: Desk) => {
  await desk.paste(text);
  await then?.(desk);
};
const button = (desk: Desk, name: RegExp | string) => desk.page.getByRole("button", { name }).first();
const press = (...names: (RegExp | string)[]) => async (desk: Desk) => {
  for (const name of names) await button(desk, name).click();
};
const asManager = (then?: (desk: Desk) => Promise<unknown>) => async (desk: Desk) => {
  await desk.switchTo("Dale Brandt");
  await then?.(desk);
};
/** Seeded requests picked by what they are, so new data does not leave a state out. */
const seeded = (is: (rfq: (typeof RFQS)[number]) => boolean) => `/rfq/${(RFQS.find(is) ?? RFQS[0]).id}`;
const mostLines = Math.max(...RFQS.map((rfq) => rfq.expected.lines.length));

const WORKBENCH: Screen[] = [
  { name: "intake", path: "/" },
  { name: "intake-typed", path: "/", act: (desk) => desk.pasteBox.fill(PUSHY) },
  ...SAMPLES.map(({ id, sample }) => ({
    name: `sample-${sample!.order}`,
    path: `/rfq/${id}`,
    act: (desk: Desk) => desk.reviewed(),
  })),
  { name: "order-longest", path: seeded((rfq) => rfq.expected.lines.length === mostLines), act: (desk) => desk.reviewed() },
  { name: "order-one-line", path: "/", act: paste(`2 ${ITEM.mpn}`) },
  { name: "order-nothing", path: seeded((rfq) => rfq.expected.lines.length === 0), act: (desk) => desk.reviewed() },
  { name: "order-line-selected", path: "/", act: paste(PUSHY, (desk) => desk.press("j")) },
  { name: "order-line-edited", path: "/", act: paste(PUSHY, async (desk) => {
    await desk.press("j");
    await desk.press("e");
  }) },
  { name: "order-why", path: "/", act: paste(PUSHY, press(/match, (high|medium|low) confidence/)) },
  { name: "order-ask", path: "/", act: paste(PUSHY, press(/^Ask for approval/)) },
  { name: "order-source", path: "/", act: paste(emailFrom(ACCOUNT, "2 Zorbex ZX-9917 flow sensor"), press("Find a source")) },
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
  await desk.main.getByRole("article").getByRole("heading", { level: 2 }).waitFor();
};
const toApprove = async (desk: Desk) => {
  await toDecide(desk);
  await press(/^(Go to approval|Approve the \d+)/)(desk);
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
  { name: "catalog-no-match", path: "/catalog?q=zzzz" },
  { name: "catalog-item", path: `/catalog?item=${SHORT.id}` },
  { name: "catalog-import", path: "/catalog/import" },
  { name: "margin-rules", path: "/margin-rules" },
];

const REST: Screen[] = [
  { name: "reports", path: "/reports" },
  { name: "roi", path: "/roi" },
  { name: "connections", path: "/connections" },
  { name: "not-found", path: "/no-such-page", allow: /404/ },
  { name: "palette", path: "/inbox", act: (desk) => desk.press("mod+k") },
  { name: "shortcuts", path: "/inbox", act: (desk) => desk.press("?") },
  { name: "pitch-cold", path: "/?pitch=cold", widths: [1440, 1280, 768] },
  { name: "pitch-investor", path: "/?pitch=investor", widths: [1440, 1280, 768] },
  { name: "person-menu", path: "/inbox", act: press(/Renee Kowalczyk/), widths: [1440] },
  { name: "menu", path: "/inbox", act: press("Menu"), widths: NARROW },
];

export const SCREENS: Screen[] = [...WORKBENCH, ...QUOTE, ...RUN, ...LISTS, ...REST];
