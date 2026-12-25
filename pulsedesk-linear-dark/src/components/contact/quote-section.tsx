"use client";

import { ago, dayLabel } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { useFill, useVertical, useWorkspace } from "@/lib/store";
import type { Lead, Quote } from "@/lib/types";
import { eachLabel, priceFormat, quantityLabel, quoteTotal } from "./quote-lines";
import { Section } from "./section";

const DAY = 86_400_000;

/** What happened to it last, which is what decides the next call. */
function standing(quote: Quote, now: number): string {
  const { status, sentAt, viewedAt, decidedAt } = quote;
  switch (status) {
    case "draft":
      return "Not sent yet";
    case "sent":
      return sentAt ? `Sent ${ago(sentAt, now)}, not opened yet` : "Sent, not opened yet";
    case "viewed":
      return viewedAt ? `Opened ${ago(viewedAt, now)}, no answer yet` : "Opened, no answer yet";
    case "accepted":
      return decidedAt ? `Accepted ${dayLabel(decidedAt, now)}` : "Accepted";
    case "declined":
      return decidedAt ? `Turned down ${dayLabel(decidedAt, now)}` : "Turned down";
    case "expired":
      return "Ran out";
  }
}

function goodUntil({ status, sentAt, validDays }: Quote, now: number): string | null {
  if (!sentAt || (status !== "sent" && status !== "viewed")) return null;
  const until = sentAt + validDays * DAY;
  const date = new Date(until).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return until < now ? `Ran out ${date}` : `Good until ${date}`;
}

function QuoteDetail({ quote, lead }: { quote: Quote; lead: Lead }) {
  const fill = useFill();
  const now = useNow();
  const price = priceFormat(quote);
  const total = quoteTotal(quote);
  /* A fee agreement has terms, not prices. */
  const hasPrices = total > 0;
  return (
    <>
      <p className="text-ink-2">{standing(quote, now)}</p>
      <ul className="mt-1">
        {quote.items.map(({ id, description, quantity, unit, unitPrice }) => (
          <li key={id} className="flex justify-between gap-4 border-t py-1.5">
            <span className="min-w-0">
              {fill(description, lead)}
              {hasPrices && quantity !== 1 && (
                <span className="block text-xs text-ink-3">
                  {quantityLabel(quantity, unit)} at {eachLabel(unitPrice)}
                </span>
              )}
            </span>
            {hasPrices && (
              <span className="shrink-0 text-ink-2 tabular-nums">{price(quantity * unitPrice)}</span>
            )}
          </li>
        ))}
        {hasPrices && (
          <li className="flex justify-between gap-4 border-t border-line-strong py-1.5 font-medium">
            Total
            <span className="tabular-nums">{price(total)}</span>
          </li>
        )}
      </ul>
      <p className="text-xs text-pretty text-ink-3">
        {hasPrices && goodUntil(quote, now) ? `${goodUntil(quote, now)}. ` : ""}
        {fill(quote.terms, lead)}
      </p>
    </>
  );
}

export function QuoteSection({ lead }: { lead: Lead }) {
  const { lexicon } = useVertical();
  const { quotes } = useWorkspace();
  const word = lexicon.quote.charAt(0).toUpperCase() + lexicon.quote.slice(1);
  return quotes
    .filter(({ leadId }) => leadId === lead.id)
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((quote) => (
      <Section key={quote.id} title={`${word} ${quote.number}`}>
        <QuoteDetail quote={quote} lead={lead} />
      </Section>
    ));
}
