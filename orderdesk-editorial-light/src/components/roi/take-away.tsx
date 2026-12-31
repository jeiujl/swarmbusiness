"use client";

import { FileSpreadsheet, FileText, Globe, Link2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useWidth } from "@/components/charts";
import { Button, Field, TextInput, toast } from "@/components/ui";
import { download } from "@/lib/download";
import { safeFileName } from "@/lib/export/filenames";
import { useNow } from "@/lib/hooks";
import { tryAgain } from "@/lib/offline";
import { businessCase, type BusinessCase } from "@/lib/roi-case";
import { businessCaseHtml, firstSheetHtml } from "@/lib/roi-case-html";
import { roiCsv } from "@/lib/roi-csv";
import { copyLink, linkTo } from "./calculator";
import { setCompany, type Roi } from "./roi-state";
import { Section, SPLIT } from "./section";

export const TAKE_AWAY_ID = "business-case";

const describe = (roi: Roi, date: Date): BusinessCase => {
  const link = linkTo(roi);
  return businessCase({
    inputs: roi.inputs,
    sources: roi.defaults.sources,
    isEdited: roi.isEdited,
    company: roi.company,
    date,
    link: link.opensElsewhere ? link.href : null,
  });
};

type Format = "pdf" | "html" | "csv";
const WORDS: Record<Format, { made: string; failed: string }> = {
  pdf: { made: "PDF saved", failed: "The PDF was not made" },
  html: { made: "HTML file saved", failed: "The HTML file was not made" },
  csv: { made: "Spreadsheet saved", failed: "The spreadsheet was not made" },
};

/** The heavy parts load when they are first asked for. */
async function contentOf(format: Format, roi: Roi, of: BusinessCase): Promise<Blob | string> {
  if (format === "csv") return roiCsv(roi.inputs, of);
  if (format === "html") {
    const { browserFonts } = await import("@/lib/export/html-fonts");
    return businessCaseHtml(of, await browserFonts());
  }
  const [{ pdfBlob }, { BusinessCasePdf }] = await Promise.all([
    import("@/lib/export/pdf-theme"),
    import("@/lib/export/business-case"),
  ]);
  return pdfBlob(<BusinessCasePdf of={of} />);
}

/** Makes the file and saves it, and says so. Pitch mode hands the business case over with it. */
export async function save(format: Format, roi: Roi) {
  try {
    const of = describe(roi, new Date());
    const filename = `${safeFileName(of.company ? `${of.title} ${of.company}` : `${of.title} OrderDesk Pro`)}.${format}`;
    download(filename, await contentOf(format, roi, of), format === "csv" ? "text/csv" : "text/html");
    toast({ title: WORDS[format].made, body: filename });
  } catch {
    toast({ tone: "check", title: WORDS[format].failed, body: tryAgain("Reload the page and try again. Your numbers are kept.") });
  }
}

/** Letter paper at 96 dots an inch. */
const SHEET = { width: 816, height: 1056 };
const FACES = [400, 600]
  .map(
    (weight) =>
      `@font-face{font-family:"Public Sans";font-weight:${weight};src:url(/fonts/PublicSans-${weight}.woff) format("woff")}`,
  )
  .join("");

/** The first page as it stands now. Drawn from the same file that is saved. */
function Preview({ page }: { page: string }) {
  const [box, width] = useWidth();
  const frame = useRef<HTMLIFrameElement>(null);
  const [first] = useState(page);
  const [loaded, setLoaded] = useState(false);

  // Swapping the text inside keeps the page from blinking while a slider moves.
  // Before the frame has loaded, what is written into it is lost.
  useEffect(() => {
    const body = frame.current?.contentDocument?.body;
    if (loaded && body) body.innerHTML = new DOMParser().parseFromString(page, "text/html").body.innerHTML;
  }, [page, loaded]);

  return (
    <div
      ref={box}
      aria-hidden="true"
      className="relative w-full max-w-[560px] overflow-hidden rounded-sheet bg-paper shadow-paper"
      style={{ aspectRatio: `${SHEET.width} / ${SHEET.height}` }}
    >
      <iframe
        ref={frame}
        title="Preview of the business case"
        srcDoc={first}
        onLoad={() => setLoaded(true)}
        sandbox="allow-same-origin"
        tabIndex={-1}
        className="pointer-events-none absolute top-0 left-0 origin-top-left border-0"
        style={{ ...SHEET, transform: `scale(${width / SHEET.width})` }}
      />
    </div>
  );
}

/** The argument as a file: for the partner who was not in the room. */
export function TakeAway({ roi }: { roi: Roi }) {
  const [busy, setBusy] = useState<Format | null>(null);
  const now = useNow();
  const page = useMemo(() => (now ? firstSheetHtml(describe(roi, now), FACES) : null), [roi, now]);
  const run = async (format: Format) => {
    setBusy(format);
    await save(format, roi);
    setBusy(null);
  };

  return (
    <Section
      id={TAKE_AWAY_ID}
      title="Take it with you"
      lead="For a partner, a bookkeeper or a bank. Two pages: the answer, how each part is worked out, every number it assumes and where that came from, and what was left out."
    >
      <div className={SPLIT}>
        <div className="flex max-w-md flex-col gap-6">
          <Field label="Prepared for" hint="Printed at the top. It stays in this browser and in links you copy.">
            {(id, aria) => (
              <TextInput
                id={id}
                {...aria}
                value={roi.company}
                placeholder="Company name"
                maxLength={80}
                autoComplete="organization"
                onChange={(event) => setCompany(event.target.value)}
              />
            )}
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              icon={<FileText className="size-4" />}
              busy={busy === "pdf"}
              onClick={() => run("pdf")}
            >
              Download PDF
            </Button>
            <Button icon={<Globe className="size-4" />} busy={busy === "html"} onClick={() => run("html")}>
              Download HTML
            </Button>
            <Button icon={<FileSpreadsheet className="size-4" />} busy={busy === "csv"} onClick={() => run("csv")}>
              Spreadsheet
            </Button>
            <Button icon={<Link2 className="size-4" />} onClick={() => copyLink(roi)}>
              Copy link
            </Button>
          </div>
          <p className="text-small text-pretty text-ink-2">
            The spreadsheet is a CSV with the formulas left in: change a number and the year works itself out
            again. The link opens this page with your numbers filled in.
          </p>
        </div>
        {page ? <Preview page={page} /> : <div className="aspect-[816/1056] w-full max-w-[560px]" />}
      </div>
    </Section>
  );
}
