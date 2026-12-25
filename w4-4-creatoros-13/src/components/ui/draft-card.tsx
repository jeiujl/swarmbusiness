"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { capitalize, plural } from "@/lib/engine/text";
import { setDraftEdit, setDraftStatus, setSlotValue, useWorkspace } from "@/lib/workspace/store";
import { Button } from "./button";
import { CopyButton } from "./copy-button";
import { DraftLabel } from "./draft-label";
import { TextArea, TextField } from "./fields";
import { announce, toast } from "./live";
import { Sheet } from "./sheet";
import { SlotText } from "./slot-text";
import { useDraft, type DraftView } from "./use-draft";

/** "the tool name", "the tool name and the link", "the tool name, the link and the price" */
function listOf(missing: DraftView["missing"]): string {
  const names = missing.map((slot) => `the ${slot.label}`);
  if (names.length < 2) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/**
 * One draft, and everything the creator can do with it: copy, approve, edit,
 * fill in what only they know, or set it aside. It keeps all of that in the
 * workspace, so two cards with the same `id` always agree.
 *
 *   <DraftCard id={version.id} title={version.angle} meta={`${version.chars} characters`}
 *     text={version.bio.bio} copyLabel="Copy bio" />
 */
export function DraftCard({
  id,
  text,
  title,
  meta,
  copyLabel = "Copy",
  headingLevel: Heading = "h3",
  display,
  actions,
  children,
}: {
  /** The engine's id for this draft. Decisions and edits are stored under it. */
  id: string;
  /** Exactly what gets copied. It may have [gaps] and line breaks. */
  text: string;
  title?: string;
  /** One line under the title: length, score, who it answers. */
  meta?: ReactNode;
  /** Name what is copied: "Copy bio". */
  copyLabel?: string;
  headingLevel?: "h2" | "h3" | "h4";
  /** Shown instead of the text, for drafts with a layout of their own. An edit always shows as text. */
  display?: ReactNode;
  /** More buttons, after Edit. */
  actions?: ReactNode;
  /** Detail under the draft: reasons, a second version, a score. */
  children?: ReactNode;
}) {
  const draft = useDraft(id, text);
  const [editing, setEditing] = useState(false);
  const fieldId = useId();
  const editButton = useRef<HTMLButtonElement>(null);
  const factId = (label: string) => `${fieldId}-${label.toLowerCase().replace(/\W+/g, "-")}`;

  function approve() {
    setDraftStatus(id, "approved");
    if (draft.missing.length > 0) toast(`Approved. It still needs ${listOf(draft.missing)}.`);
    else announce("Approved. Not sent.");
  }

  function setAside() {
    setDraftStatus(id, "archived");
    setEditing(false);
    toast("Set aside.", { label: "Bring back", run: () => setDraftStatus(id, "draft") });
  }

  function edit(next: string) {
    setDraftEdit(id, next);
    // Approval is about these exact words, so new words need a new look.
    if (draft.status === "approved") setDraftStatus(id, "draft");
  }

  function backToDraft() {
    const mine = draft.text;
    setDraftEdit(id, null);
    toast("Back to the draft.", { label: "Undo", run: () => setDraftEdit(id, mine) });
  }

  function finishEditing() {
    setEditing(false);
    // The button comes back on the next frame, and the focus with it.
    requestAnimationFrame(() => editButton.current?.focus());
  }

  if (draft.status === "archived") {
    return (
      <Sheet as="article" status="archived" className="flex items-center gap-4 py-2 pr-2 pl-5">
        <p className="min-w-0 grow truncate text-sm text-graphite">{title ?? draft.text}</p>
        <DraftLabel status="archived" />
        <Button size="sm" look="quiet" className="px-2" onClick={() => setDraftStatus(id, "draft")}>
          Bring back
        </Button>
      </Sheet>
    );
  }

  const isApproved = draft.status === "approved";
  return (
    <Sheet as="article" status={draft.status}>
      <div className={`flex justify-between gap-x-4 ${title ? "items-start" : "items-center"}`}>
        {(title || meta) && (
          <div className="min-w-0">
            {title && <Heading className="text-xl">{title}</Heading>}
            {meta && <div className={`text-sm text-graphite ${title ? "mt-0.5" : ""}`}>{meta}</div>}
          </div>
        )}
        <DraftLabel status={draft.status} />
      </div>

      <div className="mt-4">
        {editing ? (
          <TextArea
            label={title ? `Edit "${title}"` : "Edit this draft"}
            hideLabel
            // Pulled out by its own padding, so the words don't move when editing starts.
            className="-mx-[13px] -my-[11px] max-w-[calc(38rem+26px)]"
            size="lg"
            minRows={2}
            maxRows={24}
            value={draft.text}
            onChange={edit}
            autoFocus
            onKeyDown={(event) => {
              if (event.key === "Escape") finishEditing();
            }}
          />
        ) : display && !draft.isEdited ? (
          display
        ) : (
          <p className="max-w-[38rem] text-lg [overflow-wrap:anywhere] whitespace-pre-wrap">
            <SlotText text={draft.text} htmlFor={factId} />
          </p>
        )}
      </div>

      {!editing && draft.facts.length > 0 && <Facts facts={draft.facts} inputId={factId} open={draft.missing.length} />}
      {children && <div className="mt-4">{children}</div>}

      {editing ? (
        <div className="mt-8 flex flex-wrap items-center gap-2">
          <Button size="sm" look="primary" onClick={finishEditing}>
            Done
          </Button>
          {draft.isEdited && (
            <Button size="sm" onClick={backToDraft}>
              Back to the draft
            </Button>
          )}
        </div>
      ) : (
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <CopyButton
            size="sm"
            look="primary"
            className="max-sm:w-full"
            text={draft.text}
            label={copyLabel}
            onCopied={
              draft.missing.length > 0
                ? () => toast(`Copied. Fill in ${listOf(draft.missing)} before you post it.`)
                : undefined
            }
          />
          <Button size="sm" onClick={isApproved ? () => setDraftStatus(id, "draft") : approve}>
            {isApproved ? "Undo approval" : "Approve"}
          </Button>
          <Button ref={editButton} size="sm" onClick={() => setEditing(true)}>
            Edit
          </Button>
          {actions}
          {draft.isEdited && (
            <Button size="sm" look="quiet" className="px-2" onClick={backToDraft}>
              Back to the draft
            </Button>
          )}
          <Button size="sm" look="quiet" className="ml-auto" onClick={setAside}>
            Set aside
          </Button>
        </div>
      )}
    </Sheet>
  );
}

/** Small inputs for the facts CreatorOS won't make up. Answers are shared by every draft that asks. */
function Facts({
  facts,
  inputId,
  open,
}: {
  facts: DraftView["facts"];
  inputId: (label: string) => string;
  open: number;
}) {
  const { slotValues } = useWorkspace();
  return (
    <fieldset className="mt-4 border-l-2 border-ink pl-4">
      <legend className="sr-only">Facts only you know</legend>
      <p aria-live="polite" className="note">
        {open > 0
          ? `Only you know ${open === 1 ? "this" : "these"}. ${plural(open, "gap")} left to fill.`
          : "Filled in with your words."}
      </p>
      <div className="mt-2 grid gap-x-4 gap-y-3 sm:grid-cols-2">
        {facts.map((slot) => (
          <TextField
            key={slot.label}
            id={inputId(slot.label)}
            label={capitalize(slot.label)}
            value={slotValues[slot.label.toLowerCase()] ?? ""}
            onChange={(value) => setSlotValue(slot.label, value)}
          />
        ))}
      </div>
    </fieldset>
  );
}
