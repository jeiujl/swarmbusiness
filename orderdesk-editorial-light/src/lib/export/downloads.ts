"use client";

import { toast } from "@/components/ui";
import { download } from "@/lib/download";
import { quoteFileName, quotesName, safeFileName } from "@/lib/export/filenames";
import { plural } from "@/lib/format";
import { tryAgain } from "@/lib/offline";
import { orderWrittenBefore } from "@/lib/quotes";
import { useDesk } from "@/lib/store";
import type { Report, Table } from "@/lib/export/report-model";
import type { Brand, Quote } from "@/lib/types";

/**
 * Everything the app saves to a file, each safe to call from a click. The heavy
 * parts load when first used. None of these throw: they say what went wrong in
 * a toast, and resolve when the file has been handed to the browser.
 */

/** Runs an export and reports a failure in words. True when it worked. */
async function attempt(what: string, work: () => Promise<void>): Promise<boolean> {
  try {
    await work();
    return true;
  } catch {
    toast({
      title: `${what} was not made`,
      body: tryAgain("The app may have been updated since you opened it. Your work is saved, so reload the page and try again."),
      tone: "check",
    });
    return false;
  }
}

/** A quote as a PDF, ready to save or to attach. */
export async function quotePdfBlob(quote: Quote, brand: Brand): Promise<Blob> {
  const [{ createElement }, { pdfBlob }, { QuotePdf }] = await Promise.all([
    import("react"),
    import("@/lib/export/pdf-theme"),
    import("@/lib/export/quote-pdf"),
  ]);
  return pdfBlob(createElement(QuotePdf, { quote, brand }));
}

/** A quote as one HTML file with its fonts inside. */
export async function quoteHtmlFile(quote: Quote, brand: Brand): Promise<string> {
  const [{ quoteHtml }, { browserFonts }] = await Promise.all([
    import("@/lib/export/quote-html"),
    import("@/lib/export/html-fonts"),
  ]);
  return quoteHtml(quote, brand, await browserFonts());
}

export const downloadQuotePdf = (quote: Quote, brand: Brand): Promise<boolean> =>
  attempt("The PDF", async () => {
    const filename = quoteFileName(quote, "pdf");
    download(filename, await quotePdfBlob(quote, brand));
    toast({ title: "PDF saved", body: filename });
  });

export const downloadQuoteHtml = (quote: Quote, brand: Brand): Promise<boolean> =>
  attempt("The HTML file", async () => {
    const filename = quoteFileName(quote, "html");
    download(filename, await quoteHtmlFile(quote, brand), "text/html");
    toast({ title: "HTML file saved", body: filename });
  });

/** Sends the quote to the printer, exactly as it is in the file. */
export const printQuote = (quote: Quote, brand: Brand): Promise<boolean> =>
  attempt("The print-out", async () => {
    const { printHtml } = await import("@/lib/export/print");
    await printHtml(await quoteHtmlFile(quote, brand));
  });

/**
 * Puts the quote on the clipboard twice: as a formatted table for a mail or a
 * document, and as plain text for everything else.
 */
export async function copyQuoteForEmail(quote: Quote, brand: Brand): Promise<boolean> {
  const forms = import("@/lib/export/quote-email").then(({ quoteTable, quoteText }) => ({
    "text/html": quoteTable(quote, brand).text,
    "text/plain": quoteText(quote, brand),
  }));
  const as = (type: "text/html" | "text/plain") =>
    forms.then((form) => new Blob([form[type]], { type }));
  try {
    // Browsers allow this only while the click is still being handled, so the content follows later.
    await navigator.clipboard.write([
      new ClipboardItem({ "text/html": as("text/html"), "text/plain": as("text/plain") }),
    ]);
    toast({ title: `Quote ${quote.id} copied`, body: "Paste it into an email. It keeps its table." });
    return true;
  } catch {
    toast({
      title: "The quote was not copied",
      body: "This browser did not allow it. Allow clipboard access for this site, or download the HTML file.",
      tone: "check",
    });
    return false;
  }
}

/** An unsent email with the quote in it and the PDF attached, for the rep's own mail program. */
export const downloadQuoteEmail = (
  quote: Quote,
  brand: Brand,
  { to, subject, text }: { to: string[]; subject: string; text: string },
): Promise<boolean> =>
  attempt("The email", async () => {
    const [{ eml }, { quoteEmail }] = await Promise.all([
      import("@/lib/export/eml"),
      import("@/lib/export/quote-email"),
    ]);
    const pdf = await quotePdfBlob(quote, brand);
    const mail = quoteEmail(quote, brand, text);
    const attachment = {
      filename: quoteFileName(quote, "pdf"),
      type: "application/pdf",
      data: new Uint8Array(await pdf.arrayBuffer()),
    };
    const file = eml({ ...mail, to, subject, attachments: [attachment] }, `${quote.id}-${quote.revision}`);
    download(quoteFileName(quote, "eml"), file, "message/rfc822");
  });

/** Every quote as a PDF, in one zip file. A single quote is saved as it is. */
export const downloadQuotesZip = async (quotes: Quote[], brand: Brand): Promise<boolean> => {
  if (quotes.length === 1) return downloadQuotePdf(quotes[0], brand);
  return attempt("The zip file", async () => {
    if (quotes.length > 5) toast({ title: `Making ${quotes.length} PDFs`, tone: "neutral" });
    const { zip } = await import("@/lib/export/zip");
    const entries = [];
    for (const quote of quotes) {
      const pdf = await quotePdfBlob(quote, brand);
      entries.push({ name: quoteFileName(quote, "pdf"), data: new Uint8Array(await pdf.arrayBuffer()) });
    }
    const filename = `${safeFileName(quotesName(quotes))}.zip`;
    download(filename, new Blob([zip(entries) as BlobPart], { type: "application/zip" }));
    toast({ title: `${plural(quotes.length, "PDF")} saved`, body: filename });
  });
};

/**
 * One import file for all these quotes, in the layout asked for or the one used
 * last. Logs "released" on each quote, so nobody else has to.
 */
export const downloadErpFile = (quotes: Quote[], layoutId?: string): Promise<boolean> =>
  attempt("The ERP file", async () => {
    const [{ erpFile, erpRows }, { erpLayout, useErpLayouts }] = await Promise.all([
      import("@/lib/export/erp"),
      import("@/lib/export/layouts"),
    ]);
    const layout = erpLayout(layoutId);
    const { filename, text, type } = erpFile(quotes, layout);
    const before = orderWrittenBefore(quotes, new Date());
    download(filename, text, type);
    useErpLayouts.getState().use(layout.id);

    const { logQuote } = useDesk.getState();
    for (const { id } of quotes) logQuote(id, "released", `${layout.label} file`);
    const held = quotes.filter((quote) => quote.notices.length > 0).length;
    toast({
      title: `${plural(erpRows(quotes, layout).length, "row")} written for ${layout.label}`,
      body: [filename, before, held > 0 && `${plural(held, "order")} marked as on hold: see the hold column.`]
        .filter(Boolean)
        .join(". ")
        .replace(/\.\. /g, ". "),
    });
  });

/* ------------------------------------------------------------------ */
/* Reports                                                             */
/* ------------------------------------------------------------------ */

async function reportHtmlFile(report: Report, brand: Brand): Promise<string> {
  const [{ reportHtml }, { browserFonts }] = await Promise.all([
    import("@/lib/export/report-html"),
    import("@/lib/export/html-fonts"),
  ]);
  return reportHtml(report, brand, await browserFonts());
}

export const downloadReportPdf = (report: Report, brand: Brand): Promise<boolean> =>
  attempt("The PDF", async () => {
    const [{ createElement }, { pdfBlob }, { ReportPdf }, { reportFileName }] = await Promise.all([
      import("react"),
      import("@/lib/export/pdf-theme"),
      import("@/lib/export/report-pdf"),
      import("@/lib/export/reports"),
    ]);
    const filename = `${reportFileName(report)}.pdf`;
    download(filename, await pdfBlob(createElement(ReportPdf, { report, brand })));
    toast({ title: "PDF saved", body: filename });
  });

export const downloadReportHtml = (report: Report, brand: Brand): Promise<boolean> =>
  attempt("The HTML file", async () => {
    const { reportFileName } = await import("@/lib/export/reports");
    const filename = `${reportFileName(report)}.html`;
    download(filename, await reportHtmlFile(report, brand), "text/html");
    toast({ title: "HTML file saved", body: filename });
  });

/** One table of a report, with every row it has. */
export const downloadReportCsv = (report: Report, table: Table): Promise<boolean> =>
  attempt("The CSV", async () => {
    const { tableCsv, tableFileName } = await import("@/lib/export/report-csv");
    const filename = tableFileName(report, table);
    download(filename, tableCsv(table), "text/csv");
    toast({ title: `${plural(table.csv.rows.length, "row")} saved`, body: filename });
  });

export const printReport = (report: Report, brand: Brand): Promise<boolean> =>
  attempt("The print-out", async () => {
    const { printHtml } = await import("@/lib/export/print");
    await printHtml(await reportHtmlFile(report, brand));
  });
