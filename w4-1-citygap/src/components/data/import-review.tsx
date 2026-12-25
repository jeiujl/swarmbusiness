"use client";

import { useRef, useState } from "react";
import { Button, moveTo, TextField } from "@/components/ui";
import type { ImportReview as Review } from "@/lib/data/import";
import { importWords, rowsInShort } from "@/lib/data/import/summary";
import { ReviewChanges } from "./review-changes";
import { ReviewFiles } from "./review-files";
import { ReviewTable } from "./review-table";
import type { Importer } from "./use-import";

/** What was read and what would change, before anything is replaced. */
export function ImportReview({
  review,
  importer,
  onDone,
}: {
  review: Review;
  importer: Importer;
  onDone: { label: string; run: () => void };
}) {
  const { busy, failure, unread, remove, cancel, apply } = importer;
  const [city, setCity] = useState("");
  const [cityMissing, setCityMissing] = useState(false);
  const cityField = useRef<HTMLDivElement>(null);
  const { files, tables, changes, result } = review;

  function decide() {
    const name = review.city ?? city.trim();
    if (name === "") {
      setCityMissing(true);
      moveTo(cityField.current?.querySelector("input"), "center");
      return;
    }
    void apply(name, onDone);
  }

  return (
    <div className="space-y-8">
      <ReviewFiles files={files} unread={unread} disabled={busy !== null} onRemove={remove} />

      {result && review.city === null ? (
        <div ref={cityField}>
          <h3 className="text-title">Which city is this?</h3>
          <p className="mt-0.5 text-ink-2">The name appears in briefs, exports and file names.</p>
          <TextField
            label="City"
            hideLabel
            value={city}
            maxLength={40}
            autoComplete="off"
            placeholder="Hamilton"
            error={cityMissing ? "Enter the name of the city." : undefined}
            onChange={(event) => {
              setCity(event.target.value);
              setCityMissing(false);
            }}
            className="mt-2 max-w-72"
          />
        </div>
      ) : null}

      {result ? <ReviewChanges changes={changes} /> : null}

      {tables.map((table) => (
        <ReviewTable key={table.table} review={table} severalFiles={files.length > 1} />
      ))}

      {tables.length > 0 ? (
        <div className="sticky bottom-0 z-10 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-ink bg-paper py-3">
          <div className="min-w-0 flex-1 basis-64">
            <p role="status">{busy ?? rowsInShort(tables)}</p>
            {failure ? (
              <p role="alert" className="mt-0.5 text-danger">
                {failure}
              </p>
            ) : null}
          </div>
          <div className="flex gap-2">
            <Button variant="quiet" disabled={busy !== null} onClick={cancel}>
              Cancel
            </Button>
            {result ? (
              <Button variant="primary" disabled={busy !== null} onClick={decide}>
                {importWords(review).action}
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
