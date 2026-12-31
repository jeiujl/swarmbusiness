import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { back, connect, end, enter, go, next, pageOf, perform, useStage } from "@/components/pitch/director";
import { openPitch, usePitch } from "@/components/pitch/pitch-state";
import { editInputs, resetCalculator, setCompany, takeSnapshot } from "@/components/roi/roi-state";
import { rfqDoc } from "@/lib/desk";
import { elapsed, NOT_STARTED, TRACKS, type TrackId } from "@/lib/pitch";
import { boardOf, filledFrom, type Status, type Values } from "@/lib/pitch-board";
import { castFrom, type Cast } from "@/lib/pitch-cast";
import { stops, stopsOn, PRICE_STOPS, STOCK_STOPS } from "@/lib/pitch-moves";
import { stepsFor } from "@/lib/pitch-tracks";
import { openOrder, useDesk } from "@/lib/store";
import type { Quote } from "@/lib/types";
import { LIVE } from "./pitch-fixtures";

/**
 * The show against the real store, the real engine and the samples that ship.
 * Only the browser is a stand-in: it remembers which page is open, and opens a
 * request the way its page does.
 */

const { toast } = vi.hoisted(() => ({ toast: vi.fn() }));
vi.mock("@/components/ui", () => ({ announce: () => {}, toast }));

const IDS = Object.keys(TRACKS) as TrackId[];
const HOME = "/quotes?status=sent";

let here = HOME;
let disconnect = () => {};

const desk = () => useDesk.getState();
const show = () => usePitch.getState();
const cast = (): Cast => useStage.getState().cast!;
const steps = () => stepsFor(show().track, cast());
const orderOf = (docId: string) => openOrder(desk(), docId)!;
const lineOf = (docId: string, lineId: string) => orderOf(docId).order.lines.find(({ id }) => id === lineId)!;

function arrive(path: string) {
  here = path;
  const [, docId] = /^\/rfq\/(.+)$/.exec(pageOf(path)) ?? [];
  if (docId && desk().docId !== docId) desk().open(rfqDoc(docId)!);
}

/** Settles every line of a request the way a person would, one click each, and files it. */
function fileByHand(docId: string): Quote {
  for (const { id } of orderOf(docId).order.lines) desk().approveLine(docId, id);
  for (const line of orderOf(docId).order.lines) {
    if (stops(line).length > 0) desk().decide(docId, line.id, { price: line.price!.floorPrice });
  }
  const quote = desk().approveOrder(docId);
  if (!quote) throw new Error(`${docId} could not be filed: ${JSON.stringify(orderOf(docId).readiness)}`);
  return quote;
}

/** What a reload keeps: the show is stored with the tab, what was read from the desk is not. */
const reload = () => useStage.setState({ cast: null, read: null, wanted: null, status: "there" });

function open(track: TrackId) {
  openPitch(track);
  enter();
}
function start(track: TrackId) {
  open(track);
  next();
}
/** Goes forward to a step, or to the last one, and returns the ones it came through. */
function play(until?: string): string[] {
  const seen = [show().stepId!];
  while (show().stepId !== (until ?? steps().at(-1)!.id)) {
    next();
    const { stepId } = show();
    if (stepId === seen.at(-1)) throw new Error(`Stuck on ${stepId}`);
    seen.push(stepId!);
  }
  return seen;
}

/** Everything a person could have left on the desk. */
const picture = () => {
  const { work, quotes, events, personId, docId, floors, docs } = desk();
  return structuredClone({ work, quotes, events, personId, docId, floors, docs, numbers: takeSnapshot(), here });
};

beforeEach(() => {
  here = HOME;
  toast.mockClear();
  reload();
  desk().resetDemo();
  desk().setPerson("renee");
  resetCalculator();
  usePitch.setState(usePitch.getInitialState(), true);
  disconnect = connect({ here: () => here, push: arrive, prefetch: () => {} });
});
afterEach(() => disconnect());

describe("the samples that ship", () => {
  it("have something to show for every step of both tracks", () => {
    const { messy, scan, price, swap, final, asks, cross } = castFrom();
    expect({ messy, scan, price, swap, final, cross }).not.toContain(null);
    expect(asks).toBe(true);
    // One request with both spares the presenter a change of subject.
    expect(swap!.docId).toBe(price!.docId);
    expect(price!.asked).toBeLessThan(price!.floorPrice);
    expect(price!.kept).toBeGreaterThan(0);
  });

  it("give the same cast when somebody has already worked on them", () => {
    const fresh = castFrom();
    fileByHand(fresh.final!.docId);
    desk().decide(fresh.messy!.docId, fresh.messy!.example!.lineId, { removed: true });
    const again = castFrom();
    expect(again.price).toMatchObject({ lineId: fresh.price!.lineId, kept: fresh.price!.kept, held: fresh.price!.held });
    expect(again.swap).toMatchObject({ lineId: fresh.swap!.lineId, instead: fresh.swap!.instead });
    expect(again.final!.moves).toEqual(fresh.final!.moves);
    expect(again.messy!.example).toEqual(fresh.messy!.example);
  });
});

describe.each(IDS)("the %s track", (track) => {
  it("goes from the first step to the last, each on the page it names", () => {
    start(track);
    for (const step of steps()) {
      expect(show().stepId).toBe(step.id);
      const { wanted } = useStage.getState();
      const page = step.scene!.path.replace("{quote}", desk().work[cast().final!.docId]?.quoteId ?? "none");
      expect(wanted!.path, step.id).toBe(page);
      expect(here, step.id).toBe(page);
      next();
    }
    // One press too many stays on the last step.
    expect(show().stepId).toBe(steps().at(-1)!.id);
  });

  it("puts everything back as it was, twice in a row", () => {
    const before = picture();
    for (let round = 0; round < 2; round += 1) {
      start(track);
      play();
      expect(desk().quotes).toHaveLength(1);
      end();
      expect(picture()).toEqual(before);
      expect(show()).toMatchObject({ phase: "off", before: null, numbers: null });
    }
  });

  it("puts back a desk where things have been done", () => {
    const { messy, final } = castFrom();
    desk().open(rfqDoc(messy!.docId)!);
    desk().decide(messy!.docId, messy!.example!.lineId, { qty: 40 });
    const filed = fileByHand(final!.docId);
    desk().logQuote(filed.id, "sent");
    desk().open(rfqDoc("RFQ-2037")!);
    desk().setPerson("dale");
    editInputs({ requestsPerDay: 77 });
    const before = picture();

    start(track);
    play();
    // The show filed a quote of its own, from a clean copy of the request.
    expect(desk().quotes.map(({ id }) => id)).toContain(filed.id);
    expect(desk().quotes).toHaveLength(2);
    expect(desk().personId).toBe(cast().rep.id);
    end();
    expect(picture()).toEqual(before);
  });

  it("can be read as notes on every step, whether or not the app followed", () => {
    start(track);
    const values: Values = {
      who: "", company: "", when: "", heard: "", now: "", customers: "", raising: "", use: "", until: "",
      requests: null, price: null,
    };
    for (const step of steps()) {
      for (const status of ["there", "moving", "missing", "away"] satisfies Status[]) {
        const board = boardOf({
          phase: "on",
          track,
          stepId: step.id,
          cast: cast(),
          steps: steps(),
          live: { ...LIVE, filled: filledFrom(values) },
          status,
          values,
          requestsGuess: 40,
          clock: show().clock,
          notes: "open",
          link: { href: "/roi", opensElsewhere: true },
          worked: () => false,
          left: null,
          leftover: null,
        });
        expect(board.help.length).toBeGreaterThan(20);
        expect(board.say.length).toBeGreaterThan(0);
        // The second window gets this through a channel, so it has to survive a copy.
        expect(structuredClone(board)).toEqual(board);
      }
      // Nothing to point at is no reason to stop.
      useStage.setState({ status: "missing" });
      next();
    }
    expect(show().stepId).toBe(steps().at(-1)!.id);
  });

  it("can be left when nothing has been read from the desk, as right after a reload", () => {
    const before = picture();
    start(track);
    play(steps()[6].id);
    reload();
    end();
    expect(picture()).toEqual(before);
    expect(show().phase).toBe("off");
  });

  it("goes on after a reload in the middle", () => {
    const before = picture();
    start(track);
    const seen = play(steps()[5].id);
    const { clock } = show();
    reload();
    enter();
    expect(show()).toMatchObject({ phase: "on", stepId: seen.at(-1), clock });
    play();
    end();
    expect(picture()).toEqual(before);
  });
});

describe("one request, from the price to the quote", () => {
  const { price, swap, final } = castFrom();

  it("shows each problem open, then settled", () => {
    start("cold");
    play("stopped");
    expect(stopsOn(lineOf(price!.docId, price!.lineId), PRICE_STOPS)).toBe(true);
    next();
    expect(stops(lineOf(price!.docId, price!.lineId))).toEqual([]);
    expect(lineOf(price!.docId, price!.lineId).recovered).toBe(price!.kept);
    next();
    expect(stopsOn(lineOf(swap!.docId, swap!.lineId), STOCK_STOPS)).toBe(true);
    next();
    expect(lineOf(swap!.docId, swap!.lineId).sku!.id).toBe(swap!.instead.id);
    expect(orderOf(final!.docId).readiness).toEqual({ kind: "fixes", count: final!.fixes, waiting: [], without: [] });
    expect(desk().quotes).toEqual([]);
    next();
    expect(desk().quotes[0].rfqId).toBe(final!.docId);
    expect(here).toBe(`/quotes/${desk().quotes[0].id}`);
  });

  it("only does what the presenter has not done by hand", () => {
    start("cold");
    play("stopped");
    desk().decide(price!.docId, price!.lineId, { price: price!.held });
    const { touches } = desk().work[price!.docId];
    next();
    expect(desk().work[price!.docId].touches).toBe(touches);
    play("approve");
    const own = desk().approveOrder(final!.docId)!;
    next();
    expect(desk().quotes.map(({ id }) => id)).toEqual([own.id]);
    expect(here).toBe(`/quotes/${own.id}`);
  });

  it("starts over when the presenter goes back past a decision, and ends up in the same place", () => {
    start("cold");
    play("erp");
    const [first] = desk().quotes;
    go("stopped");
    expect(desk().quotes).toEqual([]);
    expect(stopsOn(lineOf(price!.docId, price!.lineId), PRICE_STOPS)).toBe(true);
    play("erp");
    expect(desk().quotes).toHaveLength(1);
    expect(desk().quotes[0].totals).toEqual(first.totals);
  });

  it("can be jumped into from anywhere", () => {
    start("cold");
    go("erp");
    expect(here).toBe(`/quotes/${desk().quotes[0].id}`);
    expect(desk().quotes[0].totals.recovered).toBeGreaterThanOrEqual(price!.kept);
    back();
    expect(show().stepId).toBe("quote");
    expect(desk().quotes).toHaveLength(1);
  });

  it("reads the first request out again when the presenter comes back to it", () => {
    start("cold");
    next();
    expect(desk()).toMatchObject({ docId: cast().messy!.docId, stage: 0 });
    next();
    // Whoever goes on before the reading is over sees the end of it.
    expect(desk().stage).toBeGreaterThan(0);
    back();
    expect(desk()).toMatchObject({ docId: cast().messy!.docId, stage: 0 });
  });
});

describe("a desk that changes under the show", () => {
  it("survives a reset of the demo and leaves nothing behind", () => {
    start("cold");
    play("quote");
    desk().resetDemo();
    play();
    end();
    expect(desk()).toMatchObject({ work: {}, quotes: [], events: {} });
  });

  it("carries on when the floors are changed so that nothing is stopped any more", () => {
    start("cold");
    play("stopped");
    const { item } = cast().price!;
    desk().setFloors({ [item.category]: { key: 0, contract: 0, standard: 0, counter: 0 } });
    expect(play().at(-1)).toBe("next");
    end();
    expect(show().phase).toBe("off");
  });

  it("takes what the presenter did to other requests with it, because the show is played on a copy", () => {
    start("investor");
    play("wedge");
    desk().setAside(["RFQ-2045"], true);
    end();
    expect(desk().work).toEqual({});
  });
});

describe("pages that take a while to open", () => {
  let asked: string[];
  beforeEach(() => {
    asked = [];
    disconnect();
    disconnect = connect({ here: () => here, push: (path) => asked.push(path), prefetch: () => {} });
  });
  const opened = () => {
    arrive(asked.at(-1)!);
    useStage.setState({ status: "there" });
  };

  it("turns round when the presenter goes back before the next page is there", () => {
    start("investor");
    opened();
    go("wedge");
    expect(asked).toEqual(["/inbox"]);
    next();
    expect(asked.at(-1)).toBe("/roi");
    // The inbox is still open, but not for long.
    back();
    expect(asked).toEqual(["/inbox", "/roi", "/inbox"]);
  });

  it("comes home when the show is ended on the way out", () => {
    start("cold");
    expect(here).toBe(HOME);
    end();
    expect(asked).toEqual(["/inbox", HOME]);
  });

  it("does not open a page that is open", () => {
    start("cold");
    go("stopped");
    opened();
    next();
    next();
    expect(asked).toEqual(["/inbox", `/rfq/${cast().price!.docId}`]);
  });
});

describe("coming back to a show", () => {
  it("offers the step it was left at, and does not count the break", () => {
    vi.useFakeTimers({ now: new Date(2027, 0, 12, 9, 0) });
    try {
      start("cold");
      vi.advanceTimersByTime(40_000);
      play("short");
      end();
      vi.advanceTimersByTime(600_000);
      open("cold");
      expect(show()).toMatchObject({ phase: "prep", stepId: "short" });
      perform({ do: "go-on" });
      expect(show()).toMatchObject({ phase: "on", stepId: "short" });
      vi.advanceTimersByTime(5_000);
      expect(elapsed(show().clock, Date.now())).toBe(45);
    } finally {
      vi.useRealTimers();
    }
  });

  it("starts the other track from its beginning", () => {
    start("cold");
    play("short");
    openPitch("cold");
    expect(show()).toMatchObject({ phase: "on", stepId: "short" });
    openPitch("investor");
    expect(show()).toMatchObject({ phase: "prep", track: "investor", stepId: null });
    next();
    expect(show().stepId).toBe("problem");
  });

  it("returns to the card from the first step, with the clock at zero", () => {
    start("cold");
    back();
    expect(show()).toMatchObject({ phase: "prep", clock: NOT_STARTED });
    back();
    expect(show().phase).toBe("prep");
  });

  it("falls back to the first step when the one it was left at is gone", () => {
    start("cold");
    play("short");
    reload();
    usePitch.setState({ stepId: "no-such-step" });
    enter();
    expect(show().stepId).toBe("morning");
  });
});

describe("the prospect's numbers", () => {
  it("go into the calculator, and out of it at the end", () => {
    editInputs({ requestsPerDay: 12 });
    const mine = takeSnapshot();
    open("cold");
    perform({ do: "fill", id: "company", value: "Prairie State Supply" });
    perform({ do: "fill", id: "requests", value: 65 });
    perform({ do: "fill", id: "price", value: 900 });
    expect(takeSnapshot()).toMatchObject({ company: "Prairie State Supply", edits: { requestsPerDay: 65, monthlyPrice: 900 } });
    next();
    end();
    expect(takeSnapshot()).toEqual(mine);

    // The toast offers to keep them after all.
    const [{ body, action }] = toast.mock.calls.at(-1)!;
    expect(body).toContain("Prairie State Supply");
    action.run();
    expect(takeSnapshot()).toMatchObject({ company: "Prairie State Supply" });
  });

  it("are there again for the next show, which says whose they are", () => {
    open("cold");
    perform({ do: "fill", id: "company", value: "Prairie State Supply" });
    // Typed on this card, so nothing is left over.
    expect(show().leftover).toBeNull();
    next();
    end();
    open("cold");
    expect(show().leftover).toBe("Prairie State Supply");
    expect(takeSnapshot().company).toBe("Prairie State Supply");
    perform({ do: "clear" });
    expect(show()).toMatchObject({ leftover: null, theirs: null, who: "", when: "" });
    expect(takeSnapshot().company).toBe("");
    end();
    expect(takeSnapshot().company).toBe("");
  });

  it("are out of the address too when the show was started from the calculator", () => {
    here = "/roi";
    open("cold");
    perform({ do: "fill", id: "requests", value: 65 });
    here = "/roi?requests=65";
    next();
    end();
    expect(here).toBe("/roi");
  });

  it("do not touch what the reader had typed when a show is only looked at", () => {
    setCompany("Own Company");
    const mine = takeSnapshot();
    open("investor");
    end();
    expect(takeSnapshot()).toEqual(mine);
    expect(toast).not.toHaveBeenCalled();
  });
});
