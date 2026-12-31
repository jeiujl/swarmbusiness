import { announce, toast } from "@/components/ui";
import {
  clearBench,
  closeDialog,
  findSource,
  focusSoon,
  keepInView,
  onRow,
  repeatFrom,
  rowOf,
  selectLine,
  stopLine,
  withoutRow,
} from "@/components/workbench/bench";
import { isAdded } from "@/lib/added-lines";
import { isDecided } from "@/lib/decisions";
import { plural, unitMoney } from "@/lib/format";
import { nextStepLabel } from "@/lib/labels";
import { noMatchOf } from "@/lib/no-match";
import { confirmation, doubtsOn, insteadOf, isPricedAbove, picked } from "@/lib/order";
import { pastOrders, type PastOrder, type Repeated } from "@/lib/repeat";
import { openOrder, undoable, useDesk, type OpenOrder } from "@/lib/store";
import { TOUR } from "@/lib/tour";
import { saveTyped } from "@/lib/typed";
import type { Candidate, LineDecision, Quote, Span } from "@/lib/types";
import { firstAnswerNow, pressAnswer } from "./answer";
import { atLines, cannotAccept, linesOf, questionsOn, takenBackOn, type LineView, type TakenBack } from "./line-view";

/** What a person can do to a line. Buttons and shortcuts call the same functions. */

const decide = ({ docId, line }: LineView, change: LineDecision, said: string) => {
  onRow(line.id, () => useDesk.getState().decide(docId, line.id, change));
  announce(said);
};

/** Settles what was read and not certain. A fix the line needs as well is asked about next. */
export const confirmLine = (view: LineView) => decide(view, confirmation(view.line), `Line ${view.n} is right`);

/** Takes the recommended fix, if there is one, and signs the line off. */
export function acceptLine(view: LineView) {
  const now = withTyped(view.docId);
  const line = now && linesOf(now).find(({ line }) => line.id === view.line.id);
  if (!line || cannotAccept(line)) return;
  if (line.line.leftOff) return agreeTakenBack(line);
  if (questionsOn(line).length > questionsOn(view).length) return selectLine(view.line.id, { focus: true });
  // What a yes to the item leaves open is a question of its own, and comes next.
  if (doubtsOn(line.line).length > 0 && (!line.line.ready || isPricedAbove(line.line))) return confirmLine(line);
  onRow(view.line.id, () => useDesk.getState().approveLine(view.docId, view.line.id));
  announce(`Line ${view.n} accepted`);
}

/** The order with everything on it that was still being typed. Null when some of that cannot be saved, which the field says itself. */
function withTyped(docId: string): OpenOrder | null {
  return saveTyped() ? openOrder(useDesk.getState(), docId) : null;
}

/** The tick is a switch: pressing it again takes the sign-off back, and only that. */
export function toggleAccepted(view: LineView) {
  if (view.line.approved) decide(view, { approved: undefined }, `Line ${view.n} is open again`);
  else acceptLine(view);
}

export const LEFT_OFF: LineDecision = { removed: true, approved: undefined };

export const leaveOff = (view: LineView) => decide(view, LEFT_OFF, `Line ${view.n} left off the quote`);

/** Where their own words took it off, only a plain no to that puts it back. */
export const putBack = (view: LineView) =>
  view.repeats
    ? undoRepeat(view)
    : decide(view, { removed: view.read.leftOff ? false : undefined }, `Line ${view.n} is back on the quote`);

/** What stands open about words of theirs that took this line off, as the order is now. */
const takenNow = ({ docId, line }: LineView): TakenBack | null =>
  takenBackOn(line, openOrder(useDesk.getState(), docId)?.order.lines ?? []);

/** "Line 2", "Lines 2, 4 and 5" */
const named = ({ at }: TakenBack) => atLines(at).replace(/^l/, "L");

/** Yes, they do not want it: neither this line nor the others those words are about. A message that leaves nothing to quote goes out of the queue. */
export function agreeTakenBack(view: LineView) {
  const { docId } = view;
  const taken = takenNow(view);
  if (!taken) return;
  const { lineIds, leavesNothing } = taken;
  const { decideAll, setAside } = useDesk.getState();
  if (!leavesNothing) {
    onRow(view.line.id, () => decideAll(docId, lineIds, LEFT_OFF));
    return announce(`${named(taken)} left off the quote`);
  }
  onRow(view.line.id, () => {
    const undo = undoable([docId], () => {
      decideAll(docId, leavesNothing, LEFT_OFF);
      setAside([docId], true);
    });
    toast({
      title: "Set aside",
      body: "They want none of it. You can still find the message in the inbox.",
      action: { label: "Undo", run: undo },
    });
  });
}

/** Whatever those words say, it goes on the quote. */
export function keepTakenBack(view: LineView) {
  const taken = takenNow(view);
  if (!taken) return;
  onRow(view.line.id, () => useDesk.getState().decideAll(view.docId, taken.lineIds, { removed: false }));
  announce(`${named(taken)} kept on the quote`);
}

/** Takes a line that was added by hand off again, as if it had never been there. */
export function dropLine({ docId, line, n }: LineView) {
  withoutRow(line.id, () => useDesk.getState().dropLine(docId, line.id));
  announce(`Line ${n} is gone`);
}

const isTouched = ({ decision }: LineView) => isDecided(decision);

/** Whether there is anything to take back on a line. Adding it by hand counts. */
export const canReset = (view: LineView): boolean => isTouched(view) || isAdded(view.read);

/** Takes back what was done to a line, and then the line itself if someone added it. */
export function resetLine(view: LineView) {
  if (view.repeats) return undoRepeat(view);
  if (!isTouched(view) && isAdded(view.read)) return dropLine(view);
  onRow(view.line.id, () => useDesk.getState().resetLine(view.docId, view.line.id));
  announce(`Line ${view.n} is back to how it ${isAdded(view.read) ? "was added" : "was read"}`);
}

export function takeSubstitute(view: LineView) {
  const { sku, offer } = view.line;
  if (!sku || !offer) return;
  decide(view, insteadOf(sku, offer), `Line ${view.n} now uses the substitute`);
}

export const shipLate = (view: LineView) =>
  decide(view, { acceptShort: true }, `Late delivery accepted on line ${view.n}`);

/** A price that needs nobody's word. A manager's no stays on file, an ask nobody answered goes. */
export const pricedAt = ({ decision }: LineView, price: number): LineDecision =>
  decision.exception?.status === "declined" ? { price } : { price, exception: undefined };

/** Brings the price back to where it clears the floor. */
export function holdPrice(view: LineView) {
  const { price } = view.line;
  if (!price) return;
  decide(view, pricedAt(view, price.recommended), `Line ${view.n} held at ${unitMoney(price.recommended)}`);
}

/** They wrote a price far above ours: ours it is. */
export const takeOurPrice = (view: LineView) =>
  decide(view, pricedAt(view, view.line.price!.own), `Line ${view.n} is at our price`);

/** Or theirs, because they meant it. */
export const keepTheirPrice = (view: LineView) =>
  decide(view, pricedAt(view, view.line.price!.offered), `Line ${view.n} is at the price they wrote`);

export const withdrawAsk = (view: LineView) =>
  decide(view, { price: undefined, exception: undefined }, `The ask on line ${view.n} is withdrawn`);

export const pickItem = (view: LineView, skuId: string) => {
  const mpn = view.ctx.book.sku(skuId)?.mpn ?? "that item";
  decide(view, picked(view.line, skuId), `Line ${view.n} is ${mpn}`);
};

/** Nothing we sell, whatever it was read as. The quote says so, and nobody looks for it any more. */
export const notCarried = (view: LineView) => decide(view, { notCarried: true }, `Line ${view.n} is nothing we carry`);

/** Goes to a line that was just put on the order. */
function showNew(lineId: string) {
  stopLine();
  // Its row is drawn by then, and what it asks is about to open under it.
  requestAnimationFrame(() => {
    selectLine(lineId, { focus: true });
    const row = rowOf(lineId);
    if (row) keepInView(row);
  });
}

/** Puts an item on the order that was not read from the document. span is the words it answers, if they wrote any. */
export function addItem(docId: string, skuId: string, qty: number, span?: Span) {
  const lineId = useDesk.getState().addLine(docId, { skuId, qty, span });
  if (lineId) showNew(lineId);
}

/** The same for goods that are nothing we have, in their words or in ours. Somebody goes looking for them, or the quote says so. */
export function addWanted(docId: string, wanted: { qty: number; span?: Span; words?: string }, then: "source" | "not-carried") {
  const lineId = useDesk.getState().addLine(docId, wanted, then === "not-carried" ? { notCarried: true } : undefined);
  if (!lineId) return;
  showNew(lineId);
  if (then === "source") findSource(lineId);
}

/** Answers "same as last time": those items take the place of the words. */
export function repeatOrder({ docId, line }: LineView, { quoteId }: PastOrder, items: Repeated[]) {
  const ids = useDesk.getState().repeatOrder(docId, line.id, quoteId, items);
  closeDialog();
  announce(`${plural(ids.length, "line")} added as on ${quoteId}`);
}

/** Takes them off again, and the question is open once more. */
export function undoRepeat({ docId, line, n, repeats }: LineView) {
  const { dropLine: drop, resetLine: reset } = useDesk.getState();
  repeats?.lineIds.forEach((id) => drop(docId, id));
  reset(docId, line.id);
  announce(`Line ${n} is open again`);
  requestAnimationFrame(() => rowOf(line.id)?.focus({ preventScroll: true }));
}

/** The items a person can pick from with one click, or one key. */
export function choicesOn(view: LineView): Candidate[] {
  const asked = questionsOn(view).some(({ kind }) => kind === "match") || noMatchOf(view.line) === "near";
  return asked ? candidatesOn(view) : [];
}

/** What the keys 1 to 4 do on this line: pick an item, or open what they had before. */
export function picksOn(view: LineView, open: OpenOrder, quotes: Quote[]): (() => void)[] {
  if (view.line.removed) return [];
  return noMatchOf(view.line) === "earlier"
    ? pastOrders(quotes, open).map(({ quoteId }) => () => repeatFrom(view.line.id, quoteId))
    : choicesOn(view).map(({ skuId }) => () => pickItem(view, skuId));
}

/** The items this line might be, best first. */
export const candidatesOn = ({ read }: Pick<LineView, "read">): Candidate[] =>
  (read.match ? [read.match, ...read.alternatives] : read.alternatives).slice(0, 4);

/** What the S key does. Null when there is nothing to swap in. */
export const canSubstitute = (view: LineView): boolean =>
  view.line.offer !== null && questionsOn(view).some(({ kind }) => kind === "stock");

/** Goes to the first line that asks something it did not ask before. */
function showNewQuestion(before: OpenOrder, now: OpenOrder) {
  const asked = new Map(linesOf(before).map((view) => [view.line.id, questionsOn(view).length]));
  const raised = linesOf(now).find((view) => questionsOn(view).length > (asked.get(view.line.id) ?? 0));
  if (raised) selectLine(raised.line.id, { focus: true });
}

/** Goes to a line that is not certain. Where a yes is all it takes, the keyboard is on it. */
function checkLine(lineId: string) {
  selectLine(lineId, { focus: true });
  rowOf(lineId)?.querySelector<HTMLElement>("[data-confirm]")?.focus({ preventScroll: true });
}

/** The one button that moves the order forward, and what mod+enter does. */
export function nextStep(before: OpenOrder) {
  const now = withTyped(before.doc.id);
  if (!now) return;
  if (firstAnswerNow(now)) return pressAnswer();
  const { doc, order, readiness } = now;
  // A figure that was still being typed can ask for more than the button said when it was pressed.
  if (readiness.kind !== "ready" && nextStepLabel(readiness, order) !== nextStepLabel(before.readiness, before.order)) {
    return showNewQuestion(before, now);
  }
  switch (readiness.kind) {
    case "ready":
    case "partial":
    case "fixes": {
      if (readiness.kind === "fixes" && readiness.waiting.length > 0) {
        useDesk.getState().acceptFixes(doc.id);
        announce(`${plural(readiness.count, "fix", "fixes")} accepted. The rest waits for a manager.`);
        return;
      }
      if (!useDesk.getState().approveOrder(doc.id)) return;
      clearBench();
      // Its heading says what happened, so nothing else has to.
      focusSoon("[data-filed]");
      return;
    }
    case "look":
      return checkLine(readiness.lineIds[0]);
    case "waiting":
      return selectLine(readiness.lineIds[0], { focus: true });
    case "empty":
      return;
  }
}

/** The same from inside a field, where the shortcut does not reach. */
export function moveOrderOn(docId: string) {
  const open = openOrder(useDesk.getState(), docId);
  if (open) nextStep(open);
}

/** Opens a filed order again. The keyboard goes to the button that files it. */
export function reviseOrder(docId: string) {
  useDesk.getState().revise(docId);
  focusSoon(`[data-tour="${TOUR.approve}"]`);
}
