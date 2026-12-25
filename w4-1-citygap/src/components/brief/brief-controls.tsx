"use client";

import { ArrowLeft, ChevronDown, Printer } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useMemo, useState } from "react";
import { Button, ButtonLink, cn, Select, TextField } from "@/components/ui";
import type { CityModel } from "@/lib/engine";
import * as format from "@/lib/format";
import { BRIEF_NAME_LIMIT, BRIEF_NOTE_LIMIT } from "@/lib/report/brief-model";
import { useUiStore } from "@/lib/state";
import type { Vacancy } from "@/lib/types";
import { useBriefStore } from "./brief-store";
import { StorefrontOptions } from "./storefront-options";

/** Everything beside the paper: where to go, whose brief it is, and print. */
export function BriefControls({ model, vacancy }: { model: CityModel; vacancy: Vacancy }) {
  const router = useRouter();
  const selectVacancy = useUiStore((state) => state.selectVacancy);
  return (
    <aside
      aria-label="Brief settings"
      className="flex shrink-0 flex-col gap-4 border-b bg-paper p-4 lg:sticky lg:top-0 lg:h-[calc(100dvh-var(--header))] lg:w-60 lg:gap-5 lg:overflow-y-auto lg:border-r lg:border-b-0 xl:w-72 print:hidden"
    >
      <ButtonLink
        href="/"
        variant="quiet"
        size="sm"
        className="-ml-2 self-start"
        onClick={() => selectVacancy(vacancy.id, vacancy.neighborhoodId)}
      >
        <ArrowLeft size={14} aria-hidden="true" />
        Back to the map
      </ButtonLink>
      <Select
        label="Storefront"
        value={vacancy.id}
        onChange={(event) => router.push(`/brief/${encodeURIComponent(event.target.value)}`)}
      >
        <StorefrontOptions model={model} />
      </Select>
      <IssueFields vacancyId={vacancy.id} />
      <div className="flex flex-col gap-2">
        <Button variant="primary" onClick={() => window.print()}>
          <Printer size={15} aria-hidden="true" />
          Print or save as PDF
        </Button>
        <p className="text-caption text-ink-3 max-lg:hidden">
          Fits one Letter or A4 page. For a PDF, choose Save as PDF as the printer.
        </p>
      </div>
    </aside>
  );
}

/** Folded on small screens, where the page itself comes first. */
function IssueFields({ vacancyId }: { vacancyId: string }) {
  const [open, setOpen] = useState(false);
  const fieldsId = useId();
  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={fieldsId}
        onClick={() => setOpen(!open)}
        className="flex min-h-11 items-center justify-between border-y text-body font-medium lg:hidden"
      >
        Names and note
        <ChevronDown
          size={15}
          aria-hidden="true"
          className={cn("text-ink-3 transition-transform duration-150", open && "rotate-180")}
        />
      </button>
      <div id={fieldsId} className={cn("flex flex-col gap-3", !open && "max-lg:hidden")}>
        <RecipientField vacancyId={vacancyId} />
        <AuthorField />
        <NoteField vacancyId={vacancyId} />
      </div>
    </div>
  );
}

/** Suggests the people earlier briefs were prepared for. */
function RecipientField({ vacancyId }: { vacancyId: string }) {
  const recipients = useBriefStore((state) => state.preparedFor);
  const setPreparedFor = useBriefStore((state) => state.setPreparedFor);
  const listId = useId();
  const known = useMemo(() => [...new Set(Object.values(recipients))], [recipients]);
  return (
    <>
      <TextField
        label="Prepared for"
        value={recipients[vacancyId] ?? ""}
        maxLength={BRIEF_NAME_LIMIT}
        autoComplete="off"
        list={listId}
        onChange={(event) => setPreparedFor(vacancyId, event.target.value)}
      />
      <datalist id={listId}>
        {known.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
    </>
  );
}

function AuthorField() {
  const preparedBy = useBriefStore((state) => state.preparedBy);
  const setPreparedBy = useBriefStore((state) => state.setPreparedBy);
  return (
    <TextField
      label="Prepared by"
      value={preparedBy}
      maxLength={BRIEF_NAME_LIMIT}
      autoComplete="organization"
      onChange={(event) => setPreparedBy(event.target.value)}
    />
  );
}

function NoteField({ vacancyId }: { vacancyId: string }) {
  const note = useBriefStore((state) => state.notes[vacancyId] ?? "");
  const setNote = useBriefStore((state) => state.setNote);
  const noteId = useId();
  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between text-caption">
        <label htmlFor={noteId} className="text-ink-2">
          Note
        </label>
        <span id={`${noteId}-length`} className="figure text-ink-3">
          {format.integer(note.length)}/{format.integer(BRIEF_NOTE_LIMIT)}
        </span>
      </div>
      <textarea
        id={noteId}
        aria-describedby={`${noteId}-length`}
        rows={4}
        value={note}
        maxLength={BRIEF_NOTE_LIMIT}
        onChange={(event) => setNote(vacancyId, event.target.value)}
        className="resize-none rounded-sm border border-rule-strong bg-raised px-2.5 py-1.5 text-body text-ink transition-colors duration-100 hover:border-ink pointer-coarse:text-[1rem]"
      />
    </div>
  );
}
