import { PERSON_BY_ID } from "@/data/company";
import { accountFor, type Ask } from "@/lib/asks";
import type { AskRecord, Party, RequestRecord } from "@/lib/export/report-records";
import { hasParts, type InboxRow } from "@/lib/inbox";
import type { OpenOrder } from "@/lib/store";

/** Turns the desk as it stands into the plain records that reports are made of. */

/** Named as on the quote itself when the customer is not on file. */
const partyOf = ({ order }: OpenOrder): Party =>
  order.customer ? { id: order.customer.id, name: order.customer.name } : { id: null, name: "Counter sale" };

/** Null until the request has been read. */
export function requestRecord({ id, doc, owner, standing, open }: InboxRow): RequestRecord | null {
  if (!open) return null;
  return {
    id,
    title: doc.title,
    receivedAt: doc.receivedAt,
    rep: PERSON_BY_ID[owner]?.name ?? owner,
    branch: open.order.branch,
    account: partyOf(open),
    standing: standing === "approved" ? "quoted" : standing === "todo" && !hasParts(open) ? "no-parts" : standing,
    href: doc.origin === "rfq" ? `/rfq/${id}` : undefined,
  };
}

/** With the figures the manager saw. What has become of the line since is on the quote. */
export function askRecord(ask: Ask): AskRecord {
  const { id, open, exception, seen } = ask;
  const { sku, qty, floorPrice } = seen;
  const account = accountFor(ask);
  return {
    id,
    quoteId: open.work.quoteId,
    account: account ? { id: account.id, name: account.name } : partyOf(open),
    branch: open.order.branch,
    mpn: sku.mpn,
    description: sku.description,
    category: sku.category,
    qty,
    uom: sku.uom,
    floorPrice,
    exception,
  };
}
