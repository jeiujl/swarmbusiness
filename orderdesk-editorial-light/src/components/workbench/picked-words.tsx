"use client";

import { Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { canBeLine, readPicked } from "@/components/order/new-line";
import { Button } from "@/components/ui";
import type { OpenOrder } from "@/lib/store";
import type { Span } from "@/lib/types";
import { startLine } from "./bench";

interface Spot {
  span: Span;
  /** Inside the pane, below the end of the words. */
  top: number;
  left: number;
}

/** Room the button needs beside the edge of the pane. */
const WIDTH = 148;
/** Selecting is over when nothing has changed for this long. */
const REST_MS = 150;

/** The selected stretch of the document, without the space around it. The page holds its text and nothing else. */
function spotIn(pane: HTMLElement): Spot | null {
  const selection = window.getSelection();
  const page = pane.querySelector("[data-source-text]");
  if (!page || !selection || selection.isCollapsed) return null;
  const range = selection.getRangeAt(0);
  if (!page.contains(range.commonAncestorContainer)) return null;

  const before = document.createRange();
  before.setStart(page, 0);
  before.setEnd(range.startContainer, range.startOffset);
  const from = before.toString().length;
  const words = range.toString();
  const span = { start: from + words.length - words.trimStart().length, end: from + words.trimEnd().length };

  const last = [...range.getClientRects()].findLast(({ width }) => width > 0);
  if (!last || span.end <= span.start) return null;
  const box = pane.getBoundingClientRect();
  return {
    span,
    top: last.bottom - box.top + pane.scrollTop + 6,
    left: Math.max(8, Math.min(last.right - box.left - 24, pane.clientWidth - WIDTH)),
  };
}

/** Words the reading passed over become a line: select them, and the button for it is right there. */
export function PickedWords({ open }: { open: OpenOrder }) {
  const anchor = useRef<HTMLSpanElement>(null);
  const [spot, setSpot] = useState<Spot | null>(null);

  useEffect(() => {
    const pane = anchor.current!.parentElement!;
    let timer = 0;
    let pressed = false;
    const look = () => {
      if (!pressed) setSpot(spotIn(pane));
    };
    const rest = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(look, REST_MS);
    };
    const stop = new AbortController();
    const on = (type: string, listener: () => void) =>
      document.addEventListener(type, listener, { signal: stop.signal });
    on("selectionchange", () => {
      setSpot(null);
      rest();
    });
    on("pointerdown", () => (pressed = true));
    const release = () => {
      pressed = false;
      rest();
    };
    on("pointerup", release);
    on("pointercancel", release);
    return () => {
      stop.abort();
      window.clearTimeout(timer);
    };
  }, []);

  const free = spot && canBeLine(open.doc.text, spot.span, open.result.lines);
  return (
    <span ref={anchor}>
      {free ? (
        <Button
          size="sm"
          icon={<Plus className="size-3.5" />}
          style={{ top: spot.top, left: spot.left }}
          className="absolute z-2 shadow-pop touch:mt-6"
          // Pressing it must not take the selection away.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            window.getSelection()?.removeAllRanges();
            startLine(readPicked(open, spot.span));
          }}
        >
          Add as a line
        </Button>
      ) : null}
    </span>
  );
}
