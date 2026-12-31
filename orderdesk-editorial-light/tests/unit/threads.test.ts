import { describe, expect, it } from "vitest";
import { checksOf, linesOf, read, remarksOf } from "./engine-lines";

/** Which message of a thread is the order, and whether they still want what an older one asks for. */

const OUTLOOK = "From: Renee Kowalczyk\nSent: Tuesday, January 5, 2027 9:14 AM\nTo: Jim Stroud\nSubject: RE: fuses";
const PHONE = "On Tue, Jan 5, 2027 at 9:14 AM Renee Kowalczyk wrote:";
const QUOTE = "12 FRN-R-30 @ 6.10\n3 D222N @ 210.00";
const THEIRS = "From: Jim Stroud <jim@stroudhvac.example>\nSent: Tuesday, January 5, 2027 9:14 AM\nTo: Counter\nSubject: breakers\n\n4 QO120\n3 QO230";
const LIST = ["4 QO120", "3 QO230"];
const over = (said: string, older = THEIRS) => `${said}\n\n${older}`;

describe("our own quote below their words", () => {
  it("is no order, however the mail program shows who wrote it", () => {
    for (const header of [OUTLOOK, PHONE, "From: Renee Kowalczyk <quotes@pecatonicasupply.example>\nSent: Tuesday, January 5, 2027 9:14 AM\nTo: Jim Stroud\nSubject: RE: fuses", "From: Kowalczyk, Renee\nSent: Tuesday, January 5, 2027 9:14 AM\nTo: Jim Stroud"]) {
      for (const said of ["We went with someone else.", "Thanks Renee, let me check with my boss.", "Can you send me the cut sheets on these?", "Looks good, let me run it by Kurt", "not approved yet, stand by", "Did you guys ship this"]) {
        expect(linesOf(over(said, `${header}\n\n${QUOTE}`)), `${said} ${header}`).toEqual([]);
      }
    }
  });

  it("is the order once they take it", () => {
    for (const said of ["Go ahead with this please.", "Looks good, ship it", "Approved, PO 4471"]) {
      expect(linesOf(over(said, `${OUTLOOK}\n\n${QUOTE}`)), said).toEqual(["12 FRN-R-30", "3 D222N"]);
    }
  });

  it("is told by how it is written when nobody knows the name", () => {
    const quote = "On Tue, Jan 5, 2027 at 9:14 AM Counter Desk wrote:\n\nHi Jim, here is your quote, valid for 30 days:\n12 FRN-R-30 @ 6.10 ea, in stock\n3 D222N @ 210.00 ea, in stock";
    expect(linesOf(over("We'll think about it.", quote))).toEqual([]);
    expect(linesOf(over("Go ahead with this please.", quote))).toEqual(["12 FRN-R-30", "3 D222N"]);
  });

  it("is not read from a man at the customer's who writes prices into his list", () => {
    const boss = "From: Dale Stroud <dale@stroudhvac.example>\nSent: Tuesday, January 5, 2027 9:14 AM\nTo: Jim Stroud\nSubject: breakers\n\nGet these from the supply house:\n4 QO120 at 9.50\n3 QO230 at 21";
    expect(linesOf(over("see below", boss))).toEqual(LIST);
  });
});

describe("an older list of theirs", () => {
  it.each([
    "did you get this?",
    "Any word on this?",
    "Following up on the below",
    "please order these",
    "Kurt approved it",
    "Mike's answers are in caps:",
    "me puedes cotizar esto?",
    "PO 88140 for this, will pick up at noon",
    "Do you have these in Madison?",
    "Go ahead and order.",
    "Can I get a price on these?",
    "need these by Friday",
    "still need these",
    "??",
    "Bump",
    "PO is 4471",
    "quote attached below",
    "",
    "Hi Renee,",
    "Thanks,\nJim",
    "Sent from my iPhone",
  ])("is what they ask for: %s", (said) => {
    const text = over(said);
    expect(linesOf(text)).toEqual(LIST);
    expect(checksOf(text)).toEqual([[], []]);
  });

  it.each([
    "Got the parts, thanks for the quick turnaround. All good here.",
    "We already bought these somewhere else, please ignore.",
    "We went with someone else.",
    "Everything showed up this morning, thank you!",
    "Thanks!",
    "Thank you, talk soon",
    "Received, thx",
    "Found some at the other branch so we are all set",
    "Get these from Graybar instead",
    "Got em. thx bud",
    "we lost that job",
    "ya los compramos en otro lado, gracias",
  ])("is over and done with: %s", (said) => {
    const text = over(said);
    expect(linesOf(text)).toEqual([]);
    expect(read(text).ignored.map(({ reason }) => reason)).toContain("Older message in the thread");
  });

  it("is over, and what they ask instead is handed on", () => {
    const asks = (said: string) => remarksOf(over(said));
    expect(linesOf(over("What was the tracking number for these?"))).toEqual([]);
    expect(asks("What was the tracking number for these?")).toEqual(["papers: What was the tracking number for these?"]);
    expect(linesOf(over("Can you send me the invoice for this one?"))).toEqual([]);
    expect(asks("Can you send me the invoice for this one?")).toHaveLength(1);
    expect(linesOf(over("Two of these were damaged, need a credit"))).toEqual([]);
    expect(asks("Two of these were damaged, need a credit")).toHaveLength(1);
  });

  it("is read and held when nobody can tell, with one question for all of it", () => {
    for (const said of ["Talked to Kurt about this one, he is out until Thursday.", "Jim is at the Elm St job today", "Sorry wrong list", "not approved yet, stand by", "Hey Renee hope you had a good weekend. Weather has been something else."]) {
      const text = over(said);
      expect(linesOf(text), said).toEqual(LIST);
      expect(checksOf(text), said).toEqual([["qty-unclear"], []]);
      expect(read(text).lines[0].issues.map(({ message }) => message), said).toContain("This list is from their message of January 5. Do they want it now?");
    }
  });

  it("says so without a date when there is none", () => {
    const text = "Talked to Kurt about this one.\n\n> 4 QO120\n> 3 QO230";
    expect(read(text).lines[0].issues.map(({ message }) => message)).toContain("This list is from an older message. Do they want it now?");
  });
});

describe("our own words on top", () => {
  it("leave the order below to be read", () => {
    const text = `From: Renee Kowalczyk <quotes@pecatonicasupply.example>\nTo: Tomas Reyes\nSubject: FW: breakers\n\nTomas, can you take this one?\n\n${THEIRS}`;
    expect(linesOf(text)).toEqual(LIST);
  });
});
