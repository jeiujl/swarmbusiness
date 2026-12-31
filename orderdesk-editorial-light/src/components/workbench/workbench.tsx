"use client";

import { useEffect } from "react";
import { rfqDoc } from "@/lib/desk";
import { findRfq } from "@/lib/documents";
import { useNow } from "@/lib/hooks";
import { useDesk, useOrder } from "@/lib/store";
import { closeDialog, useBench } from "./bench";
import { DropZone } from "./drop-zone";
import { EditTextDialog } from "./edit-text-dialog";
import { Intake } from "./intake";
import { sheetOf } from "./sheet";
import { Split } from "./split-view";
import { useIntake } from "./use-intake";

/**
 * One screen, two addresses. A seed request lives at /rfq/<id>; pasted and
 * dropped ones live at /, which is a blank sheet until there is one.
 */
export function Workbench({ rfqId }: { rfqId?: string }) {
  const rfq = findRfq(rfqId);
  const now = useNow();
  const onBench = useOrder();
  const intake = useIntake();
  const dialog = useBench((s) => s.dialog);

  useEffect(() => {
    if (!rfqId || !now) return;
    const { docId, open } = useDesk.getState();
    if (docId !== rfqId) open(rfqDoc(rfqId)!);
  }, [rfqId, now]);

  // The other kind may still be on the bench for a moment after the address changed.
  const open = onBench && (rfq ? onBench.doc.id === rfq.id : onBench.doc.origin !== "rfq") ? onBench : null;
  const sheet = open?.doc ?? (rfq ? sheetOf(rfq) : null);

  return (
    <>
      {sheet ? <Split key={rfq?.id ?? open?.doc.id} sheet={sheet} open={open} /> : <Intake intake={intake} />}
      <DropZone onFile={intake.readFile} />
      {open && dialog?.kind === "text" ? <EditTextDialog doc={open.doc} about={dialog.about} onClose={closeDialog} /> : null}
    </>
  );
}
