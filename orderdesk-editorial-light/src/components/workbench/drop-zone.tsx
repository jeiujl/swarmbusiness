"use client";

import clsx from "clsx";
import { FileDown } from "lucide-react";
import { useEffect, useEffectEvent, useState } from "react";
import { toast } from "@/components/ui";

const EVENTS = ["dragenter", "dragover", "dragleave", "drop"] as const;

const hasFiles = (event: DragEvent) => event.dataTransfer?.types.includes("Files") ?? false;

/** A dialog has the floor: a file dropped beside it would pull the screen out from under it. */
const dialogOpen = () => document.querySelector("dialog[open]") !== null;

/**
 * Files can be dropped anywhere in the window. Nothing is drawn until one is
 * held over it, and nothing here gets in the way of the mouse.
 */
export function DropZone({
  onFile,
  title = "Let go to read it",
  hint = "PDF, email, spreadsheet, Word or plain text",
  reading = null,
}: {
  onFile: (file: File) => void;
  title?: string;
  hint?: string;
  /** The name of the file being read, on a page that has no other place to say so. */
  reading?: string | null;
}) {
  const [over, setOver] = useState(false);

  const onDrag = useEffectEvent((event: DragEvent) => {
    if (!hasFiles(event)) return; // Text dragged into the field is the browser's business.
    // Otherwise the browser would leave the page to show the file.
    event.preventDefault();
    if (dialogOpen()) return;
    if (event.type === "drop") {
      setOver(false);
      const files = event.dataTransfer!.files;
      if (files.length > 1) {
        toast({ title: `Reading ${files[0].name}`, body: "One request at a time. Drop the others after it." });
      }
      if (files[0]) onFile(files[0]);
    } else {
      // Moving between things on the page also counts as leaving. Leaving the window has nowhere to go.
      setOver(event.type !== "dragleave" || event.relatedTarget !== null);
    }
  });

  useEffect(() => {
    const listen = (event: DragEvent) => onDrag(event);
    for (const name of EVENTS) window.addEventListener(name, listen);
    return () => {
      for (const name of EVENTS) window.removeEventListener(name, listen);
    };
  }, []);

  if (!over && !reading) return null;
  return (
    <div className="pointer-events-none fixed inset-0 z-50 bg-desk/95 p-4">
      <div className="flex h-full items-center justify-center rounded-panel border-2 border-dashed border-carbon">
        {/* On a ground of its own, so the page behind does not run through the words. */}
        <div className="flex flex-col items-center rounded-panel bg-desk px-6 py-5 text-center">
          <FileDown aria-hidden="true" className="size-6 text-carbon" />
          <p className="mt-4 text-title font-semibold">{reading ? `Reading ${reading}` : title}</p>
          <p className={clsx("mt-1.5 text-body text-ink-2", reading && "invisible")}>{hint}</p>
        </div>
      </div>
    </div>
  );
}
