import { announce } from "@/components/ui";
import { clearBench, selectLine, stopLine, withoutRow } from "@/components/workbench/bench";
import { isAdded } from "@/lib/added-lines";
import { money } from "@/lib/format";
import { useDesk, type OpenOrder } from "@/lib/store";
import type { Candidate, LineDecision, Span } from "@/lib/types";
import { cannotAccept, questionsOn, type LineView } from "./line-view";

/** What a person can do to a line. Buttons and shortcuts call the same functions. */

const decide = ({ docId, line }: LineView, change: LineDecision, said: string) => {
  useDesk.getState().decide(docId, line.id, change);
  announce(said);
};

/** Takes the recommended fix, if there is one, and signs the line off. */
export function acceptLine(view: LineView) {
  if (cannotAccept(view)) return;
  useDesk.getState().approveLine(view.docId, view.line.id);
  announce(`Line ${view.n} accepted`);
}

/** The tick is a switch: pressing it again takes the sign-off back, and only that. */
export function toggleAccepted(view: LineView) {
  if (view.line.approved) decide(view, { approved: undefined }, `Line ${view.n} is open again`);
  else acceptLine(view);
}

export const leaveOff = (view: LineView) =>
  decide(view, { removed: true, approved: undefined }, `Line ${view.n} left off the quote`);

export const putBack = (view: LineView) =>
  decide(view, { removed: undefined }, `Line ${view.n} is back on the quote`);

/** Takes a line that was added by hand off again, as if it had never been there. */
export function dropLine({ docId, line, n }: LineView) {
  withoutRow(line.id, () => useDesk.getState().dropLine(docId, line.id));
  announce(`Line ${n} is gone`);
}

const isTouched = ({ decision }: LineView) => Object.keys(decision).length > 0;

/** Whether there is anything to take back on a line. Adding it by hand counts. */
export const canReset = (view: LineView): boolean => isTouched(view) || isAdded(view.read);

/** Takes back what was done to a line, and then the line itself if someone added it. */
export function resetLine(view: LineView) {
  if (!isTouched(view) && isAdded(view.read)) return dropLine(view);
  useDesk.getState().resetLine(view.docId, view.line.id);
  announce(`Line ${view.n} is back to how it ${isAdded(view.read) ? "was added" : "was read"}`);
}

export function takeSubstitute(view: LineView) {
  const { substitute } = view.read;
  if (!substitute) return;
  decide(view, { skuId: substitute.skuId }, `Line ${view.n} now uses the substitute`);
}

export const shipLate = (view: LineView) =>
  decide(view, { acceptShort: true }, `Late delivery accepted on line ${view.n}`);

/** Brings the price back to where it clears the floor. */
export function holdPrice(view: LineView) {
  const { price } = view.line;
  if (!price) return;
  const { recommended } = price;
  decide(view, { price: recommended, exception: undefined }, `Line ${view.n} held at ${money(recommended)}`);
}

export const withdrawAsk = (view: LineView) =>
  decide(view, { price: undefined, exception: undefined }, `The ask on line ${view.n} is withdrawn`);

export const pickItem = (view: LineView, skuId: string) => {
  const mpn = view.ctx.book.sku(skuId)?.mpn ?? "that item";
  decide(view, { skuId, sourced: undefined }, `Line ${view.n} is ${mpn}`);
};

/** Puts an item on the order that was not read from the document. span is the words it answers, if they wrote any. */
export function addItem(docId: string, skuId: string, qty: number, span?: Span) {
  const lineId = useDesk.getState().addLine(docId, { skuId, qty, span });
  stopLine();
  // Its row is drawn by then.
  if (lineId) requestAnimationFrame(() => selectLine(lineId, { focus: true }));
}

/** The items this line might be, best first. */
export const candidatesOn = ({ read }: Pick<LineView, "read">): Candidate[] =>
  (read.match ? [read.match, ...read.alternatives] : read.alternatives).slice(0, 4);

/** What the S key does. Null when there is nothing to swap in. */
export const canSubstitute = (view: LineView): boolean =>
  view.read.substitute !== null && questionsOn(view).some(({ kind }) => kind === "stock");

/** The one button that moves the order forward, and what mod+enter does. */
export function nextStep({ doc, readiness }: OpenOrder) {
  switch (readiness.kind) {
    case "ready":
    case "fixes": {
      const quote = useDesk.getState().approveOrder(doc.id);
      if (!quote) return;
      clearBench();
      announce(`Quote ${quote.id} is filed for ${money(quote.totals.total)}`);
      return;
    }
    case "look":
    case "waiting":
      return selectLine(readiness.lineIds[0], { focus: true });
    case "empty":
      return;
  }
}
