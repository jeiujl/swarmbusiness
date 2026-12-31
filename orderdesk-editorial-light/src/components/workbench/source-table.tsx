import clsx from "clsx";
import { isBlank, wordsIn, type Cell, type TextRow } from "./marks";
import { CellText, LineMark } from "./source-marks";

/** When every highlighter stroke on a row starts, in ms. Null when nothing is being swept. */
export type SweepAt = (start: number) => number | null;

/** A column of counts, units or short codes keeps each of them on one line. */
const SHORT = 12;

const isEmpty = (cell: Cell) => wordsIn(cell).trim() === "";
const isNumber = (cell: Cell) => /^[$#]?[\d.,/-]+%?$/.test(wordsIn(cell).trim());
const isShort = (cell: Cell) => wordsIn(cell).trim().length <= SHORT;

/** Kept in the text, so nothing is lost when someone copies it, but takes no room. */
const Gap = ({ text }: { text: string }) =>
  text ? <span className="text-[0px]">{text}</span> : null;

/** Rows that line up in the document, as a table that lines up in any typeface. */
export function SourceTable({ rows, sweepAt }: { rows: TextRow[]; sweepAt: SweepAt }) {
  const [top, ...body] = rows.filter((row) => !isBlank(row));
  const columns = top.cells.map((_, column) => ({
    numeric: body.every(({ cells }) => isEmpty(cells[column]) || isNumber(cells[column])),
    short: body.every(({ cells }) => isShort(cells[column])),
  }));
  // Headings are the one row on top with no figures in it.
  const headed = !top.cells.some(isNumber) && columns.some((column) => column.numeric);

  return (
    <span className="-mx-1 my-1 block overflow-x-auto text-[0.93em] leading-5.5">
      <span className="table w-full border-collapse">
        {rows.map((row) => {
          if (isBlank(row)) return <Gap key={row.start} text={row.cells[0].gap} />;
          const heading = headed && row === top;
          const cells = row.cells.map((cell, column) => (
            <span
              key={column}
              className={clsx(
                // Whole words set the least width of a column. If that is too much, the table scrolls.
                "table-cell border-b border-line px-1 py-1 align-top wrap-break-word first:pl-1.5 last:pr-1.5",
                columns[column]?.numeric && "text-right",
                columns[column]?.short && !heading && "whitespace-nowrap",
                heading && "border-ink-3 align-bottom font-semibold",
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
              others={row.others}
              first={row.cells.some((cell) => cell.runs.some((run) => run.first))}
              beside={row.beside}
              className="table-row data-active:bg-canary/45"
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
