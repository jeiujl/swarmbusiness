"use client";

import clsx from "clsx";
import { Check, RotateCcw, X } from "lucide-react";
import Link from "next/link";
import { memo, useLayoutEffect, useRef, type ReactNode } from "react";
import { Button, IconButton, Quoted, Skeleton } from "@/components/ui";
import { editLine, selectLine, show, turnTo, useBench } from "@/components/workbench/bench";
import { isInOurWords } from "@/lib/added-lines";
import { money, quantity, unitMoney } from "@/lib/format";
import { isUnclear, noMatchOf } from "@/lib/no-match";
import { useDesk } from "@/lib/store";
import { leaveOff, putBack, toggleAccepted } from "./actions";
import { GUTTER } from "./issue-frame";
import { ItemName } from "./item-name";
import { LineEditor } from "./line-editor";
import { LineAnswers } from "./line-answers";
import { MarginFigure, StockFigure, UnitPrice } from "./line-figures";
import { asWritten, cannotAccept, questionsOn, type LineView } from "./line-view";
import { MatchDetails } from "./match-details";

/** Rows after this one do not wait any longer for their turn during the reveal. */
const LAST_IN_LINE = 14;
const TURN_MS = 32;

/**
 * A figure arriving in its cell. During the reveal rows take turns down the
 * page; after that a changed value simply settles in.
 */
function Land({ value, turn, children }: { value: string | number; turn: number; children: ReactNode }) {
  return (
    <span
      key={value}
      style={turn > 0 ? { transitionDelay: `${turn * TURN_MS}ms` } : undefined}
      className="block transition-[opacity,translate] duration-320 ease-settle in-data-live:starting:translate-y-1 in-data-live:starting:opacity-0"
    >
      {children}
    </span>
  );
}

/** A figure that opens the editor. The outline shows up with the row, so it reads as a field. */
function EditableFigure({
  label,
  onEdit,
  locked,
  tabIndex,
  className,
  children,
}: {
  label: string;
  onEdit: () => void;
  locked: boolean;
  tabIndex: number | undefined;
  className: string;
  children: ReactNode;
}) {
  if (locked) return <span className={clsx("text-right", className)}>{children}</span>;
  return (
    <button
      type="button"
      aria-label={label}
      tabIndex={tabIndex}
      onClick={onEdit}
      className={clsx(
        "relative -mx-1.5 rounded-tag px-1.5 py-px text-right outline -outline-offset-1 outline-transparent transition-[outline-color]",
        "group-hover/row:outline-line-2 hover:bg-paper hover:outline-edge focus-visible:outline-2 focus-visible:outline-carbon",
        "touch:after:absolute touch:after:-inset-x-1 touch:after:-inset-y-2.5",
        className,
      )}
    >
      {children}
    </button>
  );
}

/** A narrow pane gives these a row with the buttons, which are taller. */
const FIGURE = "@max-[37rem]/order:self-center";

/** More letters than this may not fit beside the figures. */
const FITS = 24;

/** What stands where the item would, when there is none. */
function NoItem({ view: { read, repeats } }: { view: LineView }) {
  return (
    <span className="font-medium text-ink-2">
      {repeats ? (
        <>
          Same as{" "}
          <Link href={`/quotes/${repeats.quoteId}`} className="text-carbon hover:underline">
            {repeats.quoteId}
          </Link>
        </>
      ) : noMatchOf(read) === "unread" ? (
        "Not read"
      ) : isUnclear(read) ? (
        "Not clear which item"
      ) : (
        "Not in our catalog"
      )}
    </span>
  );
}

/** The line as it was typed. All of it lights up in the document. */
function Written({ view }: { view: LineView }) {
  const words = asWritten(view.read);
  if (!words) return <p className="min-w-0 text-small text-ink-3 [grid-area:words]">Not in the request</p>;
  // Yellow is only for words of theirs.
  if (isInOurWords(view.read)) {
    return (
      <p
        title={words.length > FITS ? words : undefined}
        className={clsx(
          "min-w-0 truncate text-small text-ink [grid-area:words]",
          "@max-[42rem]/order:line-clamp-2 @max-[42rem]/order:whitespace-normal",
          view.line.removed && "line-through decoration-ink-2",
        )}
      >
        {words}
      </p>
    );
  }
  return (
    <div className="flex min-w-0 [grid-area:words]">
      <Quoted
        title={words.length > FITS ? words : undefined}
        className={clsx(
          "-ml-1 min-w-0 truncate text-small",
          "@max-[42rem]/order:line-clamp-2 @max-[42rem]/order:whitespace-normal",
          view.line.removed && !view.repeats && "line-through decoration-ink-2",
        )}
      >
        {/* A stroke on every row the words take, no longer than they are. */}
        <span className="rounded-[1px] bg-canary box-decoration-clone px-1 group-data-active/row:bg-canary-2">{words}</span>
      </Quoted>
    </div>
  );
}

const Actions = ({ view, tabIndex }: { view: LineView; tabIndex?: number }) => {
  const { n, line } = view;
  // It is answered, and the way back stands under it.
  if (view.repeats) return null;
  if (line.removed) {
    return (
      <IconButton
        label={`Put back line ${n}`}
        icon={<RotateCcw className="size-3.5" />}
        tabIndex={tabIndex}
        onClick={() => putBack(view)}
        size="sm"
      />
    );
  }
  const blocked = cannotAccept(view);
  return (
    <>
      <IconButton
        label={`Accept line ${n}`}
        keys="a"
        icon={<Check strokeWidth={2.5} className="size-4" />}
        aria-pressed={line.approved}
        aria-disabled={blocked !== null || undefined}
        tabIndex={tabIndex}
        onClick={() => toggleAccepted(view)}
        size="sm"
        className={clsx(
          "border",
          line.approved
            ? "border-good-line bg-good-wash text-good hover:bg-good-wash hover:text-good"
            : "border-line-2 text-ink-3 hover:border-good hover:bg-paper hover:text-good",
        )}
      />
      <IconButton
        label={`Leave off line ${n}`}
        keys="x"
        icon={<X className="size-4" />}
        tabIndex={tabIndex}
        onClick={() => leaveOff(view)}
        size="sm"
        className="text-ink-3 transition-opacity lg:opacity-55 lg:group-hover/row:opacity-100 lg:group-focus-within/row:opacity-100"
      />
    </>
  );
};

/** A line that becomes active can grow, and push the button that was just reached out of view. */
function useFocusInView(active: boolean) {
  const row = useRef<HTMLLIElement>(null);
  useLayoutEffect(() => {
    const at = document.activeElement;
    if (active && at !== row.current && row.current!.contains(at)) show(at as HTMLElement);
  }, [active]);
  return row;
}

/** One order line: the item, the words it came from, the figures, and whatever still needs an answer. */
export const LineRow = memo(function LineRow({
  view,
  stage,
  locked,
}: {
  view: LineView;
  /** How much of the engine's work is on show: 0 to 5. */
  stage: number;
  /** The quote is filed. */
  locked: boolean;
}) {
  const { n, line, read } = view;
  const { sku } = line;
  const active = useDesk((s) => s.activeLineId === line.id);
  const field = useBench((s) => (s.editing?.lineId === line.id ? s.editing.field : null));
  const row = useFocusInView(active);

  const revealing = stage < 5;
  const turn = revealing ? Math.min(n, LAST_IN_LINE) : 0;
  const [matched, checked, swapped, priced] = [1, 2, 3, 4].map((at) => stage >= at);
  // One stop for Tab per line. The questions under it are always reachable.
  const tabIndex = active ? undefined : -1;
  // Without an item, the only count worth showing is one they wrote.
  const counted = sku !== null || read.written.qty !== null;
  const replaced =
    swapped && line.offer !== null && !line.offer.blocked && questionsOn(view).some((q) => q.kind === "stock");

  return (
    <li
      ref={row}
      data-line-row={line.id}
      data-active={active || undefined}
      tabIndex={active ? 0 : -1}
      aria-current={active || undefined}
      aria-label={`Line ${n}: ${asWritten(read) || "added by hand"}`}
      onPointerMove={(event) => {
        if (event.movementX || event.movementY) useDesk.getState().setActiveLine(line.id);
      }}
      onFocus={() => useDesk.getState().setActiveLine(line.id)}
      onClick={(event) => {
        if (!(event.target as Element).closest("button, a, input, section")) selectLine(line.id);
      }}
      style={revealing ? { transitionDelay: `${turn * TURN_MS}ms` } : undefined}
      className="group/row scroll-my-16 border-b border-line -outline-offset-2 transition-opacity duration-320 data-active:bg-carbon-wash in-data-live:starting:opacity-0"
    >
      <div className={clsx("line-grid py-2", GUTTER)}>
        <span className="text-right text-small text-ink-3 [grid-area:no]">{n}</span>
        {matched && sku ? (
          // In a narrow pane the quantity is right below. Both have room for a finger.
          <span className="flex items-baseline justify-end [grid-area:sure] touch:@max-[37rem]/order:mb-2">
            <MatchDetails view={view} tabIndex={tabIndex} />
          </span>
        ) : null}

        <div className="min-w-0 [grid-area:item]">
          {!matched ? (
            <Skeleton className="h-2.5 w-2/5" />
          ) : (
            <Land value={sku?.id ?? "none"} turn={turn}>
              {sku ? <ItemName item={sku} struck={replaced || line.removed} /> : <NoItem view={view} />}
            </Land>
          )}
        </div>

        <Written view={view} />

        {matched && counted ? (
          <EditableFigure
            label={`Quantity ${line.qty} on line ${n}, edit`}
            onEdit={() => editLine(line.id, "qty")}
            locked={locked || line.removed || !sku}
            tabIndex={tabIndex}
            className={clsx("whitespace-nowrap [grid-area:qty]", FIGURE)}
          >
            <Land value={line.qty} turn={turn}>
              {quantity(line.qty)}
              {sku ? <span className="text-micro text-ink-3"> {sku.uom}</span> : null}
            </Land>
          </EditableFigure>
        ) : null}

        <span className={clsx("text-small whitespace-nowrap [grid-area:stock]", FIGURE)}>
          {checked && !line.removed ? (
            <Land value={sku?.id ?? "none"} turn={turn}>
              <StockFigure line={line} />
            </Land>
          ) : null}
        </span>

        {priced && sku && !line.removed ? (
          <>
            <EditableFigure
              label={`Unit price ${unitMoney(line.unitPrice)} on line ${n}, edit`}
              onEdit={() => editLine(line.id, "price")}
              locked={locked}
              tabIndex={tabIndex}
              className={clsx("[grid-area:price]", FIGURE)}
            >
              <Land value={line.unitPrice} turn={turn}>
                <UnitPrice price={line.unitPrice} />
              </Land>
            </EditableFigure>
            <span className="text-right font-medium [grid-area:amount]">
              <Land value={line.extended} turn={turn}>
                {money(line.extended)}
              </Land>
            </span>
            <span className="text-right text-small text-ink-2 [grid-area:margin]">
              <Land value={line.marginPct} turn={turn}>
                <MarginFigure line={line} />
              </Land>
            </span>
          </>
        ) : null}
        {matched && line.removed && !view.repeats ? (
          <span className="text-right text-small whitespace-nowrap text-ink-2 [grid-area:amount]">Left off</span>
        ) : null}

        <div className="flex justify-end gap-1 self-center [grid-area:actions]">
          {locked ? (
            line.removed || !sku ? null : (
              <Check role="img" aria-label="Accepted" strokeWidth={2.5} className="size-4 self-center text-good" />
            )
          ) : revealing ? null : (
            <Actions view={view} tabIndex={tabIndex} />
          )}
        </div>
      </div>

      {active && read.source.text ? (
        // Under the item, and no taller than the button.
        <div className={clsx("line-grid grid-rows-none gap-y-0 pb-2.5 lg:hidden", GUTTER)}>
          <Button size="sm" className="justify-self-start [grid-area:item]" onClick={() => turnTo("document", line.id)}>
            Show in document
          </Button>
        </div>
      ) : null}

      {field && !locked ? (
        <LineEditor view={view} field={field} />
      ) : (
        <LineAnswers view={view} stage={stage} locked={locked} />
      )}
    </li>
  );
});
