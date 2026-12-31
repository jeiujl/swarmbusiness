import { describe, expect, it } from "vitest";
import { briefOf, choicesFor, questionList, suggestionFor, wordingOf } from "@/components/inbox/run/questions";
import { linesOf } from "@/components/order/line-view";
import { remarksOf } from "@/components/order/remarks";
import { writeReply } from "@/components/order/reply";
import { calledOffIn } from "@/lib/called-off";
import { runEngine } from "@/lib/engine";
import { standingDetail, standingLabel } from "@/lib/inbox";
import { makeRow, RENEE } from "./make-orders";

/** A message with no parts in it that calls off something they ordered before. */

const read = (text: string) => ({ ...makeRow("RFQ-1", { text }).open!, result: runEngine({ text, receivedAt: "2027-01-12T10:30:00" }) });
const off = (text: string) => {
  const found = calledOffIn(read(text));
  if (found) expect(text.slice(found.start, found.end)).toBe(found.words);
  return found && { words: found.words, isNamed: found.isNamed };
};

const LATER = "Hi, please cancel the whole order, job got pulled.\n\nFrom: Renee Kowalczyk\nSent: Tuesday, January 5, 2027 9:14 AM\nTo: Sam Buyer\nSubject: your quote\n\n4 QO120\n3 QO230";

describe("an earlier order they call off", () => {
  it.each<[text: string, words: string, isNamed: boolean]>([
    [LATER, "please cancel the whole order, job got pulled.", false],
    ["Please cancel the order", "Please cancel the order", false],
    ["please cancel Q-10414", "please cancel Q-10414", true],
    ["cancel PO 5512 please", "cancel PO 5512 please", true],
    ["Good morning Renee, please void PO 5512", "please void PO 5512", true],
    ["Please disregard my last email", "Please disregard my last email", false],
  ])("is told by what they write: %j", (text, words, isNamed) => {
    expect(off(text)).toEqual({ words, isNamed });
  });

  it.each([
    "4 QO120\nplease cancel this order", // Its lines are here, and struck.
    "Please don't cancel the order",
    "Do you have a price for me yet?",
    "Thanks, see you Friday",
    "When does the order ship?",
  ])("is not what this says: %j", (text) => expect(off(text)).toBeNull());

  it("stands in the inbox by that name, with their words beside it", () => {
    const row = { ...makeRow("RFQ-1"), open: read("Please cancel the order") };
    expect([standingLabel(row), standingDetail(row)]).toEqual(["Called off", "“Please cancel the order”"]);
    const other = { ...makeRow("RFQ-1"), open: read("Thanks, see you Friday") };
    expect([standingLabel(other), standingDetail(other)]).toEqual(["Nothing to quote", null]);
  });
});

describe("such a message on the way through", () => {
  it("has those words marked in it, and no others", () => {
    const text = "Please cancel the order.\nDo you deliver on Saturdays?";
    expect(remarksOf(read(text)).map(({ start, end }) => text.slice(start, end))).toEqual([off(text)!.words]);
    expect(remarksOf(read("Do you deliver on Saturdays?"))).toEqual([]);
  });

  it("is for a person to answer, and never set aside with the rest", () => {
    for (const customerId of ["C-1", null]) {
      const text = "Please cancel the order";
      const open = { ...makeRow("RFQ-1", { customerId, text }).open!, result: read(text).result };
      const [question] = questionList([open], [], RENEE);
      expect(question.kind).toBe("empty");
      expect(wordingOf(question)).toEqual({ title: "They call an order off", detail: "“Please cancel the order”" });
      expect(briefOf(question)).toBe("They call an order off");
      expect(choicesFor(question, RENEE)[0]).toMatchObject({ label: "Write back", why: "Opens a message that asks which order they mean, to send from your own mail." });
      expect(suggestionFor(question, RENEE)).toBeNull();
    }
  });
});

describe("the message back", () => {
  const brand = { name: "Pecatonica Supply Co.", phone: "815-555-0140" };
  const answer = (text: string) => {
    const open = read(text);
    return writeReply({ doc: open.doc, writer: "Sam", lines: linesOf(open), me: "Renee Kowalczyk", brand, off: calledOffIn(open) }).body.split("\n");
  };

  it("asks which one they mean, and promises nothing", () => {
    expect(answer("Please cancel the order")).toEqual([
      "Hi Sam,",
      "",
      "You wrote “Please cancel the order”.",
      "",
      "Which order do you mean? A quote number, your PO number or the date is enough. I will tell you what can still be stopped.",
      "",
      "Renee Kowalczyk",
      "Pecatonica Supply Co., 815-555-0140",
    ]);
  });

  it("does not ask when they said so", () => {
    expect(answer("please cancel Q-10414")).toContain("I will see how far that order is and tell you what can still be stopped.");
  });
});
