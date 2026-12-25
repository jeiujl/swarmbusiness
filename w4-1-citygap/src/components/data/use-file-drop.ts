"use client";

import { useEffect, useEffectEvent, useState } from "react";

/**
 * Takes files that are dropped anywhere on the page, and files or tables that are pasted outside a
 * text field. Returns whether files are being held over the page.
 */
export function useFileDrop({
  onFiles,
  onText,
}: {
  onFiles: (files: File[]) => void;
  onText: (text: string) => void;
}): boolean {
  const [over, setOver] = useState(false);
  const takeFiles = useEffectEvent(onFiles);
  const takeText = useEffectEvent(onText);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    window.addEventListener(
      "dragover",
      (event) => {
        if (!holdsFiles(event.dataTransfer)) return;
        event.preventDefault();
        setOver(true);
      },
      { signal },
    );
    window.addEventListener(
      "dragleave",
      (event) => {
        if (event.relatedTarget === null) setOver(false);
      },
      { signal },
    );
    window.addEventListener(
      "drop",
      (event) => {
        if (!event.dataTransfer || !holdsFiles(event.dataTransfer)) return;
        event.preventDefault();
        setOver(false);
        takeFiles([...event.dataTransfer.files]);
      },
      { signal },
    );
    window.addEventListener(
      "paste",
      (event) => {
        if (!event.clipboardData || isTextField(event.target)) return;
        const files = [...event.clipboardData.files];
        const text = event.clipboardData.getData("text/plain");
        /* Spreadsheets put a picture of the cells beside their text. */
        if (isTable(text)) takeText(text);
        else if (files.length > 0) takeFiles(files);
        else return;
        event.preventDefault();
      },
      { signal },
    );
    return () => controller.abort();
  }, []);

  return over;
}

const holdsFiles = (transfer: DataTransfer | null) => transfer?.types.includes("Files") ?? false;

const isTextField = (target: EventTarget | null) =>
  target instanceof Element && target.closest("input, textarea, select, [contenteditable]") !== null;

/** Two lines at least. A single copied word is not meant for the importer. */
const isTable = (text: string) => text.trim().includes("\n");
