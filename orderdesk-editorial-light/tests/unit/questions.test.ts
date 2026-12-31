import { describe, expect, it } from "vitest";
import { linesOf, read, remarksOf } from "./engine-lines";

/** What wants an answer next to the list, and does not get one from a quote. */

const topicsOf = (text: string) => read(text).remarks.map(({ topic }) => topic);

describe("a question next to the list", () => {
  it.each([
    ["When will the truck be here?", "question"],
    ["What is the lead time on the panel?", "question"],
    ["How late are you open Saturday?", "question"],
    ["Is Mike in on Saturday?", "question"],
    ["Who do I talk to about the panel job?", "question"],
    ["Ordered these last week, when do they get here?", "question"],
    ["Can you match the Graybar price?", "price"],
    ["whats the turnaround on special orders", "question"],
    ["Need the invoice emailed to ap@harlanmech.example.", "papers"],
    ["Can you send me the statement for December?", "papers"],
    ["please email the receipt to office@harlanmech.example", "papers"],
    ["Never got these last time", "earlier-order"],
    ["2 QO230 - return", "earlier-order"],
    ["2 QO230 for return", "earlier-order"],
    ["2 QO230 - defective", "earlier-order"],
    ["Order status on PO 44712?", "earlier-order"],
    ["Where is my order from Monday?", "earlier-order"],
    ["any update on the panel?", "earlier-order"],
    ["are these UL listed?", "question"],
    ["do these fit a Homeline panel?", "question"],
    ["is this one plug on?", "question"],
    ["will this work with a BR panel?", "question"],
    ["Please confirm receipt and advise ship date", "question"],
    ["pls advise if any of these are back ordered", "question"],
    ["Need 2 more of each", "change"],
    ["Yesterday I ordered 5 QO230. Make it 10 please.", "change"],
  ])("goes to a person: %s", (said, topic) => {
    const text = `4 QO120\n${said}`;
    expect(linesOf(text)).toEqual(["4 QO120"]);
    expect(topicsOf(text)).toEqual([topic]);
  });

  it.each([
    "How are you guys doing?",
    "Can you quote these please?",
    "Can you get me a price on this?",
    "Can you send me these?",
    "Hope all is well, thanks for your help",
    "Email: nell@harlanmech.example",
    "Nell Harlan, nell@harlanmech.example, 815-555-0143",
    "Price and availability please",
    "Please advise price and availability",
    "si lo puede tener para mañana mejor",
    "please advise",
  ])("is left alone when the quote answers it, or nobody has to: %s", (said) => {
    expect(remarksOf(`4 QO120\n${said}`)).toEqual([]);
  });
});

describe("a long mail", () => {
  it("keeps every question in it", () => {
    const asked = Array.from({ length: 14 }, (_, i) => `When will truck ${i + 1} be here?`);
    expect(read(`4 QO120\n${asked.join("\n")}`).remarks).toHaveLength(14);
  });
});

describe("words behind a line", () => {
  it.each(["Never got these last time", "never got the invoice for the last ones", "Ordered these last week too"])("do not take it off: %s", (said) => {
    expect(linesOf(`4 QO120\n${said}`)).toEqual(["4 QO120"]);
  });

  it("do when they go on about it", () => {
    expect(linesOf("4 QO120\n6 QO230\ncame broken")).toEqual(["4 QO120"]);
  });
});

describe("an order we cannot see", () => {
  it("is not changed here, and somebody hears of it", () => {
    for (const text of ["Yesterday I ordered 5 QO120. Make it 10 please.", "I ordered 5 QO120 yesterday, can you bump that to 10", "On the order I called in this morning, change the QO120 to 10", "I called in 10 QO120 yesterday, make it 12", "The order from Monday, can we bump the QO230 to 6?", "On PO 4471 please change the QO120 to 10"]) {
      expect(linesOf(text), text).toEqual([]);
      expect(topicsOf(text), text).toEqual(["change"]);
    }
  });
});

describe("a list they change themselves", () => {
  it.each([
    ["Need 10 QO120. Make it 12.", ["12 QO120"]],
    ["4 QO120\n2 QO230\nactually make it 6 of the 230s", ["4 QO120", "6 QO230"]],
    ["PO 4471\n4 QO120\nchange the QO120 to 10", ["10 QO120"]],
    ["I called in 4 QO120 yesterday, now I need 2 QO230", ["2 QO230"]],
    ["Add 4 QO230 to the order I sent this morning", ["4 QO230"]],
  ])("is changed: %s", (text, lines) => {
    expect(linesOf(text)).toEqual(lines);
  });
});

describe("a change above the list, on a PO", () => {
  it("is read by somebody", () => {
    expect(linesOf("change the QO120 to 10 on PO 4471\n4 QO120")).toEqual(["4 QO120"]);
    expect(topicsOf("change the QO120 to 10 on PO 4471\n4 QO120")).toEqual(["change"]);
  });
});

describe("words below the thanks", () => {
  it("still count when they ask for something", () => {
    expect(linesOf("4 QO120\n1 roll 12/2 romex\n\nThx\n\nActually hold off on the romex")).toEqual(["4 QO120"]);
    expect(topicsOf("4 QO120\n\nThanks\nNell\n\nWhen will the truck be here?")).toEqual(["question"]);
    expect(read("4 QO120\n\nThanks\nNell Harlan\nHarlan Mechanical\n815-555-0143").remarks).toEqual([]);
  });
});
