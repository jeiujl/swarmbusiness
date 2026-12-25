"use client";

import clsx from "clsx";
import { EyeOff, PencilLine } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui";
import { EditTextDialog } from "@/components/workbench/edit-text-dialog";
import { plural } from "@/lib/format";
import { useGoTo, useNeighbours } from "@/lib/inbox";
import { useDesk, type OpenOrder } from "@/lib/store";
import { GUTTER } from "./issue-frame";
import { setAsideWithUndo } from "./order-header";

/** The message holds nothing to sell. Says so, and offers the two things that can be done about it. */
export function NoLines({ open: { doc, work } }: { open: OpenOrder }) {
  const [editing, setEditing] = useState(false);
  const goTo = useGoTo();
  const { nextToDo } = useNeighbours(doc.id);
  const lines = doc.text.split("\n").filter((line) => line.trim() !== "").length;

  return (
    <section className={clsx("py-10", GUTTER)}>
      <h3 className="text-heading font-semibold">
        {work.setAside ? "Set aside as not a request" : "No parts in this message"}
      </h3>
      <p className="mt-1 max-w-[56ch] text-pretty text-ink-2">
        {work.setAside
          ? "It is out of the queue. Put it back if there is something to quote after all."
          : `We read ${lines === 1 ? "the one line" : `all ${plural(lines, "line")}`} of it and found no quantities, part numbers or descriptions of parts.`}
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        {work.setAside ? (
          <Button onClick={() => useDesk.getState().setAside([doc.id], false)}>Put it back</Button>
        ) : (
          <Button
            variant="primary"
            icon={<EyeOff className="size-4" />}
            onClick={() => setAsideWithUndo(doc.id)}
          >
            Not a request
          </Button>
        )}
        <Button icon={<PencilLine className="size-4" />} onClick={() => setEditing(true)}>
          Edit the text
        </Button>
        {nextToDo ? (
          <Button variant="quiet" onClick={() => goTo(nextToDo)}>
            Next request
          </Button>
        ) : null}
      </div>
      <EditTextDialog doc={doc} open={editing} onClose={() => setEditing(false)} />
    </section>
  );
}
