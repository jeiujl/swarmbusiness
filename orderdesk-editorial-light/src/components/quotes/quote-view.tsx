"use client";

import { Columns3, Copy, Download, FileSpreadsheet, Palette, Printer } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Badge, Button, LinkButton, Page, Skeleton } from "@/components/ui";
import { useCommands, type Command } from "@/lib/commands";
import {
  copyQuoteForEmail,
  downloadErpFile,
  downloadQuoteHtml,
  downloadQuotePdf,
  printQuote,
} from "@/lib/export/downloads";
import { quoteSheetHtml } from "@/lib/export/quote-html";
import { nameOnPaper } from "@/lib/export/ship-to";
import { plural } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { isReleased, quoteStatus } from "@/lib/quotes";
import { useDesk, useQuote, useVersions } from "@/lib/store";
import type { Quote } from "@/lib/types";
import { versionAt, whichThereAre } from "@/lib/versions";
import { BrandingDialog } from "./branding-dialog";
import { PaperSheet } from "./paper-sheet";
import { QuoteFiles } from "./quote-files";
import { QuoteHistory } from "./quote-history";
import { QuoteInternal } from "./quote-internal";
import { QuoteNextStep, Replaced, StatusBadge } from "./quote-status";

/** One quote: the sheet exactly as it prints, and beside it what to do with it. */
export function QuoteView({ id }: { id: string }) {
  const now = useNow();
  const quote = useQuote(id);
  if (!now) return <Loading />;
  if (!quote) return <UnknownQuote id={id} />;
  return <AskedFor quote={quote} now={now} />;
}

/** The quote as it is now, or the version of it that the address asks for. */
function AskedFor({ quote, now }: { quote: Quote; now: Date }) {
  const versions = useVersions(quote);
  const asked = useSearchParams().get("revision");
  const shown = asked === null ? quote : versionAt(versions, Number(asked));
  return shown ? <FiledQuote quote={quote} versions={versions} shown={shown} now={now} /> : <UnknownRevision quote={quote} versions={versions} asked={asked!} />;
}

const WIDE = {
  frame: "@min-[1000px]:grid @min-[1000px]:h-full @min-[1000px]:grid-cols-[minmax(0,1fr)_352px]",
  aside:
    "@min-[1000px]:order-2 @min-[1000px]:block @min-[1000px]:overflow-y-auto @min-[1000px]:border-l @min-[1000px]:border-line",
  sheet: "@min-[1000px]:order-1 @min-[1000px]:overflow-y-auto",
};

/**
 * Two panes with their own scrolling when there is room for the sheet at full
 * size beside the rest. Otherwise one column: what to do, the sheet, its story.
 */
function Frame({ sheet, todo, story }: { sheet: ReactNode; todo?: ReactNode; story?: ReactNode }) {
  return (
    <div className="@container h-full">
      <div className={`flex flex-col ${WIDE.frame}`}>
        <aside aria-label="About this quote" className={`contents ${WIDE.aside}`}>
          <div className="order-1 grid @min-[640px]:@max-[1000px]:grid-cols-[minmax(0,1fr)_340px]">{todo}</div>
          <div className="order-3 grid @min-[640px]:@max-[1000px]:grid-cols-[300px_minmax(0,1fr)]">{story}</div>
        </aside>
        <section
          aria-label="The quote as it prints"
          tabIndex={0}
          className={`isolate order-2 bg-desk p-6 -outline-offset-2 max-sm:border-t max-sm:border-line max-sm:bg-paper max-sm:p-0 ${WIDE.sheet}`}
        >
          {/* Under the focus ring, which the sheet would cover where it reaches the edges. */}
          <div className="relative -z-1">{sheet}</div>
        </section>
      </div>
    </div>
  );
}

function Loading() {
  return (
    <Frame
      sheet={<Skeleton className="mx-auto aspect-[17/22] w-full max-w-[816px] bg-paper shadow-paper" />}
      todo={
        <div className="px-5 pt-6 pb-6">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="mt-3 h-7 w-52" />
          <Skeleton className="mt-3 h-4 w-64" />
          <Skeleton className="mt-6 h-9 w-56" />
        </div>
      }
    />
  );
}

function Section({ title, children, className = "" }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={`border-t border-line px-5 py-5 ${className}`}>
      <h2 className="mb-3 text-lead font-semibold">{title}</h2>
      {children}
    </section>
  );
}

/** Another version of the quote takes the button or the link that opened it away. The keyboard then goes to the head of the page. */
function useFocusOnVersion(revision: number) {
  const heading = useRef<HTMLHeadingElement>(null);
  const known = useRef(revision);
  useEffect(() => {
    if (known.current === revision) return;
    known.current = revision;
    if (document.activeElement === document.body) heading.current?.focus({ preventScroll: true });
  }, [revision]);
  return heading;
}

/** shown is the version on the sheet: the one that counts, or one that it replaced. */
function FiledQuote({ quote, versions, shown, now }: { quote: Quote; versions: Quote[]; shown: Quote; now: Date }) {
  const brand = useDesk((s) => s.brand);
  const router = useRouter();
  const [branding, setBranding] = useState(false);
  const html = useMemo(() => quoteSheetHtml(shown, brand), [shown, brand]);
  const status = quoteStatus(quote, now);
  const isNow = shown === quote;
  const heading = useFocusOnVersion(shown.revision);

  useCommands(
    useMemo((): Command[] => {
      const group = "This quote";
      const papers: Command[] = [
        { id: "quote.pdf", label: "Download PDF", group, icon: Download, run: () => void downloadQuotePdf(shown, brand) },
        { id: "quote.html", label: "Download HTML", group, icon: Download, run: () => void downloadQuoteHtml(shown, brand) },
        {
          id: "quote.copy",
          label: "Copy for email",
          group,
          icon: Copy,
          keywords: ["clipboard", "paste"],
          run: () => void copyQuoteForEmail(shown, brand),
        },
        {
          id: "quote.print",
          label: "Print",
          group,
          icon: Printer,
          keys: "mod+p",
          whileTyping: true,
          run: () => void printQuote(shown, brand),
        },
        {
          id: "quote.branding",
          label: "Change the branding",
          group,
          icon: Palette,
          keywords: ["logo", "color", "letterhead"],
          run: () => setBranding(true),
        },
      ];
      // Only what counts now is ever ordered.
      if (!isNow) return papers;
      return [
        ...papers,
        {
          id: "quote.erp",
          label: "Save the ERP file",
          group,
          icon: FileSpreadsheet,
          keywords: ["csv", "import", "export"],
          run: () => void downloadErpFile([quote]),
        },
        {
          id: "quote.erp-columns",
          label: "Change the columns of the ERP file",
          group,
          icon: Columns3,
          keywords: ["mapping", "layout"],
          run: () => router.push(`/quotes/erp-file?quote=${quote.id}`),
        },
      ];
    }, [quote, shown, isNow, brand, router]),
  );

  return (
    <>
      <Frame
        sheet={<PaperSheet html={html} />}
        todo={
          <>
            <div className="px-5 pt-6 pb-5">
              <Link href="/quotes" className="text-small font-medium text-carbon hover:underline touch:inline-block touch:py-2">
                All quotes
              </Link>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                <h1 ref={heading} tabIndex={-1} className="rounded-tag text-title font-semibold">
                  Quote {shown.id}
                </h1>
                {isNow ? <StatusBadge status={status} /> : <Badge tone="neutral">Replaced</Badge>}
              </div>
              <p className="mt-1 mb-4 text-body text-ink-2">
                <span className="font-medium text-ink">{nameOnPaper(shown)}</span>
                {[
                  "",
                  ...(nameOnPaper(shown) === shown.customer.name ? [] : [shown.customer.name.toLowerCase()]),
                  plural(shown.lines.length, "line"),
                  // The number stays with its word when the row breaks.
                  ...(quote.revision > 1 ? [`revision\u00a0${shown.revision}`] : []),
                  ...(shown.rush ? ["rush"] : []),
                ].join(", ")}
              </p>
              {isNow ? <QuoteNextStep quote={quote} versions={versions} now={now} /> : <Replaced quote={quote} versions={versions} shown={shown} now={now} />}
            </div>
            <Section
              title="Save or print"
              className="@min-[640px]:@max-[1000px]:border-t-0 @min-[640px]:@max-[1000px]:border-l"
            >
              <QuoteFiles quote={shown} erp={!isNow ? null : status === "won" && !isReleased(quote) ? "first" : "last"} />
              <Button variant="quiet" size="sm" className="mt-2 -ml-2.5" onClick={() => setBranding(true)}>
                Change the branding
              </Button>
            </Section>
          </>
        }
        story={
          <>
            <Section title="History">
              <QuoteHistory quote={quote} versions={versions} shown={shown} now={now} />
            </Section>
            <Section
              title="Internal"
              className="bg-desk pb-10 @min-[640px]:@max-[1000px]:border-l"
            >
              <QuoteInternal quote={shown} />
            </Section>
          </>
        }
      />
      <BrandingDialog open={branding} onClose={() => setBranding(false)} quote={shown} />
    </>
  );
}

function UnknownRevision({ quote, versions, asked }: { quote: Quote; versions: Quote[]; asked: string }) {
  return (
    <Page title={`There is no revision ${asked} of ${quote.id}`} description={whichThereAre(versions.map(({ revision }) => revision))}>
      <LinkButton href={`/quotes/${quote.id}`} variant="primary">
        Open the quote
      </LinkButton>
    </Page>
  );
}

function UnknownQuote({ id }: { id: string }) {
  return (
    <Page
      title={`There is no quote ${id} here`}
      description="Quotes are kept in the browser that approved them. If someone else approved this one, ask them for the PDF. If the demo was reset, the quote went with it."
    >
      <div className="flex flex-wrap gap-2">
        <LinkButton href="/quotes" variant="primary">
          See all quotes
        </LinkButton>
        <LinkButton href="/inbox">Open the inbox</LinkButton>
      </div>
    </Page>
  );
}
