"use client";

import { ArrowLeft, ArrowRight, Copy, FilePlus2, FileText, PencilLine } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button, buttonClass, IconButton } from "@/components/ui";
import { clockTime, daysBetween, receivedLabel } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { useGoTo, useNeighbours } from "@/lib/inbox";
import { useDesk } from "@/lib/store";
import type { EngineResult, SourceDoc } from "@/lib/types";
import { copyText } from "./copy";
import { EditTextDialog } from "./edit-text-dialog";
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

/** A narrow pane has room for the icons only. */
const Tool = ({ children }: { children: ReactNode }) => (
  <span className="@max-[27rem]/source:sr-only">{children}</span>
);

/**
 * The contractor's document. doc is null until the browser knows what day it
 * is; the sheet is already there by then, so only the date and the marks arrive.
 */
export function SourcePane({
  sheet,
  doc,
  result,
  sweeping,
}: {
  sheet: SheetDoc;
  doc: SourceDoc | null;
  result: EngineResult | null;
  sweeping: boolean;
}) {
  const now = useNow();
  const [editing, setEditing] = useState(false);
  const seeded = sheet.origin === "rfq";

  return (
    <>
      <div className="flex h-12 shrink-0 items-center gap-1 pr-3 pl-4">
        <div className="max-lg:hidden">
          <RequestSteps docId={doc?.id ?? null} />
        </div>
        <p className="ml-1.5 min-w-0 truncate text-small text-ink-2">
          {seeded ? (doc?.id ?? "\u00a0") : sheet.title}
        </p>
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
            disabled={!doc}
            onClick={() => setEditing(true)}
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
      <div data-pane="source" className="min-h-0 flex-1 overflow-y-auto px-6 pt-1 pb-16 max-sm:px-4">
        <Sheet
          doc={sheet}
          received={doc && now ? receivedAtLabel(doc.receivedAt, now) : null}
          result={result}
          sweeping={sweeping}
        />
      </div>
      {doc ? <EditTextDialog doc={doc} open={editing} onClose={() => setEditing(false)} /> : null}
    </>
  );
}
