"use client";

import { useRef, useState } from "react";
import { toast } from "@/components/ui";
import { loadBuiltInGeometry, loadStations } from "@/lib/data";
import type { ImportReview, ImportSource } from "@/lib/data/import";
import { MAX_FILE_BYTES, MAX_FILES } from "@/lib/data/import/decode";
import { importWords } from "@/lib/data/import/summary";
import * as format from "@/lib/format";
import { useDataStore } from "@/lib/state";
import type { Dataset } from "@/lib/types";

export interface Importer {
  review: ImportReview | null;
  /** What is going on, such as "Reading 3 files". Null while there is nothing to wait for. */
  busy: string | null;
  /** Why it did not work, when the files are not to blame. */
  failure: string | null;
  /** Files that were chosen together but are over the limit. */
  unread: number;
  addFiles: (files: readonly File[]) => Promise<void>;
  addText: (text: string) => void;
  addSamples: (files: readonly string[]) => Promise<void>;
  remove: (position: number) => void;
  cancel: () => void;
  /** Replaces the dataset. The page then starts over with a new importer. */
  apply: (city: string, onDone: { label: string; run: () => void }) => Promise<void>;
}

/**
 * Reads files and pasted tables, and keeps them until the person decides. Files that come later join
 * the ones that could be read, because tables of one city often arrive one by one.
 */
export function useImport(dataset: Dataset): Importer {
  const importDataset = useDataStore((state) => state.importDataset);
  const [sources, setSources] = useState<ImportSource[]>([]);
  const [review, setReview] = useState<ImportReview | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [unread, setUnread] = useState(0);
  /* Reading takes a moment. Only the latest request may show its result. */
  const latest = useRef(0);

  function start(message: string) {
    setBusy(message);
    setFailure(null);
    return ++latest.current;
  }

  function finish(turn: number, problem: string | null = null) {
    if (turn !== latest.current) return;
    setBusy(null);
    setFailure(problem);
  }

  async function read(turn: number, next: ImportSource[]) {
    try {
      const [{ reviewImport }, builtIn, stations] = await Promise.all([
        import("@/lib/data/import"),
        loadBuiltInGeometry(),
        loadStations(),
      ]);
      await nextPaint();
      if (turn !== latest.current) return;
      setReview(reviewImport(next, { current: dataset, builtIn, stations }));
      setSources(next);
      finish(turn);
    } catch (cause) {
      console.warn("The importer did not run.", cause);
      finish(turn, "The importer could not be loaded. Check your connection, then try again.");
    }
  }

  /** What was read before and is of use, with the new ones after it. */
  function join(added: ImportSource[]): ImportSource[] {
    const names = new Set(added.map(({ name }) => name));
    const readable = sources.filter(
      ({ name }, i) => !names.has(name) && review && review.files[i]?.tables.length > 0,
    );
    return [...readable, ...added];
  }

  async function addFiles(files: readonly File[]) {
    if (files.length === 0) return;
    const turn = start(`Reading ${files.length === 1 ? files[0].name : format.plural(files.length, "file")}`);
    setUnread(Math.max(0, files.length - MAX_FILES));
    await read(turn, join(await Promise.all(files.slice(0, MAX_FILES).map(openFile))));
  }

  function addText(text: string) {
    const turn = start("Reading the pasted table");
    const taken = new Set(sources.map(({ name }) => name));
    let name = "Pasted table";
    for (let i = 2; taken.has(name); i++) name = `Pasted table ${i}`;
    void read(turn, join([{ name, text }]));
  }

  async function addSamples(files: readonly string[]) {
    const turn = start(`Reading ${files.length === 1 ? files[0] : format.plural(files.length, "sample file")}`);
    try {
      const samples = await Promise.all(
        files.map(async (name): Promise<ImportSource> => {
          const answer = await fetch(`/samples/${name}`);
          if (!answer.ok) throw new Error(`${name}: ${answer.status}`);
          return { name, text: await answer.text() };
        }),
      );
      await read(turn, join(samples));
    } catch (cause) {
      console.warn("The samples did not load.", cause);
      finish(turn, "The sample could not be downloaded. Check your connection, then try again.");
    }
  }

  function cancel() {
    finish(++latest.current);
    setSources([]);
    setReview(null);
    setUnread(0);
  }

  function remove(position: number) {
    const left = sources.filter((_, i) => i !== position);
    if (left.length === 0) return cancel();
    void read(start("Reading again"), left);
  }

  async function apply(city: string, onDone: { label: string; run: () => void }) {
    if (!review?.result) return;
    const turn = start("Building the city model");
    try {
      const { applyImport } = await import("@/lib/data/import");
      await nextPaint();
      const { saved } = await importDataset(
        applyImport(review, dataset, { city, importedAt: new Date().toISOString() }),
      );
      const { done } = importWords(review);
      if (saved) toast(done, { action: onDone });
      else toast(`${done}. This browser has no room to keep it, so it is gone after a reload.`, { tone: "error" });
    } catch (cause) {
      console.warn("The import could not be modeled.", cause);
      finish(turn, "No city model could be built from this, so nothing was replaced. Try one table at a time to find the cause.");
    }
  }

  return { review, busy, failure, unread, addFiles, addText, addSamples, remove, cancel, apply };
}

/** Reads one byte over the limit at most, so a huge file is refused without filling the memory. */
async function openFile(file: File): Promise<ImportSource> {
  try {
    const bytes = await file.slice(0, MAX_FILE_BYTES + 1).arrayBuffer();
    return { name: file.name, bytes: new Uint8Array(bytes) };
  } catch {
    return { name: file.name, bytes: null };
  }
}

/** Checking a large file blocks the page for a moment, so what is going on has to be on screen first. */
function nextPaint(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 40));
}
