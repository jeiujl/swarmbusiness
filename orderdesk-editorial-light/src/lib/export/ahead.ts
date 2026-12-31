/**
 * Everything an export needs from the network, fetched before anybody asks, so
 * files are made without one too. Imported the way the exports import it: what
 * is asked for in another way arrives as another file.
 */
export async function fetchExports(): Promise<void> {
  const [{ loadPdfFonts }, { browserFonts }] = await Promise.all([
    import("@/lib/export/pdf-theme"),
    import("@/lib/export/html-fonts"),
    import("react"),
    import("@/lib/export/quote-pdf"),
    import("@/lib/export/quote-html"),
    import("@/lib/export/quote-email"),
    import("@/lib/export/erp"),
    import("@/lib/export/layouts"),
    import("@/lib/export/eml"),
    import("@/lib/export/zip"),
    import("@/lib/export/print"),
  ]);
  await browserFonts();
  await loadPdfFonts();
}
