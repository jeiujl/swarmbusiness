import clsx from "clsx";
import type { CSSProperties, ReactNode } from "react";
import { useDesk } from "@/lib/store";
import { pointAt, selectFact, useBench } from "./bench";
import type { Cell, FactId, Piece, RemarkId, Run } from "./marks";

/** Quantity and item words are what the order is made of, so they get the highlighter. */
const lit = (piece: Piece) => piece.part === "qty" || piece.part === "item";

/** What the hand runs over on its way: the space in "12 QO120", the comma in "20A, white". */
const isBetween = ({ part, fact, text }: Piece) => !part && !fact && /^[\s,;:()-]{1,3}$/.test(text);

/** Words elsewhere that speak of a line: the edge of a stroke, and all of it while the line is lit. */
const BESIDE =
  "marker-line text-ink [--marker:var(--color-canary-2)] group-data-active/mark:[background-position-y:50%] group-data-active/mark:[background-size:100%_var(--stroke)]";

function PieceText({ piece, bridge, beside, sweep }: { piece: Piece; bridge: boolean; beside: boolean; sweep: number | null }) {
  const { part, fact, remark } = piece;
  const style = sweep === null ? undefined : ({ animationDelay: `${sweep}ms` } satisfies CSSProperties);
  const words = lit(piece) || bridge ? (
    <mark
      style={style}
      className={clsx(
        "marker text-ink [--marker:var(--color-canary)] group-data-active/mark:[--marker:var(--color-canary-2)]",
        sweep !== null && "animate-mark",
      )}
    >
      {piece.text}
    </mark>
  ) : beside ? (
    <mark className={BESIDE}>{piece.text}</mark>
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
  if (fact) return <FactMark factId={fact}>{words}</FactMark>;
  return remark ? <RemarkMark remarkId={remark}>{words}</RemarkMark> : words;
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
      className={clsx("scroll-my-24 cursor-pointer [--marker:var(--color-canary-2)]", active ? "marker" : "marker-line")}
    >
      {children}
    </span>
  );
}

/** A sentence no line uses: a thin dotted line, until somebody points at it here or beside the order. */
function RemarkMark({ remarkId, children }: { remarkId: RemarkId; children: ReactNode }) {
  const active = useBench((s) => s.factId === remarkId);
  return (
    <span
      data-fact-mark={remarkId}
      data-active={active || undefined}
      onPointerMove={(event) => {
        event.stopPropagation();
        if (event.movementX || event.movementY) pointAt(remarkId);
      }}
      onClick={(event) => {
        event.stopPropagation();
        if (window.getSelection()?.isCollapsed !== false) selectFact(remarkId);
      }}
      className={clsx(
        "scroll-my-24 cursor-pointer [--marker:var(--color-canary-2)]",
        active ? "marker" : "underline decoration-ink-3 decoration-dotted decoration-1 underline-offset-4",
      )}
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
      bridge={
        isBetween(piece) && [run.pieces[i - 1], run.pieces[i + 1]].every((next) => next && lit(next))
      }
      beside={run.beside}
      sweep={sweep}
    />
  ));
}

/** The line whose words are here, if they are any line's. */
export function lineAt(target: EventTarget): string | null {
  const data = (target as Element).closest<HTMLElement>("[data-line-mark], [data-line-mark-more], [data-line-mark-beside]")?.dataset;
  return data?.lineMark ?? (data?.lineMarkMore ?? data?.lineMarkBeside)?.split(" ")[0] ?? null;
}

/** The words of an order line, or of several. Selecting them selects the first. */
export function LineMark({
  lineId,
  others,
  first,
  beside = false,
  row = false,
  children,
  className,
}: {
  lineId: string;
  /** Lines that stand for the same words. */
  others: string[];
  first: boolean;
  /** These are words elsewhere that speak of the line. */
  beside?: boolean;
  /** The whole table row stands for the line. */
  row?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const active = useDesk(({ activeLineId: at }) => at === lineId || (at !== null && others.includes(at)));
  const more = (first ? others : [lineId, ...others]).join(" ") || undefined;
  return (
    <span
      data-line-mark={first ? lineId : undefined}
      data-line-mark-more={beside ? undefined : more}
      data-line-mark-beside={beside ? more : undefined}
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
      <LineMark key={run.start} lineId={run.lineId} others={run.others} first={run.first} beside={run.beside}>
        <Pieces run={run} sweep={sweep} />
      </LineMark>
    ) : (
      <Pieces key={run.start} run={run} sweep={sweep} />
    ),
  );
}
