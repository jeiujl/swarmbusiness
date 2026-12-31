import { beforeEach, describe, expect, it } from "vitest";
import { RFQS } from "@/data/rfqs";
import { indexBook } from "@/lib/book";
import { seedFor } from "@/lib/desk";
import { pastedDoc } from "@/lib/documents";
import { usableDesk } from "@/lib/saved-check";
import { allQuotes, useDesk, versionsOnFile } from "@/lib/store";
import type { Quote } from "@/lib/types";
import { earlierMeant, inHandOf, revisionInHand, stillHave, sumOf, versionAt, versionsOf } from "@/lib/versions";
import { at, event, filed, line, NOW } from "./export-fixtures";
import { account, item } from "./make-orders";

/** A quote that was revised keeps every version of it, as it was filed. */

const first = filed("Q-10444", at(1, 5, 9), { lines: [line(1, { qty: 4 })] }, event("sent", at(1, 5, 10)));
const second: Quote = {
  ...filed("Q-10444", at(1, 6, 9), { lines: [line(1, { qty: 6 })] }),
  revision: 2,
  events: [...first.events, event("revised", at(1, 6, 9))],
};
const money = ({ totals }: Quote) => `$${totals.total.toFixed(2)}`;

describe("the versions of a quote", () => {
  it("stand in the order they were filed, whatever order they were kept in", () => {
    const third = { ...second, revision: 3, events: [...second.events, event("revised", at(1, 7, 9))] };
    expect(versionsOf(third, [second, first]).map(({ revision }) => revision)).toEqual([1, 2, 3]);
    expect(versionAt(versionsOf(third, [first]), 1)).toBe(first);
    expect(versionAt(versionsOf(third, [first]), 2)).toBeNull();
    expect(versionsOf(first)).toEqual([first]);
  });

  it("say which one the customer has", () => {
    expect(inHandOf([first, second])).toBe(first);
    expect(stillHave([first, second], NOW)).toBe(`They have revision\u00a01, ${money(first)}, sent Jan 5. Revision\u00a02 has not gone out.`);
    const out = { ...second, events: [...second.events, event("sent", at(1, 6, 11))] };
    expect(inHandOf([first, out])).toBe(out);
    expect(stillHave([first, out], NOW)).toBeNull();
    const never = { ...first, events: first.events.slice(0, 1) };
    expect(inHandOf([never, { ...second, events: [...never.events, second.events.at(-1)!] }])).toBeNull();
    expect(stillHave([never], NOW)).toBeNull();
  });

  it("say it by number where only what happened is at hand", () => {
    expect(revisionInHand(second)).toBe(1);
    expect(revisionInHand({ events: [...second.events, event("sent", at(1, 6, 11))] })).toBe(2);
    expect(revisionInHand({ events: first.events.slice(0, 1) })).toBeNull();
  });

  it("tell a yes or a no to the earlier one from one that was only sent", () => {
    const answered = (kind: "won" | "lost") => {
      const one = { ...first, events: [...first.events, event(kind, at(1, 5, 12))] };
      return stillHave([one, { ...second, events: [...one.events, second.events.at(-1)!] }], NOW);
    };
    expect(answered("won")).toBe(`They said yes to revision\u00a01, ${money(first)}, on Jan 5. Revision\u00a02 has not gone out.`);
    expect(answered("lost")).toBe(`They said no to revision\u00a01, ${money(first)}, on Jan 5. Revision\u00a02 has not gone out.`);
  });

  it("say so when a yes may be about an earlier one", () => {
    const out = { ...second, events: [...second.events, event("sent", at(1, 6, 11))] };
    const told = (named: number | "earlier" | null, wrote: string | null) => earlierMeant([first, out], { named, wrote });
    const [before, between, after] = [at(1, 5, 15), at(1, 6, 10), at(1, 7, 8)];
    const theirs = `They speak of revision\u00a01, ${money(first)}.`;
    expect([told(1, after), told("earlier", after), told(1, null)]).toEqual([theirs, theirs, theirs]);
    expect(told(null, before)).toBe(`They wrote before revision\u00a02 was approved, and had revision\u00a01, ${money(first)}.`);
    // Nobody can tell what they had in front of them then, and what is right needs no word.
    expect([told(null, between), told(null, after), told(null, null), told(2, before), told(7, after)]).toEqual([null, null, null, null, null]);
    expect(earlierMeant([first], { named: "earlier", wrote: before })).toBeNull();
    const never = { ...first, events: first.events.slice(0, 1) };
    expect(earlierMeant([never, out], { named: null, wrote: before }), "They had none").toBeNull();
  });

  it("give each approval its sum, and say nothing where it was not kept", () => {
    const [approved, sent, revised] = second.events;
    expect([approved, sent, revised].map((one) => sumOf(one, versionsOf(second, [first])))).toEqual([first.totals.total, null, second.totals.total]);
    expect(sumOf(approved, versionsOf(second))).toBeNull();
  });
});

const desk = () => useDesk.getState();
let last = 0;
function paste(text: string): string {
  const doc = { ...pastedDoc(text, new Date()), id: `versions-${(last += 1)}` };
  desk().open(doc);
  desk().setCustomer(doc.id, "C-1");
  desk().skip();
  return doc.id;
}
const revised = (docId: string, qty: number) => {
  desk().revise(docId);
  desk().decide(docId, "L1", { qty });
  return desk().approveOrder(docId)!;
};
const onFile = (id: string) => allQuotes(desk()).find((quote) => quote.id === id)!;
const kept = (id: string) => versionsOnFile(desk(), onFile(id));

describe("revising a quote", () => {
  beforeEach(() => {
    desk().resetDemo();
    desk().setBook(indexBook({ version: "versions", customers: [account("C-1", "Test Mechanical")], skus: [item("PLAIN1", 10)] }));
  });

  it("keeps what was filed before, whole, with what had happened to it", () => {
    const docId = paste("10 PLAIN1");
    const { id } = desk().approveOrder(docId)!;
    desk().logQuote(id, "sent");
    const one = onFile(id);
    revised(docId, 12);
    const two = onFile(id);
    revised(docId, 14);
    expect(kept(id)).toEqual([one, two, onFile(id)]);
    expect(kept(id).map(({ revision, lines }) => [revision, lines[0].qty])).toEqual([[1, 10], [2, 12], [3, 14]]);
    expect(inHandOf(kept(id))).toEqual(one);
  });

  it("knows again what they have when sending the new one is taken back", () => {
    const docId = paste("10 PLAIN1");
    const { id } = desk().approveOrder(docId)!;
    desk().logQuote(id, "sent");
    revised(docId, 12);
    const { events } = desk();
    desk().logQuote(id, "sent");
    expect(inHandOf(kept(id))!.revision).toBe(2);
    useDesk.setState({ events });
    expect(inHandOf(kept(id))!.revision).toBe(1);
  });

  it("takes along what they want changed, until the next version is filed", () => {
    const docId = paste("10 PLAIN1");
    desk().approveOrder(docId);
    const first = { docId: "paste-2", words: "Go ahead, but make it 12" };
    desk().revise(docId, first);
    expect(desk().work[docId]).toMatchObject({ approved: false, answers: [first] });
    // The next message joins it while the order is open. The same one again says nothing new.
    const second = { docId: "paste-3", words: "and skip the gfis" };
    desk().revise(docId, second);
    desk().revise(docId, first);
    expect(desk().work[docId].answers).toEqual([second, first]);
    desk().restart(docId);
    const saved = usableDesk(JSON.parse(JSON.stringify(desk())));
    expect(saved.work[docId].answers).toEqual([second, first]);
    desk().approveOrder(docId);
    expect(desk().work[docId].answers).toBeUndefined();
    desk().revise(docId);
    expect(desk().work[docId].answers).toBeUndefined();
  });

  it("goes along under another number, and the paper they have keeps its own", () => {
    const docId = paste("10 PLAIN1");
    const { id } = desk().approveOrder(docId)!;
    revised(docId, 12);
    const moved = desk().renumber(id, "Q-10999")!;
    expect(kept(moved.id).map((quote) => quote.id)).toEqual([id, "Q-10999"]);
    expect(desk().earlier[id]).toBeUndefined();
  });

  it("is still all there after a reload", () => {
    const docId = paste("10 PLAIN1");
    const { id } = desk().approveOrder(docId)!;
    revised(docId, 12);
    const before = kept(id);
    const saved = usableDesk(JSON.parse(JSON.stringify(desk())));
    expect(versionsOnFile(saved, allQuotes(saved).find((quote) => quote.id === id)!)).toEqual(before);
  });

  it("takes over the one version that was kept before all of them were", () => {
    const docId = paste("10 PLAIN1");
    const { id } = desk().approveOrder(docId)!;
    desk().logQuote(id, "sent");
    const one = onFile(id);
    revised(docId, 12);
    const { earlier, ...rest } = JSON.parse(JSON.stringify(desk())) as ReturnType<typeof desk>;
    expect(earlier[id]).toHaveLength(1);
    expect(usableDesk({ ...rest, inHand: { [id]: one } }).earlier).toEqual({ [id]: [one] });
    // One that cannot be read any more is left out, and the rest stays.
    expect(usableDesk({ ...rest, earlier: { [id]: [{ id }, one], "Q-1": "?" } }).earlier).toEqual({ [id]: [one] });
  });
});

describe("a quote from before the demo opened", () => {
  beforeEach(() => desk().resetDemo());

  it("has its first version worked out again, where a browser did not keep it", () => {
    const rfq = RFQS.find(({ quoted }) => quoted)!;
    const { quote } = seedFor(rfq.id)!;
    desk().revise(rfq.id);
    const next = desk().approveOrder(rfq.id)!;
    expect(next).toMatchObject({ id: quote!.id, revision: 2 });
    useDesk.setState({ earlier: {} });
    expect(versionsOnFile(desk(), onFile(next.id)).map(({ revision, totals }) => [revision, totals.total])).toEqual([
      [1, quote!.totals.total],
      [2, next.totals.total],
    ]);
  });
});
