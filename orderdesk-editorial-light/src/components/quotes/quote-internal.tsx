"use client";

import Link from "next/link";
import { Fact, Facts, Notice, Quoted } from "@/components/ui";
import { TIER_LABEL } from "@/data/categories";
import { amount } from "@/lib/export/quote-sheet";
import { duration, money, percent, percentWhole, plural, unitMoney } from "@/lib/format";
import { heldAgainst } from "@/lib/pricing";
import { useDesk } from "@/lib/store";
import type { Quote, QuoteLine } from "@/lib/types";
import { requestHref, useRequest } from "./actions";

const AGAINST = {
  requested: "the price they asked for",
  "last-paid": "what they paid last time",
  tier: "their usual price",
};

/** Where a line's price was held, or let through, in one sentence each. */
function priceStory(line: QuoteLine): string[] {
  const { recovered, recoveredFrom, exception, floorPct } = line;
  const story: string[] = [];
  if (recovered > 0) {
    const asked = unitMoney(heldAgainst(line));
    story.push(`Held against ${AGAINST[recoveredFrom ?? "tier"]}, ${asked}. Kept ${money(recovered)}.`);
  }
  if (exception) {
    const floor = floorPct === undefined ? "the floor" : `the ${percentWhole(floorPct)} floor`;
    story.push(`Under ${floor}. ${exception.approvedBy} allowed it: ${exception.reason}`);
  }
  return story;
}

/** What the desk knows about a quote and the customer never sees. */
export function QuoteInternal({ quote }: { quote: Quote }) {
  const { totals, approval, notices, lines } = quote;
  return (
    <>
      <p className="text-small text-pretty text-ink-2">
        None of this is on the quote, in its files or in the email.
      </p>
      {notices.map(({ kind, note }) => (
        <Notice key={kind} tone="check" title={NOTICE_TITLE[kind]} className="mt-4">
          {note} The ERP file marks the order as on hold.
        </Notice>
      ))}
      <Facts layout="list" className="mt-3">
        <Fact label="Cost" numeric>
          {money(totals.cost)}
        </Fact>
        <Fact label="Margin" numeric>
          {percent(totals.marginPct)}, {money(totals.subtotal - totals.cost)}
        </Fact>
        <Fact label="Margin kept by holding prices" numeric>
          {totals.recovered > 0 ? money(totals.recovered) : null}
        </Fact>
        <Fact label="Time on it" numeric>
          {duration(approval.seconds)}, {plural(approval.touches, "decision")}
        </Fact>
        <Fact label="Price tier">{TIER_LABEL[quote.customer.tier]}</Fact>
        <RequestFact quote={quote} />
      </Facts>
      <LineMargins lines={lines} />
    </>
  );
}

const NOTICE_TITLE = {
  "credit-hold": "On credit hold",
  "po-required": "Needs a PO number",
  "ship-complete": "Ships complete only",
};

function RequestFact({ quote }: { quote: Quote }) {
  const request = useRequest(quote);
  return (
    <Fact label="Request">
      {request ? (
        <Link
          href={requestHref(request)}
          onClick={() => useDesk.getState().open(request)}
          className="inline-block text-right font-medium text-carbon hover:underline touch:min-h-10"
        >
          {quote.rfqId ? `${quote.rfqId}, ` : ""}
          <Quoted className="text-carbon">{quote.sourceTitle}</Quoted>
        </Link>
      ) : (
        "No longer in this browser"
      )}
    </Fact>
  );
}

function LineMargins({ lines }: { lines: QuoteLine[] }) {
  const cell = "py-2 pl-2 text-right align-top";
  return (
    <table className="mt-5 w-full text-small">
      <caption className="mb-1 text-left text-small font-medium">Margin by line</caption>
      <thead className="text-micro text-ink-3">
        <tr>
          <th scope="col" className="pb-1 text-left font-medium">
            Item
          </th>
          <th scope="col" className="pb-1 pl-2 text-right font-medium">
            Cost
          </th>
          <th scope="col" className="pb-1 pl-2 text-right font-medium">
            Price
          </th>
          <th scope="col" className="pb-1 pl-2 text-right font-medium">
            Margin
          </th>
        </tr>
      </thead>
      {lines.map((line) => {
        const story = priceStory(line);
        return (
          <tbody key={line.position} className="border-t border-line">
            <tr>
              <th scope="row" className="py-2 text-left align-top font-medium wrap-anywhere">
                {line.mpn}
              </th>
              <td className={cell}>{amount(line.cost)}</td>
              <td className={cell}>{amount(line.unitPrice)}</td>
              <td className={cell}>{percent(line.marginPct)}</td>
            </tr>
            {story.length > 0 || line.vendor ? (
              <tr>
                <td colSpan={4} className="pb-2 text-pretty text-ink-2">
                  {story.join(" ")}
                  {line.vendor ? ` Special order from ${line.vendor}.` : null}
                </td>
              </tr>
            ) : null}
          </tbody>
        );
      })}
    </table>
  );
}
