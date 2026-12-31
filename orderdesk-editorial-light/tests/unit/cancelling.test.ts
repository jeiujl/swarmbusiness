import { describe, expect, it } from "vitest";
import { linesOf, read, remarksOf, struckOf } from "./engine-lines";

/** Whether they cancel the order in front of us, and not another one. */

const LIST = "4 QO120\n3 QO230";
const older = (said: string) => `${said}\n\nFrom: Jim Stroud <jim@stroudhvac.example>\nSent: Tuesday, January 5, 2027 9:14 AM\nTo: Counter\nSubject: breakers\n\n4 QO120\n3 QO230`;

describe("an order they call off", () => {
  it.each([
    "Please cancel this order.",
    "Cancel the whole order, customer changed his mind",
    "scratch everything",
    "actually disregard this request, we found some",
    "job fell through, kill the order please",
    "nvm all of it",
    "favor de cancelar el pedido",
    "We need to cancel our order.",
    "never mind, found them at the shop",
    "CANCEL",
    "Please cancel, GC pulled the job",
    "sorry guys gonna have to cancel, thanks anyway",
  ])("strikes all of its lines: %s", (said) => {
    const text = `${LIST}\n${said}`;
    expect(linesOf(text)).toEqual([]);
    expect(read(text).lines.map(({ leftOff }) => leftOff?.how)).toEqual(["cancelled", "cancelled"]);
  });

  it("does so from above the list", () => {
    expect(struckOf(`Please cancel this order:\n${LIST}`)).toHaveLength(2);
  });

  it("leaves what they want in its place", () => {
    expect(linesOf(`${LIST}\nscratch all that, just send 6 HOM250`)).toEqual(["6 HOM250"]);
    expect(linesOf(`Cancel the order and send these instead:\n${LIST}`)).toEqual(["4 QO120", "3 QO230"]);
    expect(linesOf(`${LIST}\n2 HOM250\ncancel everything but the QO230`)).toEqual(["3 QO230"]);
    expect(linesOf(`${LIST}\n2 HOM250\nkeep the QO230, cancel the rest`)).toEqual(["3 QO230"]);
  });

  it("reads no lines out of an older message, and keeps the words", () => {
    for (const said of ["Please cancel this order.", "Cancel the order below, thanks", "Never mind, we found some.", "scratch that"]) {
      const text = older(said);
      expect(read(text).lines, said).toEqual([]);
      expect(remarksOf(text), said).toEqual([expect.stringMatching(/^change: /)]);
    }
  });
});

describe("words that cancel something else, or nothing", () => {
  it.each([
    "Cancel the job name on this, use Elm St instead",
    "The last supplier cancelled our order so we need these fast",
    "He cancelled the order with Graybar, so coming to you",
    "what's your cancellation policy?",
    "Forget the quote, just send it",
  ])("leaves the list alone: %s", (said) => {
    expect(struckOf(`${LIST}\n${said}`)).toEqual([]);
    expect(linesOf(`${LIST}\n${said}`)).toEqual(["4 QO120", "3 QO230"]);
  });
});

describe("an order that stands", () => {
  it.each([
    "Do not cancel this order!",
    "please don't cancel the order, just running late",
    "If not in stock, cancel the order and let me know.",
    "Need it by Friday or cancel the order",
    "Please disregard my previous email.",
    "Ignore the email from Dave, this is the right list",
    "Please disregard this message if you already shipped it.",
    "Cancel order 4471 from Monday, we found those.",
    "cancel the order I sent yesterday",
    "Did you cancel the order from last week?",
    "no canceles el pedido",
    "please cancel PO 88121 and use PO 88140 for these",
    "This replaces PO 88121, please cancel that one",
    "Can I cancel the order later if the job falls through?",
    "Hold off on this order until I get the PO",
    "Disregard the last list, this is the one",
  ])("keeps its lines and hands on the words: %s", (said) => {
    for (const text of [`${LIST}\n${said}`, `${said}\n\n${LIST}`]) {
      expect(struckOf(text), text).toEqual([]);
      expect(linesOf(text), text).toEqual(["4 QO120", "3 QO230"]);
      expect(remarksOf(text), text).toEqual([expect.stringMatching(/^change: /)]);
    }
  });
});
