"use client";

import clsx from "clsx";
import { FileDown, Upload } from "lucide-react";
import { useMemo, useRef } from "react";
import { Landing, Step, StepBody } from "@/components/shell/task";
import { Button, KeyHint, Notice } from "@/components/ui";
import { useCommands, type Command } from "@/lib/commands";
import { UTF8_BOM } from "@/lib/csv";
import { download } from "@/lib/download";
import { everyId } from "@/lib/inbox";
import { priceFileTemplate, samplePriceFile } from "@/lib/price-file";
import { openOrder, useBook, useDesk } from "@/lib/store";
import { keepTyped, takeFile, takeText, useImport } from "./session";

const SAMPLE_NAME = "vendor-cost-update.csv";

/** What contractors are asking for right now, so the sample touches work that is open. */
function inDemand(): string[] {
  const desk = useDesk.getState();
  const open = everyId(desk.docs).flatMap((id) => openOrder(desk, id) ?? []);
  const lines = open.filter(({ work }) => !work.approved && !work.setAside).flatMap(({ order }) => order.lines);
  return [...new Set(lines.flatMap(({ sku, sourced, removed }) => (sku && !sourced && !removed ? [sku.id] : [])))];
}

/** Something to try it with, for whoever has no vendor file at hand. */
function ForTrying() {
  const book = useBook();
  const sample = () => samplePriceFile(book, inDemand());
  return (
    <section>
      <h3 className="font-semibold">No file at hand?</h3>
      <dl className="mt-2 divide-y divide-line border-y border-line">
        <div className="py-4">
          <dt className="font-medium">A sample update</dt>
          <dd className="mt-0.5 text-pretty text-ink-2">
            Made from this catalog: higher costs on what is being asked for today, wire priced per thousand feet, two new
            items and a few mistakes.
            <span className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" onClick={() => takeText(sample(), SAMPLE_NAME)}>
                Use the sample
              </Button>
              <Button
                size="sm"
                variant="quiet"
                icon={<FileDown className="size-3.5" />}
                onClick={() => download(SAMPLE_NAME, UTF8_BOM + sample(), "text/csv")}
              >
                Download it
              </Button>
            </span>
          </dd>
        </div>
        <div className="py-4">
          <dt className="font-medium">A template</dt>
          <dd className="mt-0.5 text-pretty text-ink-2">
            Every column we can read, with three items filled in.
            <span className="mt-3 flex">
              <Button
                size="sm"
                variant="quiet"
                icon={<FileDown className="size-3.5" />}
                className="-ml-2.5"
                onClick={() => download("price-file-template.csv", UTF8_BOM + priceFileTemplate(book), "text/csv")}
              >
                Download the template
              </Button>
            </span>
          </dd>
        </div>
      </dl>
    </section>
  );
}

export function FileStep() {
  const { typed, problem, reading } = useImport();
  const picker = useRef<HTMLInputElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);

  const commands = useMemo((): Command[] => {
    const read = () => {
      const text = field.current?.value ?? "";
      if (text.trim() === "") field.current?.focus();
      else takeText(text, "the rows you pasted");
    };
    return [
      { id: "import.next-step", label: "Read the pasted rows", group: "Price file", keys: "mod+enter", whileTyping: true, run: read },
      {
        id: "import.choose",
        label: "Choose a price file",
        group: "Price file",
        icon: Upload,
        keywords: ["upload", "open", "csv", "excel", "spreadsheet"],
        run: () => picker.current?.click(),
      },
    ];
  }, []);
  useCommands(commands);
  const [read, choose] = commands;
  const pasted = typed.trim() !== "";

  return (
    <Step
      // On a phone the button takes its place, so the bar keeps its height.
      status={<p className={clsx(pasted && "max-sm:hidden")}>Nothing changes until you have seen every row.</p>}
      actions={
        pasted ? (
          <Button variant="primary" onClick={read.run}>
            Read these rows
            <KeyHint keys="mod+enter" onInk />
          </Button>
        ) : null
      }
    >
      <StepBody>
        <Landing>Bring in a vendor&apos;s prices</Landing>
        <p className="mt-1.5 max-w-[68ch] text-pretty text-ink-2">
          The columns can have any name and any order. Prices per C or M are worked out to what we sell by.
        </p>
        {problem ? (
          <Notice live tone="stop" title={problem.title} className="mt-6">
            {problem.help}
          </Notice>
        ) : null}
        <div className="mt-8 grid items-start gap-x-14 gap-y-10 @min-[56rem]:grid-cols-[minmax(0,1fr)_20rem]">
          <section>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <Button
                variant={pasted ? "secondary" : "primary"}
                icon={<Upload className="size-4" />}
                busy={reading}
                onClick={choose.run}
              >
                {reading ? "Opening the file" : "Choose a file"}
              </Button>
              <p className="text-ink-2">
                <span className="touch:hidden">or drop it anywhere on this page. </span>Excel, CSV, TSV or text.
              </p>
            </div>
            <label htmlFor="price-rows" className="mt-8 block font-medium">
              Or paste the rows
            </label>
            <textarea
              ref={field}
              id="price-rows"
              value={typed}
              onChange={(event) => keepTyped(event.target.value)}
              spellCheck={false}
              wrap="off"
              rows={12}
              placeholder={"Catalog No.\tDescription\tYour Net\nQO120\tBREAKER 1P 20A QO\t6.42"}
              className="mt-2 block w-full resize-y rounded-control border border-edge bg-paper px-3.5 py-3 text-small leading-6 [tab-size:26] outline-none placeholder:text-ink-3 focus:border-carbon focus:ring-1 focus:ring-carbon"
            />
            <input
              ref={picker}
              type="file"
              accept=".xlsx,.xlsm,.csv,.tsv,.txt,text/csv,text/plain,text/tab-separated-values"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = ""; // The same file can be chosen again after a fix.
                if (file) void takeFile(file);
              }}
            />
          </section>
          <ForTrying />
        </div>
      </StepBody>
    </Step>
  );
}
