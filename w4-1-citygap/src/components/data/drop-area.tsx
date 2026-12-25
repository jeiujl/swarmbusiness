"use client";

import { FileUp } from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";
import { Button, cn, TextButton } from "@/components/ui";
import { MAX_FILE_BYTES, MAX_FILES } from "@/lib/data/import/decode";
import * as format from "@/lib/format";
import type { Importer } from "./use-import";

const MEGABYTE = 1024 * 1024;

/** Whole sets that show what an import does. Single files are offered beside the columns. */
const SAMPLES = [
  {
    label: "Hamilton, Ontario",
    detail: "Another city, all four tables in one JSON file",
    files: ["citygap-hamilton.json"],
  },
  {
    label: "The west end of Toronto",
    detail: "Part of the demo, as four CSV files",
    files: ["neighborhoods.csv", "spending.csv", "businesses.csv", "vacancies.csv"],
  },
] as const;

/** An empty sheet that waits for files. The buttons do the same for people who do not drag. */
export function DropArea({ importer, over }: { importer: Importer; over: boolean }) {
  const { busy, addFiles, addText, addSamples } = importer;
  const input = useRef<HTMLInputElement>(null);
  const [pasting, setPasting] = useState(false);
  return (
    <CropMarks over={over}>
      <div className="grid gap-x-12 gap-y-6 md:grid-cols-[minmax(0,1fr)_17rem]">
        <div>
          <p className="flex items-center gap-2.5 font-serif text-title font-semibold" role="status">
            <FileUp size={18} strokeWidth={1.6} aria-hidden="true" className="shrink-0" />
            <span className="min-w-0 wrap-anywhere">
              {busy ?? (over ? "Let go to read them" : "Drop CSV or JSON files anywhere on this page")}
            </span>
          </p>
          <p className="mt-1.5 max-w-130 text-ink-2">
            One table in each CSV file, or up to four tables in one JSON file. Up to{" "}
            {format.integer(MAX_FILES)} files at once, {format.integer(MAX_FILE_BYTES / MEGABYTE)} MB
            each. You can also copy cells in a spreadsheet and paste them here.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              variant="primary"
              disabled={busy !== null}
              onClick={() => input.current?.click()}
            >
              Choose files
            </Button>
            <Button
              aria-expanded={pasting}
              disabled={busy !== null}
              onClick={() => setPasting(!pasting)}
            >
              Paste a table
            </Button>
            <input
              ref={input}
              type="file"
              multiple
              hidden
              accept=".csv,.tsv,.txt,.json,.geojson"
              aria-label="Files to import"
              onChange={(event) => {
                void addFiles([...(event.target.files ?? [])]);
                /* So the same file can be chosen again once it is corrected. */
                event.target.value = "";
              }}
            />
          </div>
        </div>
        <div className="md:border-l md:pl-6">
          <p className="font-medium">No file at hand?</p>
          <ul className="mt-1 space-y-2.5">
            {SAMPLES.map(({ label, detail, files }) => (
              <li key={label}>
                <TextButton disabled={busy !== null} onClick={() => void addSamples(files)}>
                  {label}
                </TextButton>
                <p className="text-caption text-ink-2">{detail}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
      {pasting ? (
        <PasteForm
          disabled={busy !== null}
          onRead={(text) => {
            setPasting(false);
            addText(text);
          }}
        />
      ) : null}
    </CropMarks>
  );
}

function PasteForm({ disabled, onRead }: { disabled: boolean; onRead: (text: string) => void }) {
  const id = useId();
  const [text, setText] = useState("");
  return (
    <form
      className="mt-6"
      onSubmit={(event) => {
        event.preventDefault();
        onRead(text);
      }}
    >
      <label htmlFor={id} className="block font-medium">
        The table, with its column names in the first row
      </label>
      <textarea
        id={id}
        autoFocus
        rows={6}
        value={text}
        spellCheck={false}
        onChange={(event) => setText(event.target.value)}
        placeholder={"name\tcategory\tlat\tlng"}
        className="scroll-quiet mt-1.5 block w-full resize-y rounded-sm border border-rule-strong bg-raised px-2.5 py-2 whitespace-pre text-ink transition-colors duration-100 placeholder:text-ink-3 hover:border-ink"
      />
      <Button type="submit" className="mt-2" disabled={disabled || text.trim() === ""}>
        Read this table
      </Button>
    </form>
  );
}

const CORNERS = [
  "top-0 left-0 border-t border-l",
  "top-0 right-0 border-t border-r",
  "bottom-0 left-0 border-b border-l",
  "right-0 bottom-0 border-r border-b",
];

const TICKS = "repeating-linear-gradient(90deg, var(--rule-strong) 0 1px, transparent 1px 4.5rem)";

/** The corner marks and grid ticks of a map sheet with nothing drawn on it yet. */
function CropMarks({ over, children }: { over: boolean; children: ReactNode }) {
  return (
    <div
      className={cn(
        "relative bg-no-repeat px-5 py-6 transition-colors duration-150 md:px-7 md:py-7",
        over && "bg-hover",
      )}
      style={{
        backgroundImage: `${TICKS}, ${TICKS}`,
        backgroundSize: "100% 0.375rem",
        backgroundPosition: "top left, bottom left",
      }}
    >
      {CORNERS.map((corner) => (
        <span
          key={corner}
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute border-ink transition-[width,height] duration-150",
            over ? "size-10" : "size-4",
            corner,
          )}
        />
      ))}
      {children}
    </div>
  );
}
