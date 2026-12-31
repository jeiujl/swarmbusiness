"use client";

import { useRouter } from "next/navigation";
import { useCallback, useMemo } from "react";
import { LogOut } from "lucide-react";
import { TaskWindow } from "@/components/shell/task";
import { toast } from "@/components/ui";
import { DropZone } from "@/components/workbench/drop-zone";
import { useCommands, type Command } from "@/lib/commands";
import { checkPriceFile } from "@/lib/price-file";
import { useBook } from "@/lib/store";
import { CheckStep } from "./check-step";
import { ColumnsStep } from "./columns-step";
import { DoneStep } from "./done-step";
import { FileStep } from "./file-step";
import { CHECK, COLUMNS, DONE, FILE, go, startOver, STEPS, takeFile, useImport } from "./session";

/**
 * A vendor's price file, from whatever they sent to new costs in the catalog:
 * find the columns, see what every row would do, then put it to use.
 */
export function ImportView() {
  const router = useRouter();
  const { step, file, columns, brand, categories, outcome } = useImport();
  // Once it is in use, what it did is measured against the catalog it replaced.
  const current = useBook();
  const book = outcome?.list.before ?? current;
  const rows = useMemo(
    () => (file ? checkPriceFile(file.table, columns, book, { brand: brand.trim() || undefined, categories }) : []),
    [file, columns, book, brand, categories],
  );

  const leave = useCallback(() => {
    router.push("/catalog");
    if (step === DONE) return startOver();
    if (step === FILE) return;
    toast({
      title: "Nothing was changed",
      body: "The file is still here if you want to carry on.",
      tone: "neutral",
      action: { label: "Carry on", run: () => router.push("/catalog/import") },
    });
  }, [router, step]);
  useCommands(
    useMemo(
      (): Command[] => [{ id: "import.leave", label: "Leave the import", group: "Price file", icon: LogOut, run: leave }],
      [leave],
    ),
  );

  return (
    <TaskWindow
      title="Import a price file"
      steps={STEPS}
      current={step === DONE ? STEPS.length : step}
      onGo={step === DONE ? undefined : go}
      leave={step === DONE ? "Close" : "Leave"}
      onLeave={leave}
    >
      {step === DONE && outcome ? (
        <DoneStep outcome={outcome} rows={rows} />
      ) : step === CHECK && file ? (
        <CheckStep file={file} rows={rows} />
      ) : step === COLUMNS && file ? (
        <ColumnsStep file={file} columns={columns} brand={brand} rows={rows} />
      ) : (
        <FileStep />
      )}
      {step === DONE ? null : (
        <DropZone onFile={takeFile} title="Let go to check it" hint="Excel, CSV, TSV or text with columns" />
      )}
    </TaskWindow>
  );
}
