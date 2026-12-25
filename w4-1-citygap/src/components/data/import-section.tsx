"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { moveTo } from "@/components/ui";
import type { Dataset } from "@/lib/types";
import { DropArea } from "./drop-area";
import { ImportReview } from "./import-review";
import { DataSection } from "./section";
import { useFileDrop } from "./use-file-drop";
import { useImport } from "./use-import";

/** From a file to a new dataset. The review takes the place of the drop area once there is one. */
export function ImportSection({ dataset }: { dataset: Dataset }) {
  const router = useRouter();
  const importer = useImport(dataset);
  const { review, failure, addFiles, addText } = importer;
  const over = useFileDrop({ onFiles: (files) => void addFiles(files), onText: addText });
  const start = useRef<HTMLDivElement>(null);
  const reviewing = review !== null;

  /* The review can be much longer than what it replaces, so begin at its top. */
  useEffect(() => {
    if (reviewing) moveTo(start.current);
  }, [reviewing]);

  return (
    <DataSection
      title={reviewing ? "Check what was read" : "Load your own data"}
      note={
        reviewing
          ? "Nothing has been replaced yet. Drop more files on the page to add them."
          : "Files are read in this browser and never uploaded. You see what was understood before anything is replaced."
      }
    >
      <div ref={start} tabIndex={-1} className="scroll-mt-7 space-y-8 outline-none">
        {review ? (
          <ImportReview
            review={review}
            importer={importer}
            onDone={{ label: "Open the map", run: () => router.push("/") }}
          />
        ) : null}
        {review?.result ? null : <DropArea importer={importer} over={over} />}
        {failure && !review ? (
          <p role="alert" className="text-danger">
            {failure}
          </p>
        ) : null}
      </div>
    </DataSection>
  );
}
