"use client";

import clsx from "clsx";
import { Paperclip } from "lucide-react";
import { memo, useMemo, type KeyboardEvent, type PointerEvent } from "react";
import { useDesk } from "@/lib/store";
import type { EngineResult } from "@/lib/types";
import { selectLine, useBench } from "./bench";
import { useFitted } from "./fitted";
import { isBlank, layOut, type TextBlock, type TextRow } from "./marks";
import { CellText, lineAt } from "./source-marks";
import { Gap, SourceTable, type SweepAt } from "./source-table";

/** How long the highlighter takes from the top of the page to the bottom. */
const SWEEP_MS = 480;

/** Why the engine passed something over, beside it. Drawn by CSS, so copying the text leaves it behind. */
const NOTE = "before:font-sans before:text-micro before:content-[attr(data-note)]";
/** In the empty row above, where it never moves the text. */
const NOTE_ABOVE = "relative before:absolute before:right-0 before:bottom-full before:bg-inherit";
/** At the end of the row, when the one above is taken. */
const NOTE_BESIDE = "before:float-right before:pl-3";

const Row = ({ row, sweepAt }: { row: TextRow; sweepAt: SweepAt }) =>
  row.cells.map((cell, i) => <CellText key={i} cell={cell} sweep={sweepAt(row.start)} />);

const Rows = ({ rows, sweepAt }: { rows: TextRow[]; sweepAt: SweepAt }) =>
  rows.map((row) =>
    row.aside ? (
      <span key={row.start} className="flex flex-wrap justify-between">
        <span className="mr-4">
          <CellText cell={row.cells[0]} sweep={sweepAt(row.start)} />
          <Gap text={row.cells[0].gap} />
        </span>
        <span className="ml-auto text-right">
          <CellText cell={row.cells[1]} sweep={sweepAt(row.start)} />
        </span>
      </span>
    ) : (
      <span key={row.start} className="block">
        <Row row={row} sweepAt={sweepAt} />
      </span>
    ),
  );

/** A paragraph of a text message is one bubble, the way it was sent. */
function Bubbles({ blocks, sweepAt }: { blocks: TextBlock[]; sweepAt: SweepAt }) {
  const rows = blocks.flatMap((block) =>
    block.rows.map((row, i) => ({ row, ignored: block.ignored !== null, note: i === 0 ? block.note : null })),
  );
  const groups: { blank: boolean; rows: typeof rows }[] = [];
  for (const item of rows) {
    const blank = isBlank(item.row);
    const last = groups.at(-1);
    if (last?.blank === blank) last.rows.push(item);
    else groups.push({ blank, rows: [item] });
  }
  return groups.map((group) => (
    <span
      key={group.rows[0].row.start}
      className={
        group.blank
          ? "block text-[0px] leading-none"
          : "mt-2 block w-fit max-w-full rounded-panel rounded-tl-sheet border border-line bg-paper px-4 py-2.5"
      }
    >
      {group.rows.map(({ row, ignored, note }) => (
        <span
          key={row.start}
          data-note={note ?? undefined}
          className={clsx("block", ignored && "text-ink-3", note && [NOTE, NOTE_BESIDE])}
        >
          <Row row={row} sweepAt={sweepAt} />
        </span>
      ))}
    </span>
  ));
}

function Page({ blocks, typed, sweepAt }: { blocks: TextBlock[]; typed: boolean; sweepAt: SweepAt }) {
  return blocks.map((block, i) => {
    const above = blocks[i - 1]?.rows.at(-1);
    return (
      <span
        key={block.start}
        data-note={block.note ?? undefined}
        className={clsx(
          "block",
          block.kind === "rule" && !typed && "overflow-hidden whitespace-pre text-line-2",
          block.kind === "file" && "font-sans text-small text-ink-2",
          block.ignored && "text-ink-3",
          block.note && [NOTE, !above || isBlank(above) ? NOTE_ABOVE : NOTE_BESIDE],
        )}
      >
        {block.kind === "file" ? <Paperclip aria-hidden="true" className="float-left mt-1 mr-1.5 size-3.5 text-ink-3" /> : null}
        {block.kind === "table" ? (
          <SourceTable rows={block.rows} sweepAt={sweepAt} />
        ) : (
          <Rows rows={block.rows} sweepAt={sweepAt} />
        )}
      </span>
    );
  });
}

/**
 * The request itself, character for character, with what the engine made of it
 * drawn on top. One set of listeners serves every mark on the page.
 */
export const SourceText = memo(function SourceText({
  text,
  result,
  layout = "page",
  sweeping = false,
  className,
}: {
  text: string;
  /** Null shows the text as it arrived. */
  result: EngineResult | null;
  /** typed: a typewriter face lines the columns up by itself. */
  layout?: "page" | "typed" | "message";
  /** The highlighter is going down the page right now. */
  sweeping?: boolean;
  className?: string;
}) {
  const blocks = useMemo(
    () => layOut(text, result, { tables: layout === "page" }),
    [text, result, layout],
  );
  const page = useFitted<HTMLDivElement>(layout === "typed" ? text : null);
  const sweepAt: SweepAt = (start) =>
    sweeping ? Math.round((start / Math.max(1, text.length)) * SWEEP_MS) : null;

  return (
    <div
      ref={page}
      data-source-text=""
      onPointerMove={(event: PointerEvent) => {
        const line = lineAt(event.target);
        // Content scrolling under a resting pointer is not someone pointing.
        if (line && (event.movementX || event.movementY)) {
          useDesk.getState().setActiveLine(line);
          useBench.setState({ factId: null });
        }
      }}
      onClick={(event) => {
        const line = lineAt(event.target);
        // Dragging across the words is copying, not choosing.
        if (line && window.getSelection()?.isCollapsed !== false) selectLine(line);
      }}
      onKeyDown={(event: KeyboardEvent) => {
        const line = lineAt(event.target);
        if (!line || (event.key !== "Enter" && event.key !== " ")) return;
        event.preventDefault();
        selectLine(line, { focus: true });
      }}
      className={clsx(
        layout === "typed" ? "overflow-x-auto whitespace-pre data-tight:whitespace-pre-wrap" : "wrap-anywhere whitespace-pre-wrap",
        className,
      )}
    >
      {layout === "message" ? (
        <Bubbles blocks={blocks} sweepAt={sweepAt} />
      ) : (
        <Page blocks={blocks} typed={layout === "typed"} sweepAt={sweepAt} />
      )}
    </div>
  );
});
