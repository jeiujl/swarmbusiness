"use client";

import { Ellipsis } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button, Dialog, Field, Menu, Notice, Page, Skeleton, TextInput, toast } from "@/components/ui";
import { download } from "@/lib/download";
import { ERP_CAVEAT, ERP_LAYOUTS, erpFile, erpRows, type ErpLayout } from "@/lib/export/erp";
import { layoutProblems, sameLayout } from "@/lib/export/erp-edit";
import { useErpLayouts } from "@/lib/export/layouts";
import { useFilters, useHydrated } from "@/lib/hooks";
import { useQuotes } from "@/lib/store";
import { ErpColumns } from "./erp-columns";
import { BELOW_PREVIEW, ErpPreview } from "./erp-preview";
import { FormatSettings, LayoutList } from "./erp-settings";

const ADDRESS = { layout: "", quote: "" };

/** An id no saved layout has. */
const newId = (saved: ErpLayout[]) =>
  `own-${Math.max(0, ...saved.map(({ id }) => Number(id.replace("own-", "")) || 0)) + 1}`;

const Frame = ({ children }: { children: ReactNode }) => (
  <Page title="ERP file" description={`Match the columns of the file to the ones your import expects. ${ERP_CAVEAT}`}>
    {children}
  </Page>
);

export const ErpFileLoading = () => (
  <Frame>
    <Skeleton className="h-96 w-full" />
  </Frame>
);

/** Where the columns of the ERP file are matched to the ones an import expects. */
export function ErpFileView() {
  // Own layouts are kept in this browser, so the server cannot know which one to show.
  if (!useHydrated()) return <ErpFileLoading />;
  return (
    <Frame>
      <LayoutEditor />
    </Frame>
  );
}

function LayoutEditor() {
  const quotes = useQuotes();
  const [{ layout: chosen, quote: quoteId }, change] = useFilters(ADDRESS);
  const { saved, lastUsed, drafts, save, remove, draft, discard } = useErpLayouts();
  const [active, setActive] = useState<number | null>(null);
  const [naming, setNaming] = useState<"copy" | "rename" | null>(null);

  const source = [...ERP_LAYOUTS, ...saved].find(({ id }) => id === (chosen || lastUsed)) ?? ERP_LAYOUTS[0];
  const layout = drafts[source.id] ?? source;
  const changed = layout !== source;
  const own = saved.includes(source);
  const quote = quotes.find(({ id }) => id === quoteId) ?? quotes[0];
  const problems = layoutProblems(layout);

  function edit(next: Partial<ErpLayout>) {
    const edited = { ...layout, ...next };
    if (sameLayout(edited, source)) discard(source.id);
    else draft(edited);
  }

  function saveAs(label: string) {
    if (naming === "rename") {
      save({ ...source, label });
      toast({ title: `Now called ${label}` });
    } else {
      const id = newId(saved);
      save({ ...layout, id, label, about: own ? source.about : `Your own, from ${source.label}.` });
      discard(source.id);
      change({ layout: id });
      toast({ title: `${label} saved`, body: "It is under ERP file on every quote from now on." });
    }
    setNaming(null);
  }

  function saveChanges() {
    save(layout);
    toast({ title: `${layout.label} saved` });
  }

  function removeLayout() {
    remove(source.id);
    change({ layout: "" });
    toast({ title: `${source.label} deleted`, tone: "neutral", action: { label: "Undo", run: () => save(source) } });
  }

  /** For trying an import, so the quote does not count as handed over. */
  function saveTestFile() {
    const { filename, text, type } = erpFile([quote], layout);
    download(`Test ${filename}`, text, type);
    toast({ title: "Test file saved", body: `Test ${filename}. ${quote.id} does not count as exported.` });
  }

  return (
    <div className="@container">
      <div className="grid gap-x-12 gap-y-9 @min-[60rem]:grid-cols-[15rem_minmax(0,1fr)]">
        <aside className="flex flex-col gap-8 @min-[40rem]:@max-[60rem]:grid @min-[40rem]:@max-[60rem]:grid-cols-2">
          <LayoutList
            chosen={source.id}
            saved={saved}
            changed={(id) => id in drafts}
            onChoose={(id) => {
              setActive(null);
              change({ layout: id });
            }}
          />
          <FormatSettings layout={layout} quote={quote} onChange={edit} />
        </aside>
        <div className={`flex min-w-0 flex-col gap-9 ${BELOW_PREVIEW}`}>
          <header className="flex flex-wrap items-start justify-between gap-x-8 gap-y-4">
            <div className="max-w-[60ch] min-w-0">
              <h2 className="text-heading font-semibold wrap-anywhere">{layout.label}</h2>
              <p className="mt-1 text-pretty text-ink-2">{layout.about}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {quote ? <Button onClick={saveTestFile}>Save a test file</Button> : null}
              {own ? (
                <Menu
                  label={`More for ${source.label}`}
                  icon={<Ellipsis className="size-4" />}
                  items={[
                    { label: "Rename", onSelect: () => setNaming("rename") },
                    { label: "Save a copy", onSelect: () => setNaming("copy") },
                    { label: "Delete", tone: "danger", divided: true, onSelect: removeLayout },
                  ]}
                />
              ) : null}
            </div>
          </header>
          <ErpPreview
            layout={layout}
            quotes={quotes}
            quote={quote}
            active={active}
            onQuote={(id) => change({ quote: id })}
          />
          {problems.length > 0 ? (
            <Notice tone="check" title="To settle before the first import" live>
              {problems.length === 1 ? (
                problems[0]
              ) : (
                <ul className="list-disc space-y-0.5 pl-4">
                  {problems.map((problem) => (
                    <li key={problem}>{problem}</li>
                  ))}
                </ul>
              )}
            </Notice>
          ) : null}
          <ErpColumns
            layout={layout}
            example={(quote && erpRows([quote], layout)[0]) ?? null}
            active={active}
            onActive={setActive}
            onChange={(columns) => edit({ columns })}
          />
        </div>
      </div>
      {changed ? (
        <UnsavedBar own={own} onDrop={() => discard(source.id)} onSave={own ? saveChanges : () => setNaming("copy")} />
      ) : null}
      <NameDialog
        kind={naming}
        suggestion={naming === "rename" ? source.label : own ? `${source.label}, copy` : `Our ${source.label}`}
        taken={[...ERP_LAYOUTS, ...saved].filter(({ id }) => naming !== "rename" || id !== source.id).map(({ label }) => label)}
        onClose={() => setNaming(null)}
        onSave={saveAs}
      />
    </div>
  );
}

/** Floats over the end of the page, so saving is in reach from any column. */
const UnsavedBar = ({ own, onDrop, onSave }: { own: boolean; onDrop: () => void; onSave: () => void }) => (
  <div className="pointer-events-none sticky bottom-5 z-3 mt-6 flex justify-center">
    <div className="pointer-events-auto flex max-w-full animate-pop flex-wrap items-center gap-1.5 rounded-panel bg-paper py-1.5 pr-1.5 pl-4 shadow-pop">
      <p role="status" className="mr-3 font-medium">
        Changed, not saved
      </p>
      <Button size="sm" variant="quiet" onClick={onDrop}>
        Drop the changes
      </Button>
      <Button size="sm" variant="primary" onClick={onSave}>
        {own ? "Save changes" : "Save as your own"}
      </Button>
    </div>
  </div>
);

function NameDialog({
  kind,
  suggestion,
  taken,
  onClose,
  onSave,
}: {
  kind: "copy" | "rename" | null;
  suggestion: string;
  taken: string[];
  onClose: () => void;
  onSave: (label: string) => void;
}) {
  return (
    <Dialog
      open={kind !== null}
      onClose={onClose}
      title={kind === "rename" ? "Rename the layout" : "Save as your own layout"}
      description={kind === "rename" ? undefined : "Kept in this browser. The layout it came from stays as it is."}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" form="erp-layout-name" variant="primary">
            Save
          </Button>
        </>
      }
    >
      <NameForm suggestion={suggestion} taken={taken} onSave={onSave} />
    </Dialog>
  );
}

function NameForm({ suggestion, taken, onSave }: { suggestion: string; taken: string[]; onSave: (label: string) => void }) {
  const [name, setName] = useState(suggestion);
  const [error, setError] = useState<string>();
  return (
    <form
      id="erp-layout-name"
      onSubmit={(event) => {
        event.preventDefault();
        const label = name.trim();
        if (label === "") setError("Give it a name, so you can tell it apart in the menu.");
        else if (taken.some((other) => other.toLowerCase() === label.toLowerCase())) setError("There is a layout by that name already.");
        else onSave(label);
      }}
    >
      <Field label="Name" error={error}>
        {(id, aria) => (
          <TextInput
            id={id}
            {...aria}
            data-autofocus
            maxLength={60}
            value={name}
            onFocus={(event) => event.target.select()}
            onChange={(event) => {
              setName(event.target.value);
              setError(undefined);
            }}
          />
        )}
      </Field>
    </form>
  );
}
