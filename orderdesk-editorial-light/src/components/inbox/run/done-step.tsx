"use client";

import { Download, FileDown } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { Landing, Step } from "@/components/shell/task";
import { Button, LinkButton, Td, Th } from "@/components/ui";
import { useCommands, type Command } from "@/lib/commands";
import { downloadErpFile, downloadQuotesZip } from "@/lib/export/downloads";
import { duration, money, percent, plural } from "@/lib/format";
import { useDesk, useQuotes } from "@/lib/store";
import { questionsLeft, type RunQuestion, type Sorted } from "./questions";
import { APPROVE, DECIDE, go, useSession } from "./session";

type Task = "erp" | "pdf";

/** "about 4 seconds a line". Nobody believes a second a line for nine lines in one second, so it says less. */
function pace(seconds: number, lines: number): string {
  const each = seconds / Math.max(1, lines);
  return each < 1 ? "less than a second a line" : `about ${duration(each)} a line`;
}

function Left({ children, action }: { children: ReactNode; action: ReactNode }) {
  return (
    <li className="flex min-h-12 items-center justify-between gap-4 border-b border-line px-4 py-1.5">
      <p>{children}</p>
      {action}
    </li>
  );
}

/** What the run came to, the files for it, and what is left. */
export function DoneStep({ list, sorted }: { list: RunQuestion[]; sorted: Sorted }) {
  const all = useQuotes();
  const brand = useDesk((s) => s.brand);
  const { quoteIds, spent } = useSession();
  const [busy, setBusy] = useState<Task | null>(null);

  const quotes = useMemo(
    () => quoteIds.flatMap((id) => all.find((quote) => quote.id === id) ?? []),
    [all, quoteIds],
  );
  const lines = quotes.reduce((n, quote) => n + quote.lines.length, 0);
  const total = quotes.reduce((n, quote) => n + quote.totals.total, 0);
  const kept = quotes.reduce((n, quote) => n + quote.totals.recovered, 0);
  const { ready, waiting, open, nothing, aside } = sorted;
  const questions = questionsLeft(list, open);
  const some = ready.length + waiting.length + open.length + nothing.length + aside.length > 0;

  const run = useMemo(
    () => async (task: Task) => {
      setBusy(task);
      await (task === "erp" ? downloadErpFile(quotes) : downloadQuotesZip(quotes, brand));
      setBusy(null);
    },
    [quotes, brand],
  );
  useCommands(
    useMemo(
      (): Command[] => [
        { id: "run.erp", label: "Download the ERP file for this run", group: "Morning run", icon: Download, run: () => void run("erp") },
        { id: "run.pdfs", label: "Download the quotes of this run as PDFs", group: "Morning run", icon: FileDown, run: () => void run("pdf") },
      ],
      [run],
    ),
  );

  return (
    <Step
      status={<LinkButton href="/inbox" variant="quiet" className="-ml-3.5">Back to the inbox</LinkButton>}
      actions={
        <>
          <Button icon={<FileDown className="size-4" />} busy={busy === "pdf"} onClick={() => run("pdf")}>
            All quotes as PDFs
          </Button>
          <Button variant="primary" icon={<Download className="size-4" />} busy={busy === "erp"} onClick={() => run("erp")}>
            Download the ERP file
          </Button>
        </>
      }
    >
      <div className="@container mx-auto w-full max-w-[64rem] px-6 pt-10 pb-12 max-sm:px-4 max-sm:pt-6">
        <Landing className="text-display!">
          {plural(quotes.length, "quote")} filed in {duration(Math.max(1, spent))}
        </Landing>
        <p className="mt-2 max-w-[68ch] text-lead text-pretty text-ink-2">
          {money(total)} across {plural(lines, "line")}, {pace(spent, lines)}.
          {kept > 0 ? ` ${money(kept)} of margin was kept.` : null} Nothing has gone to a customer yet: send each quote from its own page.
        </p>

        <table aria-label="Quotes filed in this run" className="mt-8 w-full table-fixed border-separate border-spacing-0">
          <thead>
            <tr>
              <Th className="w-32 @max-[40rem]:w-26">Quote</Th>
              <Th>Account</Th>
              <Th align="right" className="w-20 @max-[40rem]:hidden">Lines</Th>
              <Th align="right" className="w-24 @max-[40rem]:hidden">Margin</Th>
              <Th align="right" className="w-36 @max-[40rem]:w-28">Total</Th>
            </tr>
          </thead>
          <tbody>
            {quotes.map((quote) => (
              <tr key={quote.id} className="hover:bg-desk">
                <Td>
                  <Link
                    href={`/quotes/${quote.id}`}
                    className="rounded-tag font-medium text-carbon hover:underline touch:inline-flex touch:min-h-10 touch:items-center"
                  >
                    {quote.id}
                  </Link>
                </Td>
                <Td title={quote.customer.name} className="truncate @max-[40rem]:py-2 @max-[40rem]:whitespace-normal">
                  {quote.customer.name}
                  {quote.customer.id === null && quote.contact ? <span className="text-ink-2">, {quote.contact}</span> : null}
                </Td>
                <Td align="right" className="@max-[40rem]:hidden">{quote.lines.length}</Td>
                <Td align="right" className="@max-[40rem]:hidden">{percent(quote.totals.marginPct)}</Td>
                <Td align="right" className="font-medium">{money(quote.totals.total)}</Td>
              </tr>
            ))}
          </tbody>
        </table>

        {some ? (
          <section className="mt-10">
            <h3 className="font-semibold">What is left</h3>
            <ul className="mt-2 border-t border-line">
              {ready.length > 0 ? (
                <Left action={<Button size="sm" onClick={() => go(APPROVE)}>Go back to {ready.length === 1 ? "it" : "them"}</Button>}>
                  {plural(ready.length, "order")} not ticked at approval
                </Left>
              ) : null}
              {open.length > 0 ? (
                <Left action={<Button size="sm" onClick={() => go(DECIDE)}>Answer them</Button>}>
                  {plural(open.length, "order")} with {plural(questions, "open question")}
                </Left>
              ) : null}
              {waiting.length > 0 ? (
                <Left action={<LinkButton size="sm" href="/approvals">See Approvals</LinkButton>}>
                  {plural(waiting.length, "order")} waiting on a manager
                </Left>
              ) : null}
              {nothing.length > 0 ? (
                <Left action={<LinkButton size="sm" href="/inbox">See the inbox</LinkButton>}>
                  {plural(nothing.length, "request")} with nothing to quote
                </Left>
              ) : null}
              {aside.length > 0 ? (
                <Left action={<LinkButton size="sm" href="/inbox?state=aside">See {aside.length === 1 ? "it" : "them"}</LinkButton>}>
                  {plural(aside.length, "message")} set aside
                </Left>
              ) : null}
            </ul>
          </section>
        ) : (
          <p className="mt-8 text-ink-2">Nothing is left from this run.</p>
        )}
      </div>
    </Step>
  );
}
