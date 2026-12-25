import { CATALOG } from "@/data/catalog";
import { CUSTOMERS } from "@/data/customers";
import { DEFAULT_MARGIN_RULES } from "@/data/margin-rules";
import { RFQS } from "@/data/rfqs";
import { DEMO_BOOK } from "@/lib/book";
import { checkPrice, roundCents } from "@/lib/pricing";
import { networkStock } from "@/lib/stock";
import type { Customer, PriceCheck, Rfq, Sku } from "@/lib/types";

/**
 * What the tests need from the demo company, picked by what it has to be and
 * not by name. A new price list does not break a test. Data that can no longer
 * tell the story does, and says so.
 */
function must<T>(found: T | null | undefined, what: string): T {
  if (found == null) throw new Error(`The demo data has no ${what}.`);
  return found;
}

export const item = (skuId: string): Sku => must(DEMO_BOOK.sku(skuId), `item ${skuId}`);

export const SAMPLES: Rfq[] = RFQS.filter((rfq) => rfq.sample).sort(
  (a, b) => a.sample!.order - b.sample!.order,
);

/** Everyday items that Rockford has plenty of. */
export const PLENTY = CATALOG.filter(
  (sku) => sku.uom === "EA" && sku.stock.RFD >= 100 && !sku.compliance && /^[A-Z]{2,4}\d{3,}$/.test(sku.mpn),
);

/** Enough different items for an order that runs over pages. All have a part number and are on the shelf. */
export const MANY = CATALOG.filter(
  (sku) => sku.uom === "EA" && sku.stock.RFD >= 45 && !sku.compliance && /^(?=.*[A-Z])(?=.*\d)[A-Z\d-]{5,}$/.test(sku.mpn),
).slice(0, 38);

/** What Rockford has the most of, for an order in the thousands that is still one click. */
export const DEEPEST = CATALOG.filter((sku) => /[A-Z]/.test(sku.mpn))
  .sort((a, b) => b.stock.RFD - a.stock.RFD)
  .slice(0, 3);

/** Wire on a 500 ft reel, which vendors price by the thousand feet. */
export const REEL = must(
  CATALOG.find((sku) => sku.pack?.unit === "FT" && sku.pack.qty === 500),
  "wire on a 500 ft reel",
);

/** Out at every branch, with a substitute on the shelf in Rockford. */
export const SHORT = must(
  CATALOG.find(
    (sku) => networkStock(sku) === 0 && sku.uom === "EA" && sku.subs.some((sub) => item(sub.skuId).stock.RFD >= 10),
  ),
  "item that is out everywhere and has a substitute in Rockford",
);
export const SUBSTITUTE = item(must(SHORT.subs.find((sub) => item(sub.skuId).stock.RFD >= 10), "substitute").skuId);

/** An account in good standing that ships from Rockford and pays tax. */
export const ACCOUNT: Customer = must(
  CUSTOMERS.find((c) => c.branch === "RFD" && c.tier === "contract" && !c.taxExempt && !c.flags?.length),
  "contract account in Rockford that pays tax and has no flags",
);

/** What this account pays for so many of an item, and where the floor is. */
export const priceFor = (sku: Sku, qty: number, customer = ACCOUNT, requested?: number): PriceCheck =>
  checkPrice({
    sku,
    qty,
    tier: customer.tier,
    rules: DEFAULT_MARGIN_RULES,
    requested,
    lastPaid: customer.lastPaid[sku.id]?.price,
  });

/** A price a buyer might push for: under the floor, still above cost. */
export const priceUnderFloor = (sku: Sku, qty: number, customer = ACCOUNT): number => {
  const { cost, floorPrice } = priceFor(sku, qty, customer);
  return roundCents(cost + (floorPrice - cost) / 2);
};

/** An email as people paste it, headers and all. */
export const emailFrom = (customer: Customer, body: string, subject = "Parts"): string =>
  [`From: ${customer.contacts[0].name} <${customer.contacts[0].email}>`, `Subject: ${subject}`, "", body].join("\n");
