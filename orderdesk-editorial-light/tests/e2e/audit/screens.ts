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

const paste = (text: string) => (desk: Desk) => desk.paste(text);
const button = (desk: Desk, name: RegExp | string) => desk.page.getByRole("button", { name }).first();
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
  { name: "order-line-selected", path: "/", act: async (desk) => {
    await desk.paste(PUSHY);
    await desk.press("j");
  } },
  { name: "order-approved", path: "/", act: async (desk) => {
    await desk.paste(`2 ${ITEM.mpn}`);
    await desk.nextStep.click();
    await desk.page.getByRole("link", { name: "Open quote" }).waitFor();
  } },
];

/** A quote that was just filed, and what someone does with it next. */
const filed = (then?: (desk: Desk) => Promise<unknown>) => async (desk: Desk) => {
  await desk.reviewed();
  await desk.approve();
  await then?.(desk);
};
const press = (...names: (RegExp | string)[]) => async (desk: Desk) => {
  for (const name of names) await button(desk, name).click();
};
const tick = (boxes: number) => async (desk: Desk) => {
  const rows = desk.main.getByRole("checkbox", { name: /^Select (?!all)/ });
  await rows.first().waitFor();
  for (let i = 0; i < Math.min(boxes, await rows.count()); i++) await rows.nth(i).check();
};
const SAMPLE = `/rfq/${SAMPLES[0].id}`;
const NARROW = [768, 390];

const QUOTE: Screen[] = [
  { name: "quote-filed", path: SAMPLE, act: filed() },
  { name: "quote-email", path: SAMPLE, act: filed(press("Email it")) },
  { name: "quote-branding", path: SAMPLE, act: filed(press("Change the branding")) },
  { name: "quote-lost", path: SAMPLE, act: filed(press("Mark as sent", "Mark as lost")) },
  { name: "quote-won", path: SAMPLE, act: filed(async (desk) => {
    await press("Mark as sent", "Mark as won")(desk);
    await desk.page.getByRole("dialog").getByRole("button", { name: "Mark as won" }).click();
    await desk.toast("won").waitFor();
  }) },
  { name: "quote-unknown", path: "/quotes/Q-99999" },
  { name: "erp-file", path: SAMPLE, act: filed(async (desk) => {
    await press(/^ERP file/)(desk);
    await desk.page.getByRole("menuitem", { name: "Change the columns" }).click();
    await desk.main.getByRole("textbox", { name: "Name of column 1", exact: true }).fill("");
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

export const SCREENS: Screen[] = [...WORKBENCH, ...QUOTE, ...LISTS, ...REST];
