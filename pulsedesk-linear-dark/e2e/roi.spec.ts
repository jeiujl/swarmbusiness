import type { Page } from "@playwright/test";
import type { RoiInputs } from "@/lib/types";
import { INDUSTRY_IDS, ROUTES, VERTICALS, expect, open, test } from "./test";

/*
 * The owner checks this page with a pencil, so the test does too: the sum below is
 * written out from the words on the page and shares no code with the product.
 */

function onPaper(n: RoiInputs) {
  const missedLeads = (n.monthlyLeads * n.missedPct) / 100;
  const wonBack = (missedLeads * n.recoveryPct) / 100;
  const newWork = (wonBack * n.closePct) / 100;
  const sales = newWork * n.avgTicket;
  const kept = (sales * n.marginPct) / 100;
  return { net: kept - n.planMonthly, perDollar: kept / n.planMonthly };
}

const FIELDS = [
  "monthlyLeads",
  "missedPct",
  "recoveryPct",
  "closePct",
  "avgTicket",
  "marginPct",
  "planMonthly",
] as const;

const field = (page: Page, name: keyof RoiInputs) => page.getByTestId(`roi-input-${name}`);

/** "-$1,204" -> -1204 */
async function shown(page: Page, testId: string): Promise<number> {
  const text = (await page.getByTestId(testId).innerText()).replace(/[−–]/g, "-");
  return Number(text.replace(/[^\d.-]/g, ""));
}

async function typed(page: Page): Promise<RoiInputs> {
  const read = async (name: keyof RoiInputs) =>
    [name, Number((await field(page, name).inputValue()).replace(/[^\d.]/g, ""))] as const;
  return Object.fromEntries(await Promise.all(FIELDS.map(read))) as unknown as RoiInputs;
}

/** Whole dollars, and never rounded in our own favor. */
async function agreesWithPaper(page: Page) {
  const paper = onPaper(await typed(page));
  await expect(async () => {
    const net = await shown(page, "roi-net");
    expect(net).toBeLessThanOrEqual(paper.net + 0.001);
    expect(net).toBeGreaterThan(paper.net - 1);
  }).toPass({ timeout: 3000 });
  const perDollar = await shown(page, "roi-multiple");
  expect(perDollar).toBeLessThanOrEqual(paper.perDollar + 0.001);
  // To the cent, or to the dollar once it is a hundred of them.
  expect(perDollar).toBeGreaterThan(paper.perDollar - (paper.perDollar < 100 ? 0.0101 : 1));
}

for (const id of INDUSTRY_IDS) {
  test(`${VERTICALS[id].label}: the answer matches a sum done on paper`, async ({ page }) => {
    await open(page, ROUTES.roi, id);
    const defaults = VERTICALS[id].roiDefaults;
    for (const name of FIELDS) expect((await typed(page))[name], name).toBe(defaults[name]);
    await agreesWithPaper(page);

    await field(page, "monthlyLeads").fill("83");
    await field(page, "missedPct").fill("41");
    await field(page, "closePct").fill("37.5");
    await agreesWithPaper(page);
  });
}

test("says so plainly when the plan does not pay", async ({ page }) => {
  await open(page, ROUTES.roi, "roofing");
  await field(page, "monthlyLeads").fill("4");
  await agreesWithPaper(page);
  expect(await shown(page, "roi-net")).toBeLessThan(0);
  await field(page, "monthlyLeads").fill("0");
  expect(await shown(page, "roi-net")).toBe(-VERTICALS.roofing.roiDefaults.planMonthly);
});

test("takes numbers the way people write them", async ({ page }) => {
  await open(page, ROUTES.roi, "roofing");
  await field(page, "avgTicket").fill("$4,250");
  await field(page, "avgTicket").blur();
  expect((await typed(page)).avgTicket).toBe(4250);
  await field(page, "avgTicket").fill("3.1k");
  await field(page, "avgTicket").blur();
  expect((await typed(page)).avgTicket).toBe(3100);
  await agreesWithPaper(page);
});

test("keeps the last good number when what is typed is not one", async ({ page }) => {
  await open(page, ROUTES.roi, "roofing");
  const before = await shown(page, "roi-net");
  for (const nonsense of ["abc", "", "--", "1e999"]) {
    await field(page, "avgTicket").fill(nonsense);
    expect(Number.isFinite(await shown(page, "roi-net")), nonsense).toBe(true);
  }
  await field(page, "avgTicket").blur();
  await expect(field(page, "avgTicket")).not.toHaveValue("abc");
  expect(await shown(page, "roi-net")).toBe(before);
});

test("the slider and the typed number always agree", async ({ page }) => {
  await open(page, ROUTES.roi, "roofing");
  const slider = page.getByRole("slider", { name: "Leads a month" });
  const start = (await typed(page)).monthlyLeads;
  await slider.press("ArrowRight");
  const after = (await typed(page)).monthlyLeads;
  expect(after).toBeGreaterThan(start);
  await expect(slider).toHaveAttribute("aria-valuenow", String(after));
  await agreesWithPaper(page);
});

test("an owner's numbers survive a reload, and Reset brings the usual ones back", async ({ page }) => {
  await open(page, ROUTES.roi, "roofing");
  await field(page, "avgTicket").fill("9000");
  await page.reload();
  await expect(field(page, "avgTicket")).toHaveValue(/9,?000/);
  await page.getByRole("button", { name: "Reset" }).click();
  expect((await typed(page)).avgTicket).toBe(VERTICALS.roofing.roiDefaults.avgTicket);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(field(page, "avgTicket")).toHaveValue(/9,?000/);
});

test("calls itself an estimate", { tag: "@every-size" }, async ({ page }) => {
  await open(page, ROUTES.roi, "roofing");
  await expect(page.locator("main")).toContainText("An estimate from your own numbers, not a promise.");
});
