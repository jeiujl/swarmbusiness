"use client";

import { useMemo } from "react";
import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import { DEFAULT_BRAND, PEOPLE, PERSON_BY_ID } from "@/data/company";
import { DEMO_BOOK, type BookIndex } from "@/lib/book";
import {
  assemble,
  newWork,
  nextQuoteId,
  rememberBook,
  rfqDoc,
  seedFor,
  seedQuotes,
  spend,
  withFloors,
  type FloorOverrides,
  type OpenOrder,
  type Work,
} from "@/lib/desk";
import { useNow } from "@/lib/hooks";
import { approveAll, buildQuote, recommendedDecision } from "@/lib/order";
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
 * quotes, margin floors and branding. In memory: what is on the workbench right
 * now, and the catalog in use. Everything else is derived in desk.ts.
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

/**
 * idle: the workbench is empty. running: stages are being revealed. review: a
 * person is deciding. approved: a quote is filed and the order is read-only.
 */
export type Phase = "idle" | "running" | "review" | "approved";

interface Bench {
  /** The document on the workbench. */
  docId: string | null;
  /** How many of the five stages have been revealed: 0 to 5. */
  stage: number;
  /** The line whose source words are lit up, by hover, focus or selection. */
  activeLineId: string | null;
}

interface Saved {
  /** Documents pasted or dropped in this browser, newest first. */
  docs: SourceDoc[];
  /** Keyed by document id. Seed requests have entries only once someone acts on them. */
  work: Record<string, Work>;
  quotes: Quote[];
  /** What happened to each quote after it was filed, keyed by quote id. */
  events: Record<string, QuoteEvent[]>;
  floors: FloorOverrides;
  brand: Brand;
  /** Who is signed in. */
  personId: string;
}

interface Memory {
  /** The catalog and accounts in use. An imported price file replaces the demo's. */
  book: BookIndex;
}

interface Actions {
  /* The workbench */

  /** Puts a document on the workbench. The first time, its stages are revealed one by one. */
  open: (doc: SourceDoc) => void;
  /** Reveals the next stage; the last one hands over to review. */
  advance: () => void;
  /** Jumps to review. */
  skip: () => void;
  /** Clears the workbench. Work in progress is kept. */
  close: () => void;
  setActiveLine: (lineId: string | null) => void;
  /** Forgets everything done with a document, including a quote filed from it here, and runs it again. */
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
  /** Drops every decision on one line. */
  resetLine: (docId: string, lineId: string) => void;
  /** One click on one line: takes the recommended fix, if any, and signs it off. */
  approveLine: (docId: string, lineId: string) => void;
  /** Picks the account by hand. undefined goes back to the engine's answer. */
  setCustomer: (docId: string, customerId: string | null | undefined) => void;
  /** Asks a manager to allow a price under the floor. A manager's own ask is granted at once. */
  askException: (docId: string, lineId: string, ask: { price: number; reason: string }) => void;
  answerException: (
    docId: string,
    lineId: string,
    answer: { approved: boolean; granted?: number; note?: string },
  ) => void;

  /* Filing */

  /**
   * One click on the whole order: accepts every open fix, signs off every line
   * and files the quote. Returns null while a line still needs a person.
   */
  approveOrder: (docId: string) => Quote | null;
  /** Files several orders at once, sharing out the time the person spent on them. */
  approveMany: (docIds: string[], seconds: number) => Quote[];
  /**
   * Opens an approved order for changes. The filed quote stays as it is until
   * the order is approved again, which replaces it under the same number.
   */
  revise: (docId: string) => void;
  /** Records what happened to a quote after it was filed. */
  logQuote: (quoteId: string, kind: QuoteEventKind, note?: string) => void;

  /* Setup */

  setFloor: (category: CategoryId, tier: Tier, floor: number) => void;
  resetFloors: () => void;
  setBrand: (change: Partial<Brand>) => void;
  setPerson: (personId: string) => void;
  /** Swaps in another catalog. null goes back to the demo's. Not saved: it lasts until the tab closes. */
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
  floors: {},
  brand: DEFAULT_BRAND,
  personId: PEOPLE[0].id,
};

/** Decisions that only make sense for the item they were made about. */
const FOR_ONE_ITEM: LineDecision = {
  price: undefined,
  exception: undefined,
  acceptShort: undefined,
  approved: undefined,
};

/** Pasted documents kept in this browser. Older ones drop off. */
const MAX_DOCS = 30;

const personOf = (state: Pick<Saved, "personId">): Person =>
  PERSON_BY_ID[state.personId] ?? PEOPLE[0];

export const docOf = (state: Pick<Saved, "docs">, docId: string): SourceDoc | null =>
  state.docs.find((doc) => doc.id === docId) ?? rfqDoc(docId);

/** Work on a document, from this browser or from the seeds. Null when nobody has opened it. */
export const workOf = (state: Pick<Saved, "work">, docId: string): Work | null =>
  state.work[docId] ?? seedFor(docId)?.work ?? null;

/**
 * Any document as an order, opened or not. Browser only: call it from event
 * handlers, effects, or behind useNow.
 */
export function openOrder(
  state: Pick<DeskState, "docs" | "work" | "floors" | "book">,
  docId: string,
): OpenOrder | null {
  const doc = docOf(state, docId);
  if (!doc) return null;
  return assemble(doc, workOf(state, docId) ?? newWork(state.book, 0), state.floors, state.book);
}

/** Pages are prerendered in Node, where there is no localStorage to speak of. */
const nowhere: StateStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };

function thisBrowser(): StateStorage {
  if (typeof window === "undefined") return nowhere;
  // Reading this throws when storage is blocked; persist then works from memory.
  const { localStorage } = window;
  return {
    getItem: (key) => localStorage.getItem(key),
    removeItem: (key) => localStorage.removeItem(key),
    setItem: (key, value) => {
      try {
        localStorage.setItem(key, value);
      } catch {
        // Storage is full. The session carries on; it just will not be remembered.
      }
    },
  };
}

export const useDesk = create<DeskState>()(
  persist(
    (set, get) => {
      /** Applies a change to one order's work, unless it is already filed. */
      const change = (docId: string, update: (open: OpenOrder) => Partial<Work> | null) => {
        const open = openOrder(get(), docId);
        if (!open || open.work.approved) return;
        const next = update(open);
        if (!next) return;
        const { work } = open;
        set({
          work: {
            ...get().work,
            [docId]: { ...work, ...spend(work), touches: work.touches + 1, ...next },
          },
        });
      };

      /** Changes several entries in the inbox without starting the clock on any of them. */
      const sort = (docIds: string[], update: Partial<Work>) => {
        const { work, book } = get();
        const next = { ...work };
        for (const id of docIds) {
          next[id] = { ...(workOf({ work }, id) ?? newWork(book, 0)), ...update };
        }
        set({ work: next });
      };

      const decideLine = (docId: string, lineId: string, line: LineDecision) =>
        change(docId, ({ work }) => {
          const before = work.decisions[lineId];
          const anotherItem = "skuId" in line || "sourced" in line;
          const kept = anotherItem ? { ...before, ...FOR_ONE_ITEM } : before;
          return { decisions: { ...work.decisions, [lineId]: { ...kept, ...line } } };
        });

      const file = (docId: string, spent?: number): Quote | null => {
        const state = get();
        const open = openOrder(state, docId);
        if (!open || open.work.approved) return null;
        if (open.readiness.kind !== "ready" && open.readiness.kind !== "fixes") return null;

        const { doc, result, work, ctx } = open;
        const signed = approveAll(result, work.decisions, ctx);
        const approvedAt = new Date();
        const earlier = quoteOnFile(state, work.quoteId);
        const { seconds, activeAt } = spend(work, approvedAt.getTime());
        const quote = buildQuote(result, signed, ctx, {
          id: earlier?.id ?? nextQuoteId(state.quotes),
          revision: (earlier?.revision ?? 0) + 1,
          doc,
          approvedAt,
          by: personOf(state).name,
          seconds: Math.round(spent ?? seconds),
          touches: work.touches + 1,
          history: earlier?.events,
        });
        const events = { ...state.events };
        delete events[quote.id]; // Folded into the quote's own history above.
        set({
          quotes: [quote, ...state.quotes.filter((q) => q.id !== quote.id)],
          events,
          work: {
            ...state.work,
            [docId]: {
              ...work,
              decisions: signed,
              seconds: spent ?? seconds,
              activeAt,
              touches: work.touches + 1,
              quoteId: quote.id,
              approved: true,
              floors: state.floors,
            },
          },
        });
        return quote;
      };

      return {
        ...EMPTY_BENCH,
        ...EMPTY_SAVED,
        book: DEMO_BOOK,

        open: (doc) => {
          const { docs, work, book } = get();
          const known = workOf({ work }, doc.id) ?? newWork(book, 0);
          const seen = known.activeAt > 0;
          set({
            docId: doc.id,
            activeLineId: null,
            stage: seen ? STAGES.length : 0,
            docs:
              doc.origin === "rfq"
                ? docs
                : [doc, ...docs.filter((d) => d.id !== doc.id)].slice(0, MAX_DOCS),
            // The clock starts, or picks up again, without counting the time away.
            work: known.approved ? work : { ...work, [doc.id]: { ...known, activeAt: Date.now() } },
          });
        },

        advance: () => set({ stage: Math.min(STAGES.length, get().stage + 1) }),
        skip: () => set({ stage: STAGES.length }),
        close: () => set(EMPTY_BENCH),

        setActiveLine: (activeLineId) => {
          if (get().activeLineId !== activeLineId) set({ activeLineId });
        },

        restart: (docId) => {
          const { work, quotes, book, docId: onBench } = get();
          const filed = work[docId]?.quoteId;
          set({
            work: { ...work, [docId]: newWork(book) },
            quotes: quotes.filter((q) => q.id !== filed),
            ...(onBench === docId ? { stage: 0, activeLineId: null } : {}),
          });
        },

        assign: (docIds, owner) => sort(docIds, { owner }),
        setAside: (docIds, setAside) => sort(docIds, { setAside }),

        decide: decideLine,

        resetLine: (docId, lineId) =>
          change(docId, ({ work }) => {
            const decisions = { ...work.decisions };
            delete decisions[lineId];
            return { decisions };
          }),

        approveLine: (docId, lineId) =>
          change(docId, ({ result, work, ctx }) => {
            const line = result.lines.find((l) => l.id === lineId);
            if (!line) return null;
            const decision = recommendedDecision(line, work.decisions[lineId], ctx);
            return { decisions: { ...work.decisions, [lineId]: { ...decision, approved: true } } };
          }),

        setCustomer: (docId, customerId) => change(docId, () => ({ customerId })),

        askException: (docId, lineId, { price, reason }) => {
          const { name, role } = personOf(get());
          const at = new Date().toISOString();
          decideLine(docId, lineId, {
            price,
            exception: {
              price,
              reason,
              askedBy: name,
              askedAt: at,
              ...(role === "manager"
                ? { status: "approved", decidedBy: name, decidedAt: at }
                : { status: "waiting" }),
            },
          });
        },

        answerException: (docId, lineId, { approved, granted, note }) => {
          const { name } = personOf(get());
          change(docId, ({ work }) => {
            const decision = work.decisions[lineId];
            if (!decision?.exception) return null;
            const exception = {
              ...decision.exception,
              status: approved ? ("approved" as const) : ("declined" as const),
              decidedBy: name,
              decidedAt: new Date().toISOString(),
              granted,
              note,
            };
            const price = approved ? (granted ?? exception.price) : decision.price;
            return {
              decisions: { ...work.decisions, [lineId]: { ...decision, price, exception } },
            };
          });
        },

        approveOrder: (docId) => file(docId),

        approveMany: (docIds, seconds) =>
          docIds.flatMap((docId) => file(docId, seconds / docIds.length) ?? []),

        revise: (docId) => {
          const state = get();
          const work = workOf(state, docId);
          if (!work?.approved) return;
          set({
            work: {
              ...state.work,
              [docId]: { ...work, approved: false, floors: undefined, activeAt: Date.now() },
            },
          });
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
        resetFloors: () => set({ floors: {} }),
        setBrand: (brand) => set({ brand: { ...get().brand, ...brand } }),
        setPerson: (personId) => set({ personId }),
        setBook: (book) => {
          if (book) rememberBook(book);
          set({ book: book ?? DEMO_BOOK });
        },
        resetDemo: () => set({ ...EMPTY_BENCH, ...EMPTY_SAVED, book: DEMO_BOOK }),
      };
    },
    {
      name: "orderdesk-pro",
      version: 1,
      storage: createJSONStorage(thisBrowser),
      partialize: ({ docs, work, quotes, events, floors, brand, personId }): Saved => ({
        docs,
        work,
        quotes,
        events,
        floors,
        brand,
        personId,
      }),
    },
  ),
);

/* ------------------------------------------------------------------ */
/* Reading the desk                                                    */
/* ------------------------------------------------------------------ */

const withEvents = (quote: Quote, events: Saved["events"]): Quote =>
  events[quote.id] ? { ...quote, events: [...quote.events, ...events[quote.id]] } : quote;

/** Filed quotes win over seeds with the same number, because they are revisions of them. */
function allQuotes(state: Pick<Saved, "quotes" | "events">): Quote[] {
  const filed = new Set(state.quotes.map((q) => q.id));
  return [...state.quotes, ...seedQuotes().filter((q) => !filed.has(q.id))]
    .map((q) => withEvents(q, state.events))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function quoteOnFile(state: Pick<Saved, "quotes" | "events">, id: string | null): Quote | null {
  return (id ? allQuotes(state).find((q) => q.id === id) : null) ?? null;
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
  const now = useNow();
  const id = docId ?? onBench;
  return useMemo(
    () => (id && now ? openOrder({ docs, work, floors, book }, id) : null),
    [id, now, docs, work, floors, book],
  );
}

export function usePhase(): Phase {
  const open = useOrder();
  const stage = useDesk((s) => s.stage);
  if (!open) return "idle";
  if (open.work.approved) return "approved";
  return stage < STAGES.length ? "running" : "review";
}

/** Every quote on file, newest first. Empty until hydrated. */
export function useQuotes(): Quote[] {
  const quotes = useDesk((s) => s.quotes);
  const events = useDesk((s) => s.events);
  const now = useNow();
  return useMemo(() => (now ? allQuotes({ quotes, events }) : []), [quotes, events, now]);
}

export function useQuote(id: string | null | undefined): Quote | null {
  return useQuotes().find((q) => q.id === id) ?? null;
}
