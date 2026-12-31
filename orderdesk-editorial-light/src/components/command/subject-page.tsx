"use client";

import {
  Building2,
  Copy,
  Download,
  ExternalLink,
  FileChartColumn,
  FileInput,
  Inbox,
  MailX,
  ReceiptText,
  UserRound,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, type ReactNode } from "react";
import { Fact, Facts, Quoted, toast } from "@/components/ui";
import { TIERS, TIER_LABEL } from "@/data/categories";
import { BRANCHES, BRANCH_BY_ID, PEOPLE } from "@/data/company";
import { firstWords } from "@/lib/documents";
import { copyText } from "@/lib/download";
import { downloadErpFile, downloadQuotePdf } from "@/lib/export/downloads";
import { count, longDate, money, plural, receivedLabel, unitMoney } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { standingLabel, useGoTo, useInbox } from "@/lib/inbox";
import { checkPrice } from "@/lib/pricing";
import { QUOTE_STATUS_LABEL, quoteStatus } from "@/lib/quotes";
import { undoable, useBook, useDesk, useQuotes, useRules } from "@/lib/store";
import type { Entry, Subject } from "./entry";

export interface SubjectPage {
  title: string;
  /** The few facts worth having without opening it. */
  facts: ReactNode;
  entries: Entry[];
}

async function copy(text: string, what: string) {
  const copied = await copyText(text);
  toast(
    copied
      ? { title: `${what} copied`, body: text }
      : { title: "Nothing was copied", body: "This browser did not allow it.", tone: "check" },
  );
}

/** A named row of up to four figures, lined up with the rows above and below it. */
const FactRow = ({ name, facts }: { name: string; facts: [label: string, value: string][] }) => (
  <div className="col-span-full grid grid-cols-subgrid">
    <span className="text-small text-ink-3 max-sm:col-span-full max-sm:mt-1.5 max-sm:font-medium">{name}</span>
    {facts.map(([label, value]) => (
      <div key={label} className="min-w-0">
        <dt className="truncate text-small text-ink-3">{label}</dt>
        <dd>{value}</dd>
      </div>
    ))}
  </div>
);

/** One item, request, quote or account up close: the facts, then what can be done with it. */
export function useSubjectPage(subject: Subject | null): SubjectPage | null {
  const router = useRouter();
  const goTo = useGoTo();
  const now = useNow();
  const book = useBook();
  const rules = useRules();
  const rows = useInbox(true);
  const quotes = useQuotes();
  const brand = useDesk((s) => s.brand);

  return useMemo(() => {
    if (!subject || !now) return null;
    const { kind, id } = subject;
    const inbox = (q: string) => router.push(`/inbox?owner=all&state=all&q=${encodeURIComponent(q)}`);

    if (kind === "item") {
      const sku = book.sku(id);
      if (!sku) return null;
      const priceFor = (tier: (typeof TIERS)[number]) => checkPrice({ sku, qty: 1, tier, rules }).tierPrice;
      return {
        title: `${sku.brand} ${sku.mpn}`,
        facts: (
          <>
            <p className="text-ink-2">{sku.description}</p>
            <dl className="mt-3 grid grid-cols-[auto_repeat(4,minmax(0,1fr))] gap-x-6 gap-y-2.5 max-sm:grid-cols-[auto_repeat(3,minmax(0,1fr))] max-sm:gap-x-4 max-sm:gap-y-1">
              <FactRow
                name="In stock"
                facts={BRANCHES.map(({ id: branch, city }) => [
                  city,
                  sku.stock[branch] > 0 ? count(sku.stock[branch]) : "Out",
                ])}
              />
              <FactRow name="Price" facts={TIERS.map((tier) => [TIER_LABEL[tier], unitMoney(priceFor(tier))])} />
            </dl>
          </>
        ),
        entries: [
          {
            key: "open",
            icon: ExternalLink,
            title: "Open in the catalog",
            run: () => router.push(`/catalog?item=${encodeURIComponent(sku.id)}`),
          },
          { key: "copy", icon: Copy, title: "Copy part number", run: () => copy(sku.mpn, "Part number") },
          {
            key: "copy-line",
            icon: Copy,
            title: "Copy part number, description and standard price",
            run: () => copy(`${sku.mpn}, ${sku.description}, ${unitMoney(priceFor("standard"))}`, "Item"),
          },
          { key: "asked", icon: Inbox, title: "Requests that asked for it", run: () => inbox(sku.mpn) },
        ],
      };
    }

    if (kind === "quote") {
      const quote = quotes.find((q) => q.id === id);
      if (!quote) return null;
      return {
        title: `Quote ${quote.id}`,
        facts: (
          <Facts>
            <Fact label="Account">{quote.customer.name}</Fact>
            <Fact label="Total">{money(quote.totals.total)}</Fact>
            <Fact label="Status">{QUOTE_STATUS_LABEL[quoteStatus(quote, now)]}</Fact>
            <Fact label="Approved">{longDate(quote.createdAt)}</Fact>
          </Facts>
        ),
        entries: [
          { key: "open", icon: ExternalLink, title: "Open quote", run: () => router.push(`/quotes/${id}`) },
          { key: "pdf", icon: Download, title: "Download PDF", run: () => void downloadQuotePdf(quote, brand) },
          { key: "erp", icon: FileInput, title: "Download ERP file", run: () => void downloadErpFile([quote]) },
          { key: "copy", icon: Copy, title: "Copy quote number", run: () => copy(quote.id, "Quote number") },
        ],
      };
    }

    if (kind === "account") {
      const account = book.customer(id);
      if (!account) return null;
      const [contact] = account.contacts;
      return {
        title: account.name,
        facts: (
          <Facts>
            <Fact label="Prices">{TIER_LABEL[account.tier]}</Fact>
            <Fact label="Branch">{BRANCH_BY_ID[account.branch].city}</Fact>
            <Fact label="Terms">{account.terms}</Fact>
            {contact ? <Fact label="Contact">{`${contact.name}, ${contact.phone}`}</Fact> : null}
            {account.flags?.map((flag) => (
              <Fact key={flag.kind} label="Note">
                {flag.note}
              </Fact>
            ))}
          </Facts>
        ),
        entries: [
          { key: "requests", icon: Inbox, title: "Their requests", run: () => inbox(account.name) },
          {
            key: "quotes",
            icon: ReceiptText,
            title: "Their quotes",
            run: () => router.push(`/quotes?q=${encodeURIComponent(account.name)}`),
          },
          {
            key: "review",
            icon: FileChartColumn,
            title: "Account review",
            run: () => router.push(`/reports?report=account&account=${encodeURIComponent(account.id)}`),
          },
          { key: "copy", icon: Building2, title: "Copy account number", run: () => copy(account.id, "Account number") },
        ],
      };
    }

    const row = rows.find((r) => r.id === id);
    if (!row) return null;
    const { assign, setAside } = useDesk.getState();
    const lines = row.open?.order.lines.length ?? 0;
    return {
      title: row.doc.title,
      facts: (
        <>
          <p className="line-clamp-2">
            <Quoted>{firstWords(row.doc)}</Quoted>
          </p>
          <Facts className="mt-3">
            <Fact label="From">{row.open?.order.customer?.name ?? row.doc.from?.name ?? "Unknown sender"}</Fact>
            <Fact label="Arrived">{receivedLabel(row.doc.receivedAt, now)}</Fact>
            <Fact label="Lines">{lines > 0 ? plural(lines, "line") : "No parts in it"}</Fact>
            <Fact label="Stands at">{standingLabel(row)}</Fact>
          </Facts>
        </>
      ),
      entries: [
        { key: "open", icon: ExternalLink, title: "Open request", run: () => goTo(id) },
        ...PEOPLE.filter((person) => person.role === "rep" && person.id !== row.owner).map(
          (person): Entry => ({
            key: `assign:${person.id}`,
            icon: UserRound,
            title: `Assign to ${person.name}`,
            run: () => {
              const undo = undoable([id], () => assign([id], person.id));
              toast({ title: `Assigned to ${person.name}`, body: row.doc.title, action: { label: "Undo", run: undo } });
            },
          }),
        ),
        ...(row.standing === "todo"
          ? [
              {
                key: "aside",
                icon: MailX,
                title: "Not a request",
                run: () => {
                  const undo = undoable([id], () => setAside([id], true));
                  toast({ title: "Set aside as not a request", body: row.doc.title, action: { label: "Undo", run: undo } });
                },
              } satisfies Entry,
            ]
          : []),
      ],
    };
  }, [subject, now, book, rules, rows, quotes, brand, router, goTo]);
}
