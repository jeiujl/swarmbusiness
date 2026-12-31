import { beforeEach, describe, expect, it } from "vitest";
import { whatIsLost } from "@/components/shell/reset-dialog";
import { useDesk } from "@/lib/store";

/** The reset says what goes. Whoever has done something must find it on the list. */
describe("what a reset takes away", () => {
  const desk = useDesk.getState;
  const lost = () => whatIsLost(desk(), { layouts: 0, calculator: false });

  beforeEach(() => desk().resetDemo());

  it("is nothing on a desk nobody has touched, also after a look at an order", () => {
    expect(lost()).toEqual([]);
    desk().setActiveLine("L1");
    expect(lost()).toEqual([]);
  });

  it("names requests that were set aside or handed to somebody", () => {
    desk().setAside(["RFQ-2034"], true);
    desk().assign(["RFQ-2037", "RFQ-2046"], "dale");
    expect(lost()).toEqual(["3 requests sorted in the inbox"]);
  });

  it("names a pasted request once, though it has had an owner from the start", () => {
    const doc = { id: "paste-1", title: "Need parts", from: null, receivedAt: "2027-01-12T10:00:00.000Z", text: "12 ea QO120" };
    desk().open({ ...doc, origin: "paste", channel: "email" });
    expect(lost()).toEqual(["1 pasted or dropped request"]);
  });

  it("names a quote that was marked, and counts one approved here only once", () => {
    desk().logQuote("Q-10431", "sent");
    expect(lost()).toEqual(["1 quote marked as sent, won or lost"]);
    const { id } = desk().approveOrder("RFQ-2041")!;
    desk().logQuote(id, "sent");
    expect(lost()).toEqual(["1 quote approved in this browser", "1 quote marked as sent, won or lost"]);
  });
});
