import { newWork, rfqDoc, type Work } from "@/lib/desk";
import type { Move, Scene } from "@/lib/pitch";
import { decisionsFor, isPast } from "@/lib/pitch-moves";
import { openOrder, STAGES, useDesk, type DeskState } from "@/lib/store";

/**
 * Moves the real desk for the show, and puts it back afterwards. Decisions go
 * through the same store actions as the buttons on the screen. The show works on
 * its own copy of a request: what was done with it before is kept in Before.
 */

/** The desk as it was before the show. Plain data, so a reload in the middle loses nothing. */
export interface Before {
  /** The page that was open, with its query. */
  path: string;
  personId: string;
  docId: string | null;
  /** Work on every request the show has started over. null: nobody had opened it. */
  work: Record<string, Work | null>;
  /** Quotes filed here before the show. A later one from a request above is the show's own. */
  quotes: string[];
}

const desk = useDesk.getState;

export function remember(path: string): Before {
  const { personId, docId, quotes } = desk();
  return { path, personId, docId, work: {}, quotes: quotes.map(({ id }) => id) };
}

/** Quotes and their history without the ones the show filed from these requests. */
function withoutOurs({ quotes, events }: DeskState, before: Before, docIds: string[]) {
  const ours = quotes.filter(({ id, rfqId }) => rfqId && docIds.includes(rfqId) && !before.quotes.includes(id));
  const ids = new Set(ours.map(({ id }) => id));
  return {
    quotes: quotes.filter(({ id }) => !ids.has(id)),
    events: Object.fromEntries(Object.entries(events).filter(([id]) => !ids.has(id))),
  };
}

/** A clean copy of a request. unopened: as if nobody had looked at it, so the workbench reads it out. */
function startOver(before: Before, docId: string, unopened: boolean): Before {
  const state = desk();
  const earlier = state.work[docId];
  const known = docId in before.work;
  // Going back a step is not starting again: the time it has taken so far still counts.
  const seconds = known && !unopened ? (earlier?.seconds ?? 0) : 0;
  useDesk.setState({
    ...withoutOurs(state, before, [docId]),
    work: { ...state.work, [docId]: { ...newWork(state.book, unopened ? 0 : Date.now()), seconds } },
  });
  return known ? before : { ...before, work: { ...before.work, [docId]: earlier ?? null } };
}

/** Does what is still missing. What the presenter did by hand counts. */
function make(docId: string, move: Move) {
  const { decide, approveLine, approveOrder } = desk();
  const open = openOrder(desk(), docId);
  if (!open || open.work.approved) return;
  if (move === "approve") return void approveOrder(docId);
  for (const [lineId, change] of decisionsFor(open, move)) {
    if (change.approved) approveLine(docId, lineId);
    else decide(docId, lineId, change);
  }
}

/** Leaves the workbench showing the request, or ready for its page to open it. */
function layOut(docId: string, onItsPage: boolean, live: boolean) {
  const { docId: onBench, open, close, skip } = desk();
  if (onItsPage && (live || onBench !== docId)) open(rfqDoc(docId)!);
  // The page opens what is not on the bench yet, and that is what starts the reading.
  else if (live && onBench === docId) close();
  if (!live && desk().docId === docId && desk().stage < STAGES.length) skip();
}

/** Puts the desk the way a scene needs it, and says which page shows it. here is the page open now. */
export function setScene(
  { path, order, as }: Scene,
  before: Before,
  { here, rep }: { here: string; rep: string },
): { before: Before; path: string } {
  const person = as ?? rep;
  if (desk().personId !== person) desk().setPerson(person);
  if (!order) return { before, path };

  const { docId, moves, live = false } = order;
  const fromTheStart = live || !(docId in before.work) || isPast(desk(), docId, moves);
  const next = fromTheStart ? startOver(before, docId, live) : before;
  for (const move of moves) make(docId, move);

  const quoteId = desk().work[docId]?.quoteId;
  const there = quoteId ? path.replace("{quote}", quoteId) : path.includes("{quote}") ? `/rfq/${docId}` : path;
  layOut(docId, here === there, live);
  return { before: next, path: there };
}

/** Everything the show touched, as it was. What the presenter did to other requests stays. */
export function putBack(before: Before) {
  const state = desk();
  const { quotes, events } = withoutOurs(state, before, Object.keys(before.work));
  const work = { ...state.work };
  for (const [docId, earlier] of Object.entries(before.work)) {
    // The demo may have been reset in the meantime, and then its quote is gone.
    const quoteId = earlier?.quoteId;
    const lost = quoteId && before.quotes.includes(quoteId) && !quotes.some(({ id }) => id === quoteId);
    if (earlier && !lost) work[docId] = earlier;
    else delete work[docId];
  }
  useDesk.setState({ work, quotes, events, personId: before.personId });
  useDesk.setState({ docId: before.docId, stage: before.docId ? STAGES.length : 0, activeLineId: null });
}
