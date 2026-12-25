"use client";

import clsx from "clsx";
import { memo, useMemo, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { useDesk } from "@/lib/store";
import type { EngineResult } from "@/lib/types";
import { selectFact, selectLine, useBench } from "./bench";
import { layOut, type Cell, type FactId, type Piece, type Run, type TextBlock, type TextRow } from "./marks";

/** How long the highlighter takes from the top of the page to the bottom. */
const SWEEP_MS = 480;

/** Quantity and item words are what the order is made of, so they get the highlighter. */
const lit = (piece: Piece) => piece.part === "qty" || piece.part === "item";

function PieceText({ piece, bridge, sweep }: { piece: Piece; bridge: boolean; sweep: number | null }) {
  const { part, fact } = piece;
  const style = sweep === null ? undefined : ({ animationDelay: `${sweep}ms` } satisfies CSSProperties);
  const words = lit(piece) || bridge ? (
    <mark
      style={style}
      className={clsx(
        "bg-[linear-gradient(var(--marker),var(--marker))] bg-transparent bg-no-repeat box-decoration-clone py-0.5 text-ink [--marker:var(--color-canary)] group-data-active/mark:[--marker:var(--color-canary-2)]",
        sweep !== null && "animate-mark",
      )}
    >
      {piece.text}
    </mark>
  ) : part ? (
    <span
      className={clsx(
        "underline underline-offset-4",
        part === "price" ? "decoration-ink-2" : "decoration-line-2 decoration-dotted",
      )}
    >
      {piece.text}
    </span>
  ) : (
    piece.text
  );
  return fact ? <FactMark factId={fact}>{words}</FactMark> : words;
}

/** Words a header fact was read from: the same highlighter, held lightly. */
function FactMark({ factId, children }: { factId: FactId; children: ReactNode }) {
  const active = useBench((s) => s.factId === factId);
  return (
    <span
      data-fact-mark={factId}
      data-active={active || undefined}
      onClick={(event) => {
        event.stopPropagation();
        selectFact(factId);
      }}
      className="scroll-my-24 cursor-pointer box-decoration-clone shadow-[inset_0_-2px_0_var(--color-canary-2)] data-active:bg-canary-2"
    >
      {children}
    </span>
  );
}

const isSpace = (piece: Piece | undefined) => piece !== undefined && piece.text.trim() === "";

function Pieces({ run, sweep }: { run: Run; sweep: number | null }) {
  return run.pieces.map((piece, i) => (
    <PieceText
      key={piece.start}
      piece={piece}
      // One stroke of the marker covers "12 QO120", space and all.
      bridge={
        isSpace(piece) && [run.pieces[i - 1], run.pieces[i + 1]].every((next) => next && lit(next))
      }
      sweep={sweep}
    />
  ));
}

/** The words of one order line. Selecting them selects the line. */
function LineMark({
  lineId,
  first,
  row = false,
  children,
  className,
}: {
  lineId: string;
  first: boolean;
  /** The whole table row stands for the line. */
  row?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const active = useDesk((s) => s.activeLineId === lineId);
  const [mark, more] = first ? [lineId, undefined] : [undefined, lineId];
  return (
    <span
      data-line-mark={mark}
      data-line-mark-more={more}
      data-active={active || undefined}
      role={first ? "button" : undefined}
      tabIndex={first ? (active ? 0 : -1) : undefined}
      aria-current={first ? active : undefined}
      className={clsx(
        "group/mark cursor-pointer scroll-my-24 outline-offset-4",
        !row && "box-decoration-clone data-active:shadow-[0_1.5px_0_var(--color-carbon)]",
        className,
      )}
    >
      {children}
    </span>
  );
}

function CellText({ cell, whole, sweep }: { cell: Cell; whole: boolean; sweep: number | null }) {
  return cell.runs.map((run) =>
    run.lineId && !whole ? (
      <LineMark key={run.start} lineId={run.lineId} first={run.first}>
        <Pieces run={run} sweep={sweep} />
      </LineMark>
    ) : (
      <Pieces key={run.start} run={run} sweep={sweep} />
    ),
  );
}

/** Kept in the text, so nothing is lost when someone copies it, but takes no room. */
const Gap = ({ text }: { text: string }) =>
  text ? <span className="text-[0px]">{text}</span> : null;

const isNumber = (cell: Cell) => {
  const text = cell.runs.flatMap((run) => run.pieces.map((p) => p.text)).join("").trim();
  return text === "" || /^[$#]?[\d.,/-]+%?$/.test(text);
};

function TableBlock({ block, sweepAt }: { block: TextBlock; sweepAt: (start: number) => number | null }) {
  const rows = block.rows;
  const numeric = rows[0].cells.map((_, column) =>
    rows.slice(1).every((row) => row.cells[column] && isNumber(row.cells[column])),
  );
  // Headings are the one row on top with no figures in it.
  const headed = rows[0].cells.every((cell) => !isNumber(cell)) && numeric.includes(true);
  return (
    <span className="-mx-1 my-1 block overflow-x-auto">
      <span className="table w-full border-collapse">
        {rows.map((row, i) => {
          const cells = row.cells.map((cell, column) => (
            <span
              key={column}
              className={clsx(
                "table-cell border-b border-line px-1 py-1 align-top first:pl-1.5 last:pr-1.5",
                numeric[column] && "text-right whitespace-nowrap",
                headed && i === 0 && "border-ink-3 font-semibold",
              )}
            >
              <CellText cell={cell} whole={row.lineId !== null} sweep={sweepAt(row.start)} />
              <Gap text={cell.gap} />
            </span>
          ));
          return row.lineId ? (
            <LineMark
              key={row.start}
              row
              lineId={row.lineId}
              first={row.cells.some((cell) => cell.runs.some((run) => run.first))}
              className="table-row data-active:bg-canary/45 data-active:shadow-[inset_0_-1.5px_0_var(--color-carbon)]"
            >
              {cells}
            </LineMark>
          ) : (
            <span key={row.start} className="table-row">
              {cells}
            </span>
          );
        })}
      </span>
    </span>
  );
}

const Rows = ({ rows, sweepAt }: { rows: TextRow[]; sweepAt: (start: number) => number | null }) =>
  rows.map((row) => (
    <span key={row.start} className="block">
      {row.cells.map((cell, i) => (
        <CellText key={i} cell={cell} whole={false} sweep={sweepAt(row.start)} />
      ))}
    </span>
  ));

/** A paragraph of a text message is one bubble, the way it was sent. */
function Bubbles({ rows, sweepAt }: { rows: TextRow[]; sweepAt: (start: number) => number | null }) {
  const isBlank = (row: TextRow) => row.cells.every((c) => c.runs.every((r) => r.pieces.every(isSpace)));
  const groups: { blank: boolean; rows: TextRow[] }[] = [];
  for (const row of rows) {
    const blank = isBlank(row);
    if (groups.at(-1)?.blank === blank) groups.at(-1)!.rows.push(row);
    else groups.push({ blank, rows: [row] });
  }
  return groups.map((group) => (
    <span
      key={group.rows[0].start}
      className={
        group.blank
          ? "block text-[0px] leading-none"
          : "mt-2 block w-fit max-w-full rounded-panel rounded-tl-sheet border border-line bg-paper px-4 py-2.5"
      }
    >
      <Rows rows={group.rows} sweepAt={sweepAt} />
    </span>
  ));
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
  const sweepAt = (start: number) =>
    sweeping ? Math.round((start / Math.max(1, text.length)) * SWEEP_MS) : null;

  const lineAt = (target: EventTarget) => {
    const mark = (target as Element).closest<HTMLElement>("[data-line-mark], [data-line-mark-more]");
    return mark?.dataset.lineMark ?? mark?.dataset.lineMarkMore ?? null;
  };

  return (
    <div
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
        layout === "typed" ? "overflow-x-auto whitespace-pre" : "wrap-anywhere whitespace-pre-wrap",
        className,
      )}
    >
      {blocks.map((block) => {
        const rows =
          block.kind === "table" ? (
            <TableBlock block={block} sweepAt={sweepAt} />
          ) : layout === "message" && !block.ignored ? (
            <Bubbles rows={block.rows} sweepAt={sweepAt} />
          ) : (
            <Rows rows={block.rows} sweepAt={sweepAt} />
          );
        return (
          <span
            key={block.start}
            data-note={block.ignored ?? undefined}
            className={clsx(
              "block",
              block.kind === "rule" && layout === "page" && "overflow-hidden whitespace-pre text-line-2",
              // The note hangs in the empty row above, so it never moves the text.
              block.ignored &&
                "relative text-ink-3 before:absolute before:right-0 before:bottom-full before:bg-inherit before:font-sans before:text-micro before:content-[attr(data-note)]",
            )}
          >
            {rows}
          </span>
        );
      })}
    </div>
  );
});
