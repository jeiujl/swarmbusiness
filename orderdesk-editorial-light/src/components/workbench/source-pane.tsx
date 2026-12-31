"use client";

import { ArrowLeft, ArrowRight, Copy, FilePlus2, FileText, PencilLine } from "lucide-react";
import { useMemo, type ReactNode } from "react";
import { withNewLine } from "@/components/order/new-line";
import { withRemarks } from "@/components/order/remarks";
import { Button, buttonClass, IconButton } from "@/components/ui";
import { cameFrom } from "@/lib/documents";
import { clockTime, daysBetween, receivedLabel } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { useGoTo, useNeighbours } from "@/lib/inbox";
import { STAGES, useDesk, type OpenOrder } from "@/lib/store";
import { editText, useBench } from "./bench";
import { copyText } from "./copy";
import { PickedWords } from "./picked-words";
import { Sheet, type SheetDoc } from "./sheet";

/** "Today, 7:42 AM", "Yesterday, 2:20 PM", "Tue, Jan 12, 2:20 PM" */
function receivedAtLabel(at: string, now: Date): string {
  const day = daysBetween(at, now) <= 0 ? "Today" : receivedLabel(at, now);
  return `${day}, ${clockTime(at)}`;
}

export function RequestSteps({ docId }: { docId: string | null }) {
  const { previous, next } = useNeighbours(docId);
  const goTo = useGoTo();
  return (
    <div className="flex">
      <IconButton
        label="Previous request"
        keys="["
        icon={<ArrowLeft className="size-4" />}
        disabled={!previous}
        onClick={() => previous && goTo(previous)}
      />
      <IconButton
        label="Next request"
        keys="]"
        icon={<ArrowRight className="size-4" />}
        disabled={!next}
        onClick={() => next && goTo(next)}
      />
    </div>
  );
}

/** A request is known by its number. Anything else has its name on the sheet, so this says where it came from, or that its text is not all theirs. */
const labelFor = ({ origin }: SheetDoc, id = "\u00a0", isEdited = false) => {
  if (!isEdited) return cameFrom({ origin, id });
  return origin === "rfq" ? `${id}, edited` : "Edited here";
};

/** A narrow pane has room for the icons only. */
const Tool = ({ children }: { children: ReactNode }) => (
  <span className="@max-[27rem]/source:sr-only">{children}</span>
);

/** What was read, with the words of a line that is being added right now. */
function useReading(open: OpenOrder | null) {
  const picked = useBench((s) => s.adding?.picked);
  return useMemo(() => {
    if (!open) return null;
    const result = withRemarks(open);
    return picked ? withNewLine(result, open.doc.text, picked) : result;
  }, [open, picked]);
}

/**
 * The contractor's document. open is null until the browser knows what day it
 * is; the sheet is already there by then, so only the date and the marks arrive.
 */
export function SourcePane({
  sheet,
  open,
  stage,
}: {
  sheet: SheetDoc;
  open: OpenOrder | null;
  stage: number;
}) {
  const now = useNow();
  const reading = useReading(open);
  const doc = open?.doc ?? null;
  const seeded = sheet.origin === "rfq";

  return (
    <>
      <div className="flex h-12 shrink-0 items-center gap-1 pr-3 pl-4 @max-[22rem]/source:pr-0 @max-[22rem]/source:pl-1">
        <div className="max-lg:hidden">
          <RequestSteps docId={doc?.id ?? null} />
        </div>
        <p className="ml-1.5 min-w-0 truncate text-small text-ink-2">{labelFor(sheet, doc?.id, open?.work.text !== undefined)}</p>
        <div className="ml-auto flex shrink-0 items-center">
          <Button
            variant="quiet"
            size="sm"
            icon={<Copy className="size-3.5" />}
            onClick={() => copyText(sheet.text)}
          >
            <Tool>Copy</Tool>
          </Button>
          {seeded && sheet.attachment ? (
            <a
              href={`/rfqs/${encodeURIComponent(sheet.attachment.filename)}`}
              target="_blank"
              rel="noreferrer"
              className={buttonClass("quiet", "sm")}
            >
              <FileText aria-hidden="true" className="size-3.5" />
              <Tool>Open PDF</Tool>
            </a>
          ) : null}
          <Button
            variant="quiet"
            size="sm"
            icon={<PencilLine className="size-3.5" />}
            // What was filed is what the quote was made from.
            disabled={!open || open.work.approved}
            onClick={() => editText()}
          >
            <Tool>Edit text</Tool>
          </Button>
          {seeded ? null : (
            <Button
              variant="quiet"
              size="sm"
              icon={<FilePlus2 className="size-3.5" />}
              onClick={() => useDesk.getState().close()}
            >
              <Tool>New request</Tool>
            </Button>
          )}
        </div>
      </div>
      <div
        data-pane="source"
        className="relative min-h-0 flex-1 overflow-y-auto px-6 pt-1 pb-16 max-sm:px-4 @max-[22rem]/source:px-3"
      >
        <Sheet
          doc={sheet}
          received={doc && now ? receivedAtLabel(doc.receivedAt, now) : null}
          result={reading}
          sweeping={open !== null && stage === 0}
        />
        {open && stage === STAGES.length && !open.work.approved ? <PickedWords open={open} /> : null}
      </div>
    </>
  );
}
