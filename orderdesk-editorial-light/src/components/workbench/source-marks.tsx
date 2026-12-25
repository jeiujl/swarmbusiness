import clsx from "clsx";
import type { CSSProperties, ReactNode } from "react";
import { useDesk } from "@/lib/store";
import { selectFact, useBench } from "./bench";
import type { Cell, FactId, Piece, Run } from "./marks";

/** Quantity and item words are what the order is made of, so they get the highlighter. */
const lit = (piece: Piece) => piece.part === "qty" || piece.part === "item";

const isSpace = (piece: Piece | undefined) => piece !== undefined && piece.text.trim() === "";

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
export function LineMark({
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
        !row && "box-decoration-clone",
        className,
      )}
    >
      {children}
    </span>
  );
}

/** A stretch of the document with its marks. In a table row that is one order line, the row carries the mark. */
export function CellText({ cell, whole = false, sweep }: { cell: Cell; whole?: boolean; sweep: number | null }) {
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
