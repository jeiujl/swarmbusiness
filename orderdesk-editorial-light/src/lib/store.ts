"use client";

import { useMemo } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { DEFAULT_BRAND, PEOPLE, PERSON_BY_ID } from "@/data/company";
import { isAdded, nextAddedId, type AddedLine } from "@/lib/added-lines";
import { DEMO_BOOK, type BookIndex } from "@/lib/book";
import {
  answeredDecision,
  applyChange,
  askedException,
  kept,
  keptAsFiled,
  overlaps,
  putBack,
  type Answer,
  type Ask,
  type Before,
} from "@/lib/decisions";
import {
  assemble,
  freeQuoteId,
  headerAsRead,
  newWork,
  nextQuoteId,
  numberOf,
  readingOf,
  rememberBook,
  resultFor,
  rfqDoc,
  seedFor,
  seedQuotes,
  spend,
  unopened,
  withFloors,
  type Clock,
  type FloorOverrides,
  type OpenOrder,
  type Work,
} from "@/lib/desk";
import { asFiled } from "@/lib/filed";
import { useNow } from "@/lib/hooks";
import { acceptFixes, approveAll, buildQuote, canApprove, decided, priceBefore, recommendedFor, termsOf } from "@/lib/order";
import { changeTo, type DetailsChange } from "@/lib/order-details";
import type { Repeated } from "@/lib/repeat";
import { box, keepSame, sharedStorage } from "@/lib/saved";
import { usableDesk } from "@/lib/saved-check";
import { carried } from "@/lib/corrected";
import { checkDay } from "@/lib/session";
import { tooLong, type TooLong } from "@/lib/too-long";
import { keepTyped } from "@/lib/typed";
import { withUnsaved } from "@/lib/unsaved";
import { versionsOf } from "@/lib/versions";
import type {
  Brand,
  CategoryId,
  LineDecision,
  MarginRules,
  Person,
  Quote,
  QuoteEvent,
  QuoteEventKind,
  SourceDoc,
  StageId,
  Tier,
} from "@/lib/types";

export type { FloorOverrides, OpenOrder, Work } from "@/lib/desk";

/**
 * One store for the whole desk.
 *
 * Saved in this browser: pasted documents, the decisions people made, filed
 * quotes, margin floors, branding and inbox views. Every tab shares it: see
 * catchUp. In memory, and each tab's own: what is on the workbench right now, a
 * morning run in progress, and the catalog in use, whose changes price-list.ts
 * saves on its own. Everything else is derived in desk.ts.
 *
 * Every action on an order takes the document id first, because several orders
 * can be in progress at once.
 */

export const STAGES: { id: StageId; label: string }[] = [
  { id: "read", label: "Read" },
  { id: "match", label: "Match" },
  { id: "stock", label: "Stock" },
  { id: "substitute", label: "Substitute" },
  { id: "margin", label: "Margin" },
];

interface Bench {
  /** The document on the workbench. */
  docId: string | null;
  /** How many of the five stages have been revealed: 0 to 5. */
  stage: number;
  /** The line whose source words are lit up, by hover, focus or selection. */
  activeLineId: string | null;
}

/** A set of inbox filters someone named. */
export interface SavedView {
  id: string;
  name: string;
  /** The filters as they stand in the address bar: "rush=yes&owner=all". */
  query: string;
}

/** Several requests worked through together. They share one clock. */
export interface Run extends Clock {
  docIds: string[];
  /** The ones something was decided on since its clock last started. */
  worked: string[];
}

export interface Saved {
  /** Documents pasted or dropped in this browser, newest first. */
  docs: SourceDoc[];
  /** Keyed by document id. Seed requests have entries only once someone acts on them. */
  work: Record<string, Work>;
  quotes: Quote[];
  /** What happened to each quote after it was filed, keyed by quote id. */
  events: Record<string, QuoteEvent[]>;
  /** Every revision that a newer one has replaced, keyed by quote id: whole, as it stood until then, the oldest first. */
  earlier: Record<string, Quote[]>;
  /** Numbers that turned out to be somebody else's, and what those quotes are called now. */
  renumbered: Record<string, string>;
  /** The highest number a quote was ever given here. None is given twice, whatever became of the quote. */
  lastNumber: number;
  floors: FloorOverrides;
  brand: Brand;
  /** Who is signed in. */
  personId: string;
  /** Inbox filters saved by name. */
  views: SavedView[];
}

interface Memory {
  /** The catalog and accounts in use. An imported price file replaces the demo's. */
  book: BookIndex;
  /** The morning run in progress. */
  run: Run | null;
}

interface Actions {
  /* The workbench */

  /**
   * Puts a document on the workbench. The first time, its stages are revealed one by one. Null
   * once it is open. A new one that is too long for one order is not opened, and nothing changes.
   */
  open: (doc: SourceDoc) => TooLong | null;
  /** Puts a document in the inbox and leaves the bench as it is. Says why when it is too long for one order. */
  receive: (doc: SourceDoc) => TooLong | null;
  /** Reveals the next stage; the last one hands over to review. */
  advance: () => void;
  /** Jumps to review. */
  skip: () => void;
  /** Clears the workbench. Work in progress is kept. */
  close: () => void;
  setActiveLine: (lineId: string | null) => void;
  /**
   * Drops every choice made on a document and runs it again. A quote filed from
   * it stays on file: a customer may have it. Filing again makes its next revision.
   * Its text stays as it was put right, because that is no choice about the order.
   */
  restart: (docId: string) => void;

  /* Sorting the inbox. None of these count as work on an order. */

  /** Hands requests to another rep. */
  assign: (docIds: string[], personId: string) => void;
  /** Takes messages that are not requests out of the queue, or puts them back. */
  setAside: (docIds: string[], aside: boolean) => void;

  /* Decisions on an order */

  /**
   * Records a person's choice on one line. Set a field to undefined to take it
   * back. Changing the item drops the price that was agreed for the old one.
   */
  decide: (docId: string, lineId: string, change: LineDecision) => void;
  /** The same choice on several lines of an order, in one step. */
  decideAll: (docId: string, lineIds: string[], change: LineDecision) => void;
  /**
   * Puts a line on the order that we did not read: words we passed over (give
   * their span), or something they asked for on the phone. Returns its id, and
   * from then on it is a line like any other. decision is what is said about it
   * in the same breath.
   */
  addLine: (docId: string, line: Pick<AddedLine, "skuId" | "qty" | "words" | "span">, decision?: LineDecision) => string | null;
  /**
   * Puts items from an earlier quote on the order, for words like "same as last
   * time". lineId is the line read from those words: the new ones take its place.
   * Returns their ids.
   */
  repeatOrder: (docId: string, lineId: string, quoteId: string, items: Repeated[]) => string[];
  /** Takes such a line off again, and everything decided on it. */
  dropLine: (docId: string, lineId: string) => void;
  /** Drops every decision on one line, or puts it back to exactly what it was before. */
  resetLine: (docId: string, lineId: string, to?: LineDecision) => void;
  /** The same for several lines of an order, in one step. */
  resetLines: (docId: string, to: Record<string, LineDecision | undefined>) => void;
  /** The same for an answer given some time ago: goes by the words, because the lines may have other numbers since. */
  putBack: (docId: string, before: Before) => void;
  /** One click on one line: takes the recommended fix, if any, and signs it off. */
  approveLine: (docId: string, lineId: string) => void;
  /**
   * Puts the text of a request right and reads it again as the same order. What
   * was decided goes along with its words. Says why when it is too long for one
   * order, and nothing changes then.
   */
  correctText: (docId: string, text: string) => TooLong | null;
  /** Picks the account by hand. undefined goes back to the engine's answer. */
  setCustomer: (docId: string, customerId: string | null | undefined) => void;
  /**
   * Sets how the order goes, when, where to, their PO: whatever they said and
   * did not write. A field set to their own words again is theirs again.
   */
  setDetails: (docId: string, details: DetailsChange) => void;
  /** Asks a manager to allow a price under the floor. A manager's own ask is granted at once. */
  askException: (docId: string, lineId: string, ask: Ask) => void;
  answerException: (docId: string, lineId: string, answer: Answer) => void;

  /** Takes every fix that is open, and leaves what a manager has to answer. */
  acceptFixes: (docId: string) => void;

  /* Filing */

  /**
   * One click on the whole order: accepts every open fix, signs off every line
   * and files the quote. Returns null while a line still needs a person.
   */
  approveOrder: (docId: string) => Quote | null;
  /**
   * Files several orders at once. seconds is the time spent on them together: each
   * order takes an equal share, on top of what it had already taken by itself.
   */
  approveMany: (docIds: string[], seconds: number) => Quote[];
  /**
   * Opens an approved order for changes. The filed quote stays as it is until
   * the order is approved again, which replaces it under the same number.
   * answer is the message that asks for it. One more joins an order that is open.
   */
  revise: (docId: string, answer?: { docId: string; words: string }) => void;
  /**
   * Gives a quote another number, wherever it shows: wanted, or the first one
   * after it that this browser has not used. Returns the quote as it is now.
   */
  renumber: (quoteId: string, wanted: string) => Quote | null;
  /** Records what happened to a quote after it was filed. */
  logQuote: (quoteId: string, kind: QuoteEventKind, note?: string) => void;

  /* The morning run */

  startRun: (docIds: string[]) => void;
  /** Counts the time since the last action in the run, and says how much there is so far. */
  tickRun: () => number;
  /** Files orders from the run and starts its clock again from zero. */
  approveRun: (docIds: string[]) => Quote[];
  /** Leaves the run. The time on its clock goes to the orders it was spent on. */
  endRun: () => void;

  /* Setup */

  setFloor: (category: CategoryId, tier: Tier, floor: number) => void;
  /** Replaces every floor edit at once. */
  setFloors: (floors: FloorOverrides) => void;
  resetFloors: () => void;
  /** Adds a view, or renames or changes the one with the same id. */
  saveView: (view: SavedView) => void;
  removeView: (id: string) => void;
  setBrand: (change: Partial<Brand>) => void;
  setPerson: (personId: string) => void;
  /**
   * Swaps in another catalog. null goes back to the demo's. Orders that are not
   * filed yet are priced from it at once. price-list.ts remembers what it changed.
   */
  setBook: (book: BookIndex | null) => void;
  /** Back to a clean demo. */
  resetDemo: () => void;
}

export type DeskState = Bench & Saved & Memory & Actions;

const EMPTY_BENCH: Bench = { docId: null, stage: 0, activeLineId: null };

const EMPTY_SAVED: Saved = {
  docs: [],
  work: {},
  quotes: [],
  events: {},
  earlier: {},
  renumbered: {},
  lastNumber: 0,
  floors: {},
  brand: DEFAULT_BRAND,
  personId: PEOPLE[0].id,
  views: [],
};

/** Pasted documents kept in this browser. Past that the oldest that are done with drop off, and never one that is still open. */
const MAX_DOCS = 30;

function withDoc({ docs, work }: Pick<Saved, "docs" | "work">, doc: SourceDoc): Pick<Saved, "docs" | "work"> {
  const all = [doc, ...docs.filter(({ id }) => id !== doc.id)];
  const isDone = ({ id }: SourceDoc) => id !== doc.id && (work[id]?.approved || work[id]?.setAside);
  const over = all.length - MAX_DOCS;
  if (over <= 0) return { docs: all, work };
  const gone = new Set(all.filter(isDone).slice(-over).map(({ id }) => id));
  return {
    docs: all.filter(({ id }) => !gone.has(id)),
    work: Object.fromEntries(Object.entries(work).filter(([id]) => !gone.has(id))),
  };
}

export const personOf = (state: Pick<Saved, "personId">): Person =>
  PERSON_BY_ID[state.personId] ?? PEOPLE[0];

export const docOf = (state: Pick<Saved, "docs">, docId: string): SourceDoc | null =>
  state.docs.find((doc) => doc.id === docId) ?? rfqDoc(docId);

/** Work on a document, from this browser or from the seeds. Null when nobody has opened it. */
export const workOf = (state: Pick<Saved, "work">, docId: string): Work | null =>
  state.work[docId] ?? seedFor(docId)?.work ?? null;

/** What a manager sees on one line of an order. */
const termsOn = (open: OpenOrder | null, lineId: string) => {
  const line = open?.order.lines.find(({ id }) => id === lineId);
  return line && termsOf(line, open!.ctx);
};

/** The parts of the desk an order is worked out from. */
export type OrderInputs = Pick<DeskState, "docs" | "work" | "floors" | "book" | "quotes">;

/**
 * Any document as an order, opened or not. Returns the same object until
 * something about that order changes. An approved one shows what is on its quote.
 * Browser only: call it from event handlers, effects, or behind useNow.
 */
export function openOrder(state: OrderInputs, docId: string): OpenOrder | null {
  const doc = docOf(state, docId);
  if (!doc) return null;
  const work = workOf(state, docId) ?? unopened(state.book);
  const open = assemble(doc, work, state.floors, state.book);
  return work.approved ? asFiled(open, filedFrom(state, docId, work.quoteId)) : open;
}

/** What the next new quote will be called. */
export const nextNumber = ({ quotes, renumbered, lastNumber }: Pick<Saved, "quotes" | "renumbered" | "lastNumber">): string =>
  nextQuoteId(lastNumber, [...quotes.map(({ id }) => id), ...Object.keys(renumbered)]);

/** The quote an order was filed as. Seeds nobody has touched have theirs on the side. */
const filedFrom = ({ quotes }: Pick<Saved, "quotes">, docId: string, quoteId: string | null): Quote | null => {
  const seeded = seedFor(docId)?.quote;
  return quotes.find(({ id }) => id === quoteId) ?? (seeded?.id === quoteId ? seeded : null) ?? null;
};

/* ------------------------------------------------------------------ */
/* What every tab shares                                               */
/* ------------------------------------------------------------------ */

const KEY = "orderdesk-pro";

const savedPart = ({ docs, work, quotes, events, earlier, renumbered, lastNumber, floors, brand, personId, views }: Saved): Saved => ({
  docs,
  work,
  quotes,
  events,
  earlier,
  renumbered,
  lastNumber,
  floors,
  brand,
  personId,
  views,
});

const shared = sharedStorage<Saved>(KEY);

/** Who is signed in is each tab's own, also after a reload: nobody turns into someone else mid-order. */
const signedIn = box("sessionStorage", true);
const PERSON_KEY = `${KEY}-person`;
let isOpen = false;
/** What was saved when this tab last looked. */
let seen: Saved | null = null;

/**
 * Takes over what is saved. Whatever is the same stays the same object, what
 * this tab had no room to save stays as well, and so does the document it has
 * open when another tab has dropped it. It writes nothing: by the time this tab
 * knows of a change there may be a newer one.
 */
function takeOver(saved: unknown, now: DeskState): DeskState {
  const desk = usableDesk(saved);
  const here = isOpen ? now.personId : signedIn.get(PERSON_KEY);
  const personId = here && here in PERSON_BY_ID ? here : desk.personId;
  const mine = savedPart(now);
  const before = shared.unsaved();
  const theirs = { ...desk, personId };
  const held = keepSame(mine, before ? withUnsaved(before, mine, theirs) : theirs);
  seen = keepSame(held, theirs);
  const next = { ...now, ...held };
  const open = next.docId && !next.docs.some(({ id }) => id === next.docId) ? now.docs.find(({ id }) => id === next.docId) : null;
  if (!open) return next;
  const work = now.work[open.id];
  return {
    ...next,
    docs: [open, ...next.docs],
    work: work && !work.approved && !next.work[open.id] ? { ...next.work, [open.id]: work } : next.work,
  };
}

/**
 * Reads the saved desk again when another tab has changed it. It runs before
 * every action, so nothing is decided, numbered or saved from an old copy.
 */
export function catchUp() {
  if (!shared.isBehind()) return;
  const isAhead = shared.unsaved() !== null;
  void useDesk.persist.rehydrate();
  shared.settle(savedPart(useDesk.getState()), isAhead ? seen : null);
  // Whoever saved something may have made room for what this tab still holds.
  if (isAhead) useDesk.setState({});
}

/** The desk behind the copy this tab plays on, and what of it was saved. Null after a reload, and then it is read again. */
let own: { desk: Saved; saved: Saved | null } | null = null;

/** From here on this tab works on a copy that nobody else sees and that goes with the tab. For a show. */
export function playOnCopy() {
  if (shared.isCopy()) return;
  catchUp();
  own = { desk: savedPart(useDesk.getState()), saved: shared.unsaved() };
  shared.copy(own.desk);
}

export const isOnCopy = shared.isCopy;

/** Ends that, and gives the tab the real desk again with whatever other tabs did to it meanwhile. */
export function backToOwn() {
  if (!shared.isCopy()) return;
  const { desk, saved } = own ?? { desk: EMPTY_SAVED, saved: null };
  own = null;
  shared.dropCopy();
  // Putting it back writes nothing over what others have saved since.
  shared.settle(desk);
  useDesk.setState(desk);
  shared.settle(desk, saved);
  catchUp();
}

export const useDesk = create<DeskState>()(
  persist(
    (write, read) => {
      const get = () => {
        catchUp();
        return read();
      };
      const set = (next: Partial<DeskState>) => {
        catchUp();
        write(next);
      };

      /** Applies a change to one order's work, unless it is already filed. Decisions are kept with the words they are about. */
      const change = (docId: string, update: (open: OpenOrder) => (Partial<Work> & { behind?: LineDecision[] }) | null) => {
        const { run, work: all, ...state } = get();
        const open = openOrder({ ...state, work: all }, docId);
        if (!open || open.work.approved) return;
        const next = update(open);
        if (!next) return;
        const { work } = open;
        const { behind = open.behind ?? [], decisions = work.decisions, ...others } = next;
        const inRun = run?.docIds.includes(docId);
        set({
          ...(inRun
            ? { run: { ...run!, ...spend(run!), worked: [...new Set([...run!.worked, docId])] } }
            : {}),
          work: {
            ...all,
            [docId]: {
              ...work,
              ...(inRun ? { activeAt: Date.now() } : spend(work)),
              touches: work.touches + 1,
              ...others,
              decisions: kept({ decisions, behind }, readingOf(open)),
            },
          },
        });
      };

      /** Changes several entries in the inbox without starting the clock on any of them. */
      const sort = (docIds: string[], update: Partial<Work>) => {
        const { work, book } = get();
        const next = { ...work };
        for (const id of docIds) {
          next[id] = { ...(workOf({ work }, id) ?? unopened(book)), ...update };
        }
        set({ work: next });
      };

      const decideAll = (docId: string, lineIds: string[], line: LineDecision) =>
        change(docId, ({ result, ctx, work: { decisions } }) => {
          const read = new Map(result.lines.map((one) => [one.id, one]));
          const next = lineIds.map((id): [string, LineDecision] => [
            id,
            read.has(id) ? decided(read.get(id)!, decisions[id], line, ctx.book) : applyChange(decisions[id], line),
          ]);
          return { decisions: { ...decisions, ...Object.fromEntries(next) } };
        });
      const decideLine = (docId: string, lineId: string, line: LineDecision) => decideAll(docId, [lineId], line);

      const resetLines = (docId: string, to: Record<string, LineDecision | undefined>) =>
        change(docId, ({ work }) => {
          const decisions = { ...work.decisions };
          for (const [lineId, before] of Object.entries(to)) {
            if (before) decisions[lineId] = before;
            // On an order that was filed before, a line without an entry is one that was not on the quote.
            else if (work.quoteId) decisions[lineId] = {};
            else delete decisions[lineId];
          }
          return { decisions };
        });

      /**
       * An order filed as a quote, and the desk with it on file. Saves nothing.
       * share is this order's part of time spent on several at once.
       */
      const filing = (state: DeskState, docId: string, share?: number): { quote: Quote; state: DeskState } | null => {
        const open = openOrder(state, docId);
        if (!open || open.work.approved) return null;
        if (!canApprove(open.readiness)) return null;

        const { doc, result, work, ctx } = open;
        const signed = approveAll(result, work.decisions, ctx);
        const approvedAt = new Date();
        const replaced = quoteOnFile(state, work.quoteId);
        const clock = spend(work, approvedAt.getTime());
        const seconds = share === undefined ? clock.seconds : work.seconds + share;
        const built = buildQuote(result, signed, ctx, {
          id: replaced?.id ?? nextNumber(state),
          revision: (replaced?.revision ?? 0) + 1,
          doc,
          approvedAt,
          by: personOf(state).name,
          seconds: Math.round(seconds),
          touches: work.touches + 1,
          history: replaced?.events,
        });
        const quote = replaced?.formerIds ? { ...built, formerIds: replaced.formerIds } : built;
        const events = { ...state.events };
        delete events[quote.id]; // Folded into the quote's own history above.
        return {
          quote,
          state: {
            ...state,
            quotes: [quote, ...state.quotes.filter((q) => q.id !== quote.id)],
            events,
            earlier: replaced ? { ...state.earlier, [quote.id]: versionsOnFile(state, replaced) } : state.earlier,
            lastNumber: Math.max(state.lastNumber, numberOf(quote.id)),
            work: {
              ...state.work,
              [docId]: {
                ...work,
                decisions: keptAsFiled(signed, readingOf(open), doc.text.length),
                seconds,
                activeAt: clock.activeAt,
                touches: work.touches + 1,
                quoteId: quote.id,
                approved: true,
                answers: undefined,
                floors: state.floors,
                bookVersion: state.book.version,
              },
            },
          },
        };
      };

      /** Saved in one go, so another tab sees all of them or none. */
      const file = (docIds: string[], share?: number): Quote[] => {
        checkDay();
        const quotes: Quote[] = [];
        let state = get();
        for (const docId of docIds) {
          const filed = filing(state, docId, share);
          if (!filed) continue;
          quotes.push(filed.quote);
          state = filed.state;
        }
        if (quotes.length > 0) set(savedPart(state));
        return quotes;
      };

      return {
        ...EMPTY_BENCH,
        ...EMPTY_SAVED,
        book: DEMO_BOOK,
        run: null,

        open: (doc) => {
          checkDay();
          const { book, ...state } = get();
          const isNew = doc.origin !== "rfq" && !state.docs.some(({ id }) => id === doc.id);
          const refused = isNew ? tooLong(resultFor(doc, undefined, book, withFloors(state.floors)).lines.length) : null;
          if (refused) return refused;
          const { docs, work } = doc.origin === "rfq" ? state : withDoc(state, doc);
          const known = workOf({ work }, doc.id) ?? newWork(book, 0);
          set({
            docId: doc.id,
            activeLineId: null,
            stage: known.activeAt > 0 ? STAGES.length : 0,
            docs,
            // The clock starts, or picks up again, without counting the time away.
            work: known.approved
              ? work
              : { ...work, [doc.id]: { ...known, ...(isNew && { owner: state.personId }), activeAt: Date.now() } },
          });
          return null;
        },

        receive: (doc) => {
          checkDay();
          const { book, ...state } = get();
          const refused = tooLong(resultFor(doc, undefined, book, withFloors(state.floors)).lines.length);
          if (refused) return refused;
          const { docs, work } = withDoc(state, doc);
          set({ docs, work: { ...work, [doc.id]: { ...newWork(book, 0), owner: state.personId } } });
          return null;
        },

        advance: () => write({ stage: Math.min(STAGES.length, read().stage + 1) }),
        skip: () => write({ stage: STAGES.length }),
        close: () => write(EMPTY_BENCH),

        setActiveLine: (activeLineId) => {
          if (read().activeLineId !== activeLineId) write({ activeLineId });
        },

        restart: (docId) => {
          const { work, book, docId: onBench } = get();
          const { owner, text, quoteId = null, approved, answers } = workOf({ work }, docId) ?? {};
          if (approved) return;
          set({
            work: { ...work, [docId]: { ...newWork(book), owner, quoteId, ...(text !== undefined && { text }), ...(answers && { answers }) } },
            ...(onBench === docId ? { stage: 0, activeLineId: null } : {}),
          });
        },

        assign: (docIds, owner) => sort(docIds, { owner }),
        setAside: (docIds, setAside) => sort(docIds, { setAside }),

        decide: decideLine,
        decideAll,

        addLine: (docId, line, decision) => {
          let id: string | null = null;
          const { name } = personOf(get());
          change(docId, ({ result, work: { added = [], decisions } }) => {
            id = nextAddedId(added);
            const { span } = line;
            const wasUnread = span && !result.lines.some((read) => !isAdded(read) && overlaps(read.source, span));
            return {
              added: [...added, { ...line, id, by: name, ...(wasUnread && { wasUnread }) }],
              ...(decision && { decisions: { ...decisions, [id]: decision } }),
            };
          });
          return id;
        },

        repeatOrder: (docId, lineId, quoteId, items) => {
          const ids: string[] = [];
          const { name } = personOf(get());
          change(docId, ({ result, work: { added = [], decisions } }) => {
            const words = result.lines.find(({ id }) => id === lineId)?.source;
            if (!words || items.length === 0) return null;
            const span = { start: words.start, end: words.end };
            const all = [...added];
            for (const { skuId, qty } of items) {
              const id = nextAddedId(all);
              ids.push(id);
              all.push({ id, skuId, qty, span, by: name, from: quoteId });
            }
            const answered = applyChange(decisions[lineId], { removed: true, approved: undefined });
            return { added: all, decisions: { ...decisions, [lineId]: answered } };
          });
          return ids;
        },

        dropLine: (docId, lineId) =>
          change(docId, ({ work: { added = [], decisions } }) => {
            const rest = { ...decisions };
            delete rest[lineId];
            return { added: added.filter(({ id }) => id !== lineId), decisions: rest };
          }),

        resetLine: (docId, lineId, to) => resetLines(docId, { [lineId]: to }),
        resetLines,
        putBack: (docId, before) =>
          change(docId, (open) => putBack({ decisions: open.work.decisions, behind: open.behind ?? [] }, before, readingOf(open))),

        approveLine: (docId, lineId) =>
          change(docId, ({ order, result, work, ctx }) => {
            const line = result.lines.find((l) => l.id === lineId);
            // A line they took back is put back or left off, and never signed.
            if (!line || order.lines.find(({ id }) => id === lineId)?.leftOff) return null;
            const decision = recommendedFor(result, work.decisions, lineId, ctx);
            return { decisions: { ...work.decisions, [lineId]: { ...decision, approved: true } } };
          }),

        acceptFixes: (docId) =>
          change(docId, ({ result, work, ctx }) => ({ decisions: acceptFixes(result, work.decisions, ctx) })),

        correctText: (docId, text) => {
          keepTyped();
          const { book, ...state } = get();
          const open = openOrder({ ...state, book }, docId);
          if (!open || open.work.approved || text === open.doc.text) return null;
          const { doc, work, ctx, behind = [], again } = open;
          const result = resultFor({ ...doc, text }, work.customerId, book, ctx.rules);
          const refused = tooLong(result.lines.length);
          if (refused) return refused;
          const customerId = work.customerId === undefined ? result.header.customerId : work.customerId;
          const now = { lines: result.lines, book, customerId, added: work.added };
          const { decisions, added, behind: left } = carried({ ...work, behind, asksAgain: again !== undefined }, doc.text, text, now);
          change(docId, () => ({ decisions, behind: left, ...(added && { added }), text: text === docOf(state, docId)!.text ? undefined : text }));
          return null;
        },

        setCustomer: (docId, customerId) => {
          keepTyped();
          change(docId, () => ({ customerId }));
        },

        setDetails: (docId, wanted) => {
          const { name } = personOf(get());
          change(docId, (open) => {
            const details = changeTo(headerAsRead(open), { ...open.work.details, ...wanted });
            return { details, detailsBy: details && name };
          });
        },

        askException: (docId, lineId, ask) => {
          const state = get();
          const open = openOrder(state, docId);
          const line = open?.order.lines.find(({ id }) => id === lineId);
          const was = line && priceBefore(line, open!.work.decisions[lineId]?.exception);
          const exception = askedException(personOf(state), ask, new Date().toISOString(), termsOn(open, lineId), was);
          decideLine(docId, lineId, { price: ask.price, exception });
        },

        answerException: (docId, lineId, answer) => {
          const { name } = personOf(get());
          change(docId, (open) => {
            const { decisions, seconds, activeAt } = open.work;
            const decision = decisions[lineId];
            if (!decision?.exception) return null;
            const { exception } = decision;
            const at = new Date().toISOString();
            return {
              decisions: {
                ...decisions,
                [lineId]: answeredDecision({ ...decision, exception }, answer, name, at, termsOn(open, lineId)),
              },
              // The wait for a manager is not time anyone spent on the order.
              seconds,
              activeAt,
            };
          });
        },

        approveOrder: (docId) => file([docId])[0] ?? null,

        approveMany: (docIds, seconds) => file(docIds, seconds / docIds.length),

        revise: (docId, answer) => {
          const state = get();
          const work = workOf(state, docId);
          if (!work || (!work.approved && !answer)) return;
          const answers = answer && [...(work.answers ?? []).filter((one) => one.docId !== answer.docId), answer];
          const opened = work.approved ? { approved: false, floors: undefined, activeAt: Date.now() } : {};
          set({ work: { ...state.work, [docId]: { ...work, ...opened, ...(answers && { answers }) } } });
        },

        startRun: (docIds) => {
          get().endRun();
          set({ run: { docIds, worked: [], seconds: 0, activeAt: Date.now() } });
        },
        tickRun: () => {
          const { run } = get();
          if (!run) return 0;
          const clock = spend(run);
          set({ run: { ...run, ...clock } });
          return clock.seconds;
        },
        approveRun: (docIds) => {
          const quotes = get().approveMany(docIds, get().tickRun());
          const { run } = get();
          if (run && quotes.length > 0) set({ run: { ...run, seconds: 0, worked: [] } });
          return quotes;
        },
        endRun: () => {
          const { run, work } = get();
          if (!run) return;
          const next = { ...work };
          const open = run.worked.filter((id) => work[id] && !work[id].approved);
          const share = spend(run).seconds / open.length;
          for (const id of open) next[id] = { ...work[id], seconds: work[id].seconds + share };
          set({ run: null, work: next });
        },

        renumber: (quoteId, wanted) => {
          const state = get();
          const quote = [...state.quotes, ...seedQuotes()].find((q) => q.id === quoteId);
          if (!quote) return null;
          const used = [...allQuotes(state).map((q) => q.id), ...Object.keys(state.renumbered)];
          const id = freeQuoteId(wanted, used);
          const now = (known: string) => (known === quoteId ? id : known);
          // A quote that was here when the demo opened gets an entry of its own from now on.
          const seeded = quote.rfqId ? seedFor(quote.rfqId)?.work : null;
          const work = seeded ? { [quote.rfqId!]: seeded, ...state.work } : state.work;
          const { [quoteId]: happened, ...events } = state.events;
          const { [quoteId]: before, ...earlier } = state.earlier;
          set({
            // Paper the customer has keeps the number that is printed on it.
            earlier: before ? { ...earlier, [id]: before } : earlier,
            lastNumber: Math.max(state.lastNumber, numberOf(id)),
            quotes: [
              { ...quote, id, formerIds: [...(quote.formerIds ?? []), quoteId] },
              ...state.quotes.filter((q) => q !== quote),
            ],
            events: happened ? { ...events, [id]: happened } : events,
            renumbered: {
              ...Object.fromEntries(Object.entries(state.renumbered).map(([old, known]) => [old, now(known)])),
              [quoteId]: id,
            },
            work: Object.fromEntries(
              Object.entries(work).map(([docId, one]) => [
                docId,
                {
                  ...one,
                  quoteId: one.quoteId && now(one.quoteId),
                  ...(one.added && {
                    added: one.added.map((line) => (line.from ? { ...line, from: now(line.from) } : line)),
                  }),
                },
              ]),
            ),
          });
          return quoteOnFile(get(), id);
        },

        logQuote: (quoteId, kind, note) => {
          const { events } = get();
          const event: QuoteEvent = {
            kind,
            at: new Date().toISOString(),
            by: personOf(get()).name,
            note,
          };
          set({ events: { ...events, [quoteId]: [...(events[quoteId] ?? []), event] } });
        },

        setFloor: (category, tier, floor) => {
          const { floors } = get();
          set({ floors: { ...floors, [category]: { ...floors[category], [tier]: floor } } });
        },
        setFloors: (floors) => set({ floors }),
        resetFloors: () => set({ floors: {} }),
        saveView: (view) => {
          const { views } = get();
          const known = views.some((v) => v.id === view.id);
          set({ views: known ? views.map((v) => (v.id === view.id ? view : v)) : [...views, view] });
        },
        removeView: (id) => set({ views: get().views.filter((v) => v.id !== id) }),
        setBrand: (brand) => set({ brand: { ...get().brand, ...brand } }),
        setPerson: (personId) => set({ personId }),
        setBook: (book) => {
          // What is being typed belongs to a line as it is counted now.
          keepTyped();
          if (book) rememberBook(book);
          set({ book: book ?? DEMO_BOOK });
        },
        resetDemo: () => {
          // A show plays on a copy. What is lost for good is the desk behind it too.
          if (shared.isCopy()) {
            own = { desk: EMPTY_SAVED, saved: null };
            shared.forget();
          }
          set({ ...EMPTY_BENCH, ...EMPTY_SAVED, book: DEMO_BOOK, run: null });
        },
      };
    },
    {
      name: KEY,
      version: 1,
      storage: shared.storage,
      partialize: (state) => savedPart(state),
      // Every field is checked as it is read, so what an older version saved needs nothing done to it first.
      migrate: (saved) => saved as Saved,
      merge: takeOver,
    },
  ),
);

/** Answers from before their terms were kept get them from the line as it stands. */
function writeTerms() {
  const state = useDesk.getState();
  const work = { ...state.work };
  for (const [docId, own] of Object.entries(work)) {
    const bare = Object.entries(own.decisions).filter(([, { exception }]) => exception && exception.status !== "waiting" && !exception.terms);
    if (bare.length === 0) continue;
    const open = openOrder(state, docId);
    const decisions = { ...own.decisions };
    for (const [key, decision] of bare) {
      // The number it is saved under may be another line's by now.
      const lineId = Object.entries(open?.work.decisions ?? {}).find(([, { exception }]) => exception === decision.exception)?.[0];
      if (lineId) decisions[key] = { ...decision, exception: { ...decision.exception!, terms: termsOn(open, lineId) } };
    }
    work[docId] = { ...own, decisions };
  }
  if (Object.keys(work).some((docId) => work[docId] !== state.work[docId])) useDesk.setState({ work });
}

if (typeof window !== "undefined") {
  isOpen = true;
  shared.settle(savedPart(useDesk.getState()));
  signedIn.set(PERSON_KEY, useDesk.getState().personId);
  useDesk.subscribe(({ personId }, before) => {
    if (personId !== before.personId) signedIn.set(PERSON_KEY, personId);
  });
  writeTerms();
  window.addEventListener("storage", ({ key }) => {
    if (key === KEY) catchUp();
  });
  // A tab in the background may have been asleep when the others saved.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") catchUp();
  });
}

/**
 * Runs a change to some orders and returns how to take it back, for the Undo on
 * a toast. An order that someone has worked on since is left as it is.
 */
export function undoable(docIds: string[], change: () => void): () => void {
  catchUp();
  const before = useDesk.getState().work;
  change();
  const after = useDesk.getState().work;
  return () => {
    catchUp();
    const work = { ...useDesk.getState().work };
    for (const id of docIds) {
      if (work[id] !== after[id]) continue;
      if (before[id]) work[id] = before[id];
      else delete work[id];
    }
    useDesk.setState({ work });
  };
}

/* ------------------------------------------------------------------ */
/* Reading the desk                                                    */
/* ------------------------------------------------------------------ */

const withEvents = (quote: Quote, events: Saved["events"]): Quote =>
  events[quote.id] ? { ...quote, events: [...quote.events, ...events[quote.id]] } : quote;

type OnFile = Pick<Saved, "quotes" | "events" | "renumbered">;

/** Filed quotes win over seeds with the same number, because they are revisions of them. */
export function allQuotes(state: OnFile): Quote[] {
  const filed = new Set([...state.quotes.map((q) => q.id), ...Object.keys(state.renumbered)]);
  return [...state.quotes, ...seedQuotes().filter((q) => !filed.has(q.id))]
    .map((q) => withEvents(q, state.events))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function quoteOnFile(state: OnFile, id: string | null): Quote | null {
  return (id ? allQuotes(state).find((q) => q.id === id) : null) ?? null;
}

/**
 * Every version of a quote, the oldest first. The first one of a quote that was here when
 * the demo opened can be worked out again. Any other that was not kept is not there.
 */
export function versionsOnFile({ earlier }: Pick<Saved, "earlier">, quote: Quote): Quote[] {
  const kept = earlier[quote.id] ?? [];
  const seed = quote.revision > 1 && quote.rfqId ? seedFor(quote.rfqId)?.quote : null;
  const isFirst = seed && [quote.id, ...(quote.formerIds ?? [])].includes(seed.id) && !kept.some(({ revision }) => revision === 1);
  return versionsOf(quote, isFirst ? [seed, ...kept] : kept);
}

/** Default rules with this browser's floor edits applied. */
export const useRules = (): MarginRules => withFloors(useDesk((s) => s.floors));

export const useBook = (): BookIndex => useDesk((s) => s.book);

/** The person signed in. */
export const useMe = (): Person => personOf({ personId: useDesk((s) => s.personId) });

/** One document as an order with every decision applied. Defaults to the one on the workbench. */
export function useOrder(docId?: string): OpenOrder | null {
  const onBench = useDesk((s) => s.docId);
  const docs = useDesk((s) => s.docs);
  const work = useDesk((s) => s.work);
  const floors = useDesk((s) => s.floors);
  const book = useDesk((s) => s.book);
  const quotes = useDesk((s) => s.quotes);
  const now = useNow();
  const id = docId ?? onBench;
  return useMemo(
    () => (id && now ? openOrder({ docs, work, floors, book, quotes }, id) : null),
    [id, now, docs, work, floors, book, quotes],
  );
}

/** Every quote on file, newest first. Empty until hydrated. */
export function useQuotes(): Quote[] {
  const quotes = useDesk((s) => s.quotes);
  const events = useDesk((s) => s.events);
  const renumbered = useDesk((s) => s.renumbered);
  const now = useNow();
  return useMemo(
    () => (now ? allQuotes({ quotes, events, renumbered }) : []),
    [quotes, events, renumbered, now],
  );
}

/** Every version of a quote there is, the oldest first and the one that counts last. */
export function useVersions(quote: Quote): Quote[] {
  const earlier = useDesk((s) => s.earlier);
  return useMemo(() => versionsOnFile({ earlier }, quote), [earlier, quote]);
}

/** One quote, by its number or by one it had before. */
export function useQuote(id: string | null | undefined): Quote | null {
  const current = useDesk((s) => (id ? (s.renumbered[id] ?? id) : null));
  return useQuotes().find((q) => q.id === current) ?? null;
}
