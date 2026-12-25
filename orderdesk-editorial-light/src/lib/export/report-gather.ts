import { PERSON_BY_ID } from "@/data/company";
import type { Ask } from "@/lib/asks";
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
  const waits = standing === "todo" || standing === "waiting";
  return {
    id,
    title: doc.title,
    receivedAt: doc.receivedAt,
    rep: PERSON_BY_ID[owner]?.name ?? owner,
    branch: open.order.branch,
    account: partyOf(open),
    standing: standing === "approved" ? "quoted" : waits && hasParts(open) ? "open" : "aside",
    unmatched: waits ? open.order.lines.filter((line) => !line.sku && !line.removed).map(({ source }) => source.text) : [],
    href: doc.origin === "rfq" ? `/rfq/${id}` : undefined,
  };
}

/** Null for a line whose item was changed to something unknown after the question was asked. */
export function askRecord({ id, open, line, exception }: Ask): AskRecord | null {
  if (!line.sku || !line.price) return null;
  return {
    id,
    quoteId: open.work.quoteId,
    account: partyOf(open),
    branch: open.order.branch,
    mpn: line.sku.mpn,
    description: line.sku.description,
    category: line.sku.category,
    qty: line.qty,
    uom: line.sku.uom,
    floorPrice: line.price.floorPrice,
    exception,
  };
}
