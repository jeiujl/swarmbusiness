import { describe, expect, it } from "vitest";
import { runEngine } from "@/lib/engine";
import { leftOver, leftWords, type LeftKind } from "@/lib/no-parts";
import { docOf } from "@/lib/store";
import type { SourceDoc } from "@/lib/types";

/** Nothing in a message can be quoted. What it is about decides whether anybody may take it for chatter. */

const receivedAt = "2027-01-12T10:30:00";
const read = (text: string, title = "Pasted request") => {
  const doc: SourceDoc = { id: "P-1", origin: "paste", channel: "email", title, from: null, receivedAt, text };
  return leftOver({ doc, result: runEngine({ text, receivedAt }) });
};
const seed = (id: string) => {
  const doc = docOf({ docs: [] }, id)!;
  return leftOver({ doc, result: runEngine({ text: doc.text, receivedAt: doc.receivedAt }) });
};

describe("a message without parts", () => {
  it.each<[text: string, kind: LeftKind, words: string]>([
    ["Morning, please get these ready for Jim, he picks up at noon.\n\n[cid:image001.png@01DC78A1.5E2B1C40]\n\nKathy\nMound Ridge Quarry", "picture", "please get these ready for Jim, he picks up at noon."],
    ["Need two of these asap\n\n[Picture in the message: IMG_2231.jpg]", "picture", "Need two of these asap"],
    ["Thanks Renee\n\n[Picture in the message: IMG_2231.jpg]", "picture", ""],
    ["See tab 2 for the parts", "elsewhere", "See tab 2 for the parts"],
    ["Pic attached, call me about it.", "elsewhere", "Pic attached, call me about it."],
    ["Please quote the attached list.\n\nBeth", "elsewhere", "Please quote the attached list."],
    ["Hi all, are you open the Friday after Thanksgiving?\n\nThanks\nBeth", "question", "are you open the Friday after Thanksgiving?"],
    ["What's the lead time on Leviton receptacles?", "question", "What's the lead time on Leviton receptacles?"],
    ["Is my order ready?\n\n[Picture in the message: logo.png]", "question", "Is my order ready?"],
    ["The switch you sent is cracked", "waiting", "The switch you sent is cracked"],
    ["Give me a call when you get a minute.\nVern", "waiting", "Give me a call when you get a minute."],
    ["Looking for that same filter as last time", "unclear", ""],
    ["Vern", "unclear", ""],
  ])("%j is %s", (text, kind, words) => expect(read(text)).toMatchObject({ kind, words }));

  it.each([
    "Thanks, got it.",
    "Thank you!\n\nBeth Rasmussen\nCalder Mill Packaging\n815-555-0188",
    "Sounds good, see you then.",
    "I am out of the office until Monday, January 18, and will answer when I am back.",
    "Your verification code is 482913. It expires in ten minutes.",
    "We received your payment of $1,204.10. Thank you for your business.",
    "Happy new year to everybody at the counter!",
  ])("%j asks for nothing", (text) => expect(read(text)).toMatchObject({ kind: "nothing", words: "" }));

  it.each(["Thanks, got it. Can you also send the big ones?", "Thanks! Still need a price on the pump.", "Out of the office today, call me on the cell."])(
    "but %j does",
    (text) => expect(read(text).kind).not.toBe("nothing"),
  );

  it("finds what it is about in the subject", () => {
    expect(read("see subject. thanks. vern", "2 jugs of 22")).toEqual({ kind: "subject", words: "2 jugs of 22", start: 0, end: 0, picture: null });
    expect(read("thanks, vern", "2 jugs of 22")).toMatchObject({ kind: "subject" });
    expect(read("As per the subject line please", "Fwd: the usual for Bldg 3")).toMatchObject({ kind: "subject", words: "the usual for Bldg 3" });
    // The goods of a list they had an answer to already.
    expect(read("Thanks, got it.", "Re: 2 jugs of 22")).toMatchObject({ kind: "nothing" });
    expect(read("Thanks, got it.", "lunch on friday")).toMatchObject({ kind: "nothing" });
  });

  describe("that goes by a quote or a PO we do not have on file", () => {
    const OURS = "Re: Quote Q-10432 from Pecatonica Supply Co.";
    const NOT_HERE = "No quote on file here goes by that number. Look for it in the ERP, or ask them to send it.";
    const WHICH = "It does not say which quote it is for. Look for an open quote of theirs, or ask them.";

    it.each<[text: string, title: string | undefined, heading: string, words: string, note: string]>([
      ["PO 5512\n\nThanks,\nMike", OURS, "They said yes to Q-10432, PO 5512", "PO 5512", NOT_HERE],
      ["Go ahead with Q-10432", undefined, "They said yes to Q-10432", "Go ahead with Q-10432", NOT_HERE],
      ["Please skip the bushings and send the rest", OURS, "They want changes to Q-10432", "Please skip the bushings and send the rest", NOT_HERE],
      ["Hi Renee, is Q-10432 still good?", undefined, "They ask about Q-10432", "is Q-10432 still good?", NOT_HERE],
      ["Can you hold this for a week?", OURS, "They ask about Q-10432", "Can you hold this for a week?", NOT_HERE],
      ["Call me about this one", OURS, "They name Q-10432", "Call me about this one", NOT_HERE],
      ["PO 5512, thanks", undefined, "They send PO 5512", "PO 5512, thanks", WHICH],
      ["Here is our PO 5512 for the job", undefined, "They send PO 5512", "Here is our PO 5512 for the job", WHICH],
    ])("%j under %j is no chatter", (text, title, heading, words, note) => {
      const left = read(text, title);
      expect(left).toMatchObject({ kind: "number", words });
      expect(leftWords(left)).toEqual({ heading, note });
    });

    it.each<[text: string, title: string | undefined, kind: LeftKind]>([
      ["Thanks, got it.", OURS, "nothing"],
      ["Thank you Renee, received.", OURS, "nothing"],
      ["Thanks for the quick turnaround on PO 5512!", undefined, "nothing"],
      ["We received your payment for PO 5512.", undefined, "nothing"],
      ["Where is PO 5512?", undefined, "question"],
      ["PO 5512 came in short, two boxes are missing", undefined, "waiting"],
      ["See the attached", OURS, "elsewhere"],
      ["Need two of these asap\n\n[Picture in the message: IMG_2231.jpg]", OURS, "picture"],
    ])("while %j under %j is what it says", (text, title, kind) => expect(read(text, title).kind).toBe(kind));
  });

  it("knows where their words stand", () => {
    const text = "Morning Renee.\n\nSee tab 2 for the parts";
    const { start, end } = read(text);
    expect(text.slice(start, end)).toBe("See tab 2 for the parts");
  });

  it("knows where the picture stands that somebody has to look at", () => {
    const text = "Need two of these asap\n\n[Picture in the message: IMG_2231.jpg]\n\nVern";
    const { picture } = read(text);
    expect(text.slice(picture!.start, picture!.end)).toBe("[Picture in the message: IMG_2231.jpg]");
    expect(read("Thanks, got it.").picture).toBeNull();
  });

  it("does not take their words from a mail further down", () => {
    expect(read("Thanks, got it.\n\nOn Tue, Jan 5, 2027 at 9:14 AM Renee Kowalczyk wrote:\n> Are you still looking for the filters?")).toMatchObject({ kind: "nothing" });
  });

  it("tells the ones on the desk this morning apart", () => {
    expect(seed("RFQ-2042").kind).toBe("sales");
    // She orders nothing, and waits for a call.
    expect(seed("RFQ-2033")).toMatchObject({ kind: "waiting", words: expect.stringContaining("I would like someone to call me") });
    expect(seed("RFQ-2048")).toMatchObject({ kind: "question", words: expect.stringContaining("are you guys open") });
  });
});
