import { describe, expect, it } from "vitest";
import { runEngine } from "@/lib/engine";
import { quoteText } from "@/lib/export/quote-email";
import { answerIn, reasonFor, versionNamed, type AnswerKind } from "@/lib/quote-answer";
import type { SourceDoc } from "@/lib/types";
import { BRAND, line, quoteOf } from "./export-fixtures";
import { makeOrder } from "./make-orders";
import { ourPage } from "./our-page";
import { ABOVE_IT, NAMING_IT } from "./quote-answer-said";

/** What a customer says about a quote of ours: yes, no, yes with a change in it, or something we cannot tell. */

const receivedAt = "2027-01-12T10:30:00";
const QUOTE = quoteOf([line(1), line(2, { mpn: "QOB120GFI", description: "BREAKER 1P 20A GFCI", qty: 4 })], { id: "Q-10428" });

const read = (text: string, title = "need a price") => {
  const doc: SourceDoc = { ...makeOrder("P-1", { text, title }).doc, from: null, receivedAt };
  return { doc, result: runEngine({ text, receivedAt }) };
};
const answer = (text: string, quote = QUOTE) => {
  const open = read(text);
  const found = answerIn(open, quote);
  // The words are always theirs, letter by letter.
  expect(text.slice(found.start, found.end).replace(/\s+/g, " ")).toBe(found.words);
  return found;
};
const kindOf = (text: string): AnswerKind => answer(text).kind;

/** The answer above our own quote, the three ways it comes back. */
const paper = quoteText(QUOTE, BRAND);
const over = (say: string): [how: string, text: string][] => [
  ["with marks", `${say}\n\nBeth\n\nOn Tue, Jan 12, 2027 at 9:55 AM Renee Kowalczyk <renee@pecatonicasupply.example> wrote:\n${paper.replace(/^/gm, "> ")}`],
  ["under a heading", `${say}\n\nBeth\n\nFrom: Renee Kowalczyk <renee@pecatonicasupply.example>\nSent: Tuesday, January 12, 2027 9:55 AM\nTo: Beth Rasmussen\nSubject: Quote Q-10428\n\n${paper}`],
  ["pasted in one", `${say}\n\n${paper}`],
];

const YES = [
  "Go ahead with Q-10428. PO 88341.",
  "Q-10428 looks good, cancel the one before it",
  "Q-10428 is approved, please process.",
  "Please enter the order for Q-10428, PO 4471",
  "PO 88341 for quote Q-10428",
  "We'll take Q-10428.",
  "Let's go with Q-10428",
  "Proceed with Q-10428 please. Thanks!",
  "Customer signed off, go ahead and ship Q-10428",
  "We accept your quote Q-10428",
  "Not the cheapest but go ahead with Q-10428",
  "Q-10428 works for us, book it",
  "Go ahead with Q-10428. When will it ship?",
  "Hi Renee,\n\nyes to Q-10428.\n\nThanks\nRick",
  "Release Q-10428, our PO is 7731",
  "We got the job! Please order everything on Q-10428",
  "Could you please process Q-10428 for us, PO 5512?",
  "We'd like to go ahead with Q-10428",
  "Just go ahead with Q-10428",
  "No changes, Q-10428 is good to go",
  "Adelante con la Q-10428, gracias",
];

const NO = [
  "Renee, we went with somebody else on Q-10428. Thanks for the quote.\n\nDenise Okafor\nHalloran & Pike Electric",
  "Q-10428 is too high for us, we will pass this time.\n\nThanks\nDenise Okafor",
  "Q-10428 is too high for us",
  "We lost the job, so Q-10428 is dead.",
  "We are not going to move forward with Q-10428",
  "please cancel Q-10428, the customer went another way",
  "Please cancel Q-10428",
  "Hi Renee, please cancel the whole order Q-10428, job got pulled.",
  "We've decided not to go ahead with Q-10428, sorry",
  "Thanks for Q-10428 but we bought it at Grainger",
  "We found them cheaper somewhere else, so no thanks on Q-10428",
  "Q-10428: no thank you",
  "The customer cancelled the job. Please void Q-10428.",
  "We didn't get the job so we won't need Q-10428",
  "Going to pass on Q-10428",
  "Your price on Q-10428 is way too high. We're going with another supplier.",
  "Kill Q-10428",
  "We no longer need Q-10428",
  "Can you please cancel Q-10428?",
  "Q-10428 looks good but we went with somebody else",
  "It's a no on Q-10428",
];

const CHANGES: [text: string, words: string][] = [
  ["Renee, go ahead with Q-10428. PO 88341. Skip the GFIs though, we found some in the shop.\nRick", "Skip the GFIs though, we found some in the shop."],
  [
    "Go ahead with Q-10428, PO 88341, but make it 12 of the QO120 instead of 10. And hold the GFIs.\nRick",
    "Go ahead with Q-10428, PO 88341, but make it 12 of the QO120 instead of 10. And hold the GFIs.",
  ],
  ["please cancel line 3 on Q-10428", "please cancel line 3 on Q-10428"],
  ["cancel the backorder on Q-10428 and ship the rest", "cancel the backorder on Q-10428 and ship the rest"],
  ["Go ahead with everything on Q-10428 except line 2", "Go ahead with everything on Q-10428 except line 2"],
  ["Q-10428 looks good but make the breakers 12", "Q-10428 looks good but make the breakers 12"],
  ["Hi Renee,\nQ-10428 is good to go. Take the GFIs off please.\nThanks", "Take the GFIs off please."],
  ["Go ahead with the breakers on Q-10428", "Go ahead with the breakers on Q-10428"],
  ["Q-10428: only the breakers please", "Q-10428: only the breakers please"],
  ["Just the breakers on Q-10428 for now", "Just the breakers on Q-10428 for now"],
  ["Can you take the GFIs off Q-10428?", "Can you take the GFIs off Q-10428?"],
  ["Could you please change the ship to on Q-10428", "Could you please change the ship to on Q-10428"],
  ["Swap the GFIs for AFCIs on Q-10428, then go ahead", "Swap the GFIs for AFCIs on Q-10428, then go ahead"],
  ["Approved Q-10428 minus the GFIs", "Approved Q-10428 minus the GFIs"],
  ["Go ahead with Q-10428, but add 2 cans of brakleen", "Go ahead with Q-10428, but add 2 cans of brakleen"],
  ["We went with somebody else on the GFIs, ship the rest of Q-10428", "We went with somebody else on the GFIs, ship the rest of Q-10428"],
  ["We don't need the GFIs on Q-10428 anymore", "We don't need the GFIs on Q-10428 anymore"],
  ["Please requote Q-10428 with 12 breakers", "Please requote Q-10428 with 12 breakers"],
  ["Q-10428 is approved. Please bump the QO120 up to 20.", "Please bump the QO120 up to 20."],
  ["Yes to everything on Q-10428 but the GFIs", "Yes to everything on Q-10428 but the GFIs"],
  ["Adelante con la Q-10428 pero sin los GFI", "Adelante con la Q-10428 pero sin los GFI"],
];

const ASKS = [
  "Any news on Q-10428? You owe me an answer on the panels.",
  "can I still cancel Q-10428?",
  "Is it too late to cancel Q-10428?",
  "Is Q-10428 still good?",
  "Can you do better on Q-10428?",
  "Please don't cancel Q-10428",
  "Did you get my PO for Q-10428?",
  "What is the lead time on Q-10428?",
  "Got Q-10428, thanks. I will let you know.",
  "Q-10428 looks good, let me run it by the boss",
  "Please resend Q-10428",
  "Please send Q-10428 to my boss again",
  "We'll take Q-10428 if you can match 7.90 on the breakers",
  "Don't ship Q-10428 yet",
  "Not ready to go ahead with Q-10428 yet, waiting on the customer",
  "Q-10428 is too high, can you do better?",
  "Hold off on Q-10428 for now",
  "Thanks for Q-10428",
  "Is line 3 on Q-10428 in stock?",
  "Q-10428",
  "What happens if we cancel Q-10428?",
  "Can you ship Q-10428 by Friday?",
  "Please cancel the order before Q-10428",
];

describe("an answer that names a quote", () => {
  it.each(YES)("is a yes: %j", (text) => expect(kindOf(text)).toBe("yes"));
  it.each(NO)("is a no: %j", (text) => expect(kindOf(text)).toBe("no"));
  it.each(CHANGES)("is no plain yes when something changes: %j", (text, words) => expect(answer(text)).toMatchObject({ kind: "changes", words }));
  it.each(ASKS)("is left to a person: %j", (text) => expect(kindOf(text)).toBe("asks"));
});

describe("the words it goes by", () => {
  it.each<[text: string, kind: AnswerKind, words: string]>([
    ["Renee, go ahead with Q-10428. PO 88341.\nRick", "yes", "go ahead with Q-10428."],
    ["Renee, we went with somebody else on Q-10428. Thanks for the quote.\n\nDenise Okafor", "no", "we went with somebody else on Q-10428."],
    ["Good morning Renee, please cancel Q-10428, the customer went another way.\nThanks\nJoan", "no", "please cancel Q-10428, the customer went another way."],
    ["Hi all,\nHope you had a good weekend. Any news on Q-10428?", "asks", "Any news on Q-10428?"],
    ["Thanks for Q-10428\nRick", "asks", "Thanks for Q-10428"],
  ])("leave out greeting and name: %j", (text, kind, words) => expect(answer(text)).toMatchObject({ kind, words }));

  it("run from the first change to the last", () => {
    const { words } = answer("Go ahead with Q-10428. Skip the GFIs. We found some in the shop. And make the breakers 12.\nRick");
    expect(words).toBe("Skip the GFIs. We found some in the shop. And make the breakers 12.");
  });

  it("end where a long one can be read at a glance", () => {
    const { words } = answer(`Skip the GFIs on Q-10428 ${"because the inspector wants something else ".repeat(12)}and so on`);
    expect(words.length).toBeLessThanOrEqual(240);
    expect(words.endsWith(" ")).toBe(false);
  });
});

describe("an answer above our own quote", () => {
  it.each<[say: string, kind: AnswerKind]>([
    ["Yes please.", "yes"],
    ["Looks good, PO 5512.", "yes"],
    ["Yep go.", "yes"],
    ["Ok send it.", "yes"],
    ["Approved.", "yes"],
    ["That works, ship it all.", "yes"],
    ["We'll take it.", "yes"],
    ["Yes, please order. PO 5512", "yes"],
    ["Yes please, and add 2 cans of brakleen.", "changes"],
    ["Yes, PO 5512. Also 2 cans of brakleen.", "changes"],
    ["Approved, plus 2 cans of brakleen.", "changes"],
    ["We'll take it. Throw in 2 cans of brakleen.", "changes"],
    ["Looks good. Need 2 cans of brakleen with that.", "changes"],
    ["Yes but skip the bushings.", "changes"],
    ["Yes, all but the sheaves.", "changes"],
    ["Yes, everything except the sheaves.", "changes"],
    ["OK on the belts, hold the rest.", "changes"],
    ["Just the belts please.", "changes"],
    ["Belts only for now.", "changes"],
    ["Yes to line 1. Line 2 is too high.", "changes"],
    ["Yes for line 1 and 2, no on line 3.", "changes"],
    ["We'll take lines 1 and 3.", "changes"],
    ["Go ahead with line 1 only.", "changes"],
    ["Yes, but make the breakers 12.", "changes"],
    ["Yes but only 2 of the belts.", "changes"],
    ["Yes to everything, but we only need 6 breakers.", "changes"],
    ["Good to go except line 2, found one here.", "changes"],
    ["Take off the bushings and send the rest.", "changes"],
    ["Can you do better on the sheaves? The rest is fine.", "asks"],
    ["Not yet, waiting on the customer.", "asks"],
    ["Too high, we'll pass.", "no"],
    ["Going with somebody else on this one, thanks.", "no"],
  ])("goes by their words and not by ours: %j", (say, kind) => {
    for (const [how, text] of over(say)) expect([how, kindOf(text)]).toEqual([how, kind]);
  });

  it("is nothing we can tell when they only send it back", () => {
    expect(kindOf(paper)).toBe("asks");
  });
});

describe("the subject is part of the message", () => {
  const under = (title: string, text: string) => answerIn(read(text, title), QUOTE);

  it("so a PO number under our own subject is a yes", () => {
    expect(under("Re: Quote Q-10428 from Pecatonica Supply Co.", "PO 5512\n\nThanks,\nMike")).toMatchObject({ kind: "yes", words: "PO 5512" });
  });

  it.each<[title: string, text: string, kind: AnswerKind, words: string]>([
    ["Approved: Quote Q-10428", "Thanks,\nMike", "yes", "Approved: Quote Q-10428"],
    ["RE: Quote Q-10428 is a go, PO 5512", "Sent from my iPhone", "yes", "Quote Q-10428 is a go, PO 5512"],
    ["Fwd: Please cancel Q-10428", "", "no", "Please cancel Q-10428"],
    ["Q-10428 ok but skip the GFIs", "thx", "changes", "Q-10428 ok but skip the GFIs"],
  ])("and is read where the rest says nothing: %j", (title, text, kind, words) => {
    // No place in the text belongs to these words, so there is nothing to mark.
    expect(under(title, text)).toEqual({ kind, words, start: 0, end: 0 });
  });

  it.each([
    ["Re: 10 QO120, approved by Bob (quote Q-10428)", "Thanks"],
    ["RE: Quote Q-10428", "See attached"],
    ["Quote Q-10428, revision 2", "thanks"],
    ["Q-10428 approved.pdf", "thanks"],
  ])("but not where the words are ours, or the name of a file: %j", (title, text) => expect(under(title, text).kind).toBe("asks"));

  it("and the message itself has the last word", () => {
    expect(under("Approved: Quote Q-10428", "Sorry, we went with somebody else.").kind).toBe("no");
  });
});

describe("our own page sent back", () => {
  it.each<[say: string, kind: AnswerKind, words: string]>([
    ["Renee,\n\nGo ahead please, PO 5512.", "yes", "Go ahead please, PO 5512."],
    ["Signed copy attached.", "yes", "Signed copy attached."],
    ["Here is the signed quote", "yes", "Here is the signed quote"],
    ["Signed and attached, thanks", "yes", "Signed and attached, thanks"],
    ["We signed it, see attached.", "yes", "We signed it, see attached."],
    ["Go ahead, but make line 1 20 instead of 10 and leave out the GFIs.", "changes", "Go ahead, but make line 1 20 instead of 10 and leave out the GFIs."],
    ["Can you send me a signed copy?", "asks", "Can you send me a signed copy?"],
    ["Signed copy to follow tomorrow", "asks", "Signed copy to follow tomorrow"],
    ["Still needs to be signed by the owner", "asks", "Still needs to be signed by the owner"],
  ])("goes by what they wrote above it: %j", (say, kind, words) => {
    expect(answer(`${say}\n\nThanks,\nMike\n\n${ourPage("Q-10428")}`)).toMatchObject({ kind, words });
  });

  it("says nothing by itself, and none of our words pass for theirs", () => {
    expect(answer(ourPage("Q-10428"))).toEqual({ kind: "asks", start: 0, end: 0, words: "" });
    expect(answer(ourPage("Q-10428").split("\n").slice(1).join("\n"))).toEqual({ kind: "asks", start: 0, end: 0, words: "" });
  });

  it("nor the paper and the mail of a quote they ordered, which say that we have the order", () => {
    const TO_ORDER = /To order, reply with a go-ahead, call 815-555-0140 and ask for Renee, ( +Subtotal .*)\nor sign below and send this page back\./;
    const ordered = ourPage("Q-10428").replace(TO_ORDER, "We have your order, PO 4471. With a question, call 815-555-0140 $1\nand ask for Renee.");
    expect(ordered).toContain("We have your order, PO 4471.");
    expect(answer(ordered)).toEqual({ kind: "asks", start: 0, end: 0, words: "" });
    const mail = "Your quote is attached: 2 lines, $143.38, good through Feb 11.\n\nWe have your order, PO 4471. With a question, call me at 815-555-0140.";
    expect(answer(mail).words).toBe("");
    expect(answer("Can you ship it today?\n\nWe have your order, PO 4471. With a question, call me at 815-555-0140.").words).toBe("Can you ship it today?");
  });

  it("while an order of their own is read when the mail around it says nothing", () => {
    expect(answer("See attached.\n\nMike\n\n[Attached: PO 5512.pdf]\nPURCHASE ORDER 5512\nPlease process per quote Q-10428")).toMatchObject({ kind: "yes" });
    // What a form threatens in small type is nobody's goodbye.
    expect(answer("See attached.\n\nMike\n\n[Attached: PO 5512.pdf]\nPURCHASE ORDER 5512\nWe cancel this order if goods are late").kind).not.toBe("no");
  });
});

describe("goods in the answer", () => {
  it("make a yes a change, unless they are the goods of the quote", () => {
    const same = quoteOf([line(1, { qty: 10 })], { id: "Q-10428" });
    expect(answer("Go ahead with Q-10428, 10 QO120", same).kind).toBe("yes");
    expect(answer("Go ahead with Q-10428, 12 QO120", same).kind).toBe("changes");
    expect(answer("Go ahead with Q-10428, 10 QO120", QUOTE).kind).toBe("changes");
  });

  it.each([
    ["Go ahead with Q-10428, PO 7781. Also need\n6 QO120\n\nMike", "Go ahead with Q-10428, PO 7781. Also need 6 QO120"],
    ["Hi Renee,\nabout Q-10428, we also need\n6 QO120\n2 QO230\n\nMike", "about Q-10428, we also need 6 QO120 2 QO230"],
    ["6 QO120 on top please. The rest is fine, go ahead with Q-10428.", "6 QO120 on top please. The rest is fine, go ahead with Q-10428."],
  ])("are told with the yes they come with, or with what leads to them: %j", (text, words) => {
    expect(answer(text, QUOTE)).toMatchObject({ kind: "changes", words });
  });

  it("are found as fast in a list as long as they come", () => {
    const long = read(`Renee, this is for quote Q-10428\n${"10 QO120\n".repeat(1400)}`);
    const start = performance.now();
    expect(answerIn(long, QUOTE).kind).not.toBe("yes");
    expect(performance.now() - start).toBeLessThan(700);
  }, 40_000);

  it("and not where they say themselves what is to change", () => {
    expect(answer("Go ahead with Q-10428. PO 7781.\nMake it 6 QO120", QUOTE)).toMatchObject({ kind: "changes", words: "Make it 6 QO120" });
  });
});

describe("the version they speak of", () => {
  it.each([
    ["Go ahead with Q-10428 rev 1, PO 5512", 1],
    ["Hi Renee,\nRevision #2 is the one we want.\nGo ahead.", 2],
    ["go ahead per Rev. 1 please", 1],
    ["We go with your original quote, PO 5512", 1],
    ["go ahead at the old price", "earlier"],
    ["Go ahead with Q-10428, PO 5512", null],
    ["Go ahead with Q-10428. Drawing E-101 rev 3 goes with it", null],
    ["Go ahead\n\nOn Tue, Jan 12, 2027 Renee Kowalczyk wrote:\n> Quote Q-10428, revision 1", null],
  ])("is told by their own words: %j", (text, version) => {
    expect(versionNamed({ title: "Re: Quote Q-10428", text })).toBe(version);
  });

  it("or by the subject they wrote", () => {
    expect(versionNamed({ title: "PO 5512 for Q-10428 rev 1", text: "See subject" })).toBe(1);
  });
});

describe("two quotes in one message", () => {
  const text = "Cancel Q-10428 and go ahead with Q-10432. PO 5512";
  it("are answered one by one", () => {
    expect(answer(text, QUOTE).kind).toBe("no");
    expect(answer(text, { ...QUOTE, id: "Q-10432" }).kind).toBe("yes");
  });
  it("and a quote goes by its earlier number too", () => {
    expect(answer("Cancel Q-10421", { ...QUOTE, formerIds: ["Q-10421"] }).kind).toBe("no");
  });
});

describe("sentences the patterns were not made from", () => {
  const belts = quoteOf([line(1), line(2, { mpn: "QOB120GFI", description: "BREAKER 1P 20A GFCI", qty: 4 }), line(3, { mpn: "B68", description: "V-BELT", qty: 6 })], { id: "Q-10428" });
  const under = `\n\nBeth Rasmussen\nCalder Mill\n\nFrom: Renee Kowalczyk <renee@pecatonicasupply.example>\nSent: Tuesday, January 12, 2027 9:55 AM\nTo: Beth Rasmussen\nSubject: Quote Q-10428\n\n${quoteText(belts, BRAND)}`;
  const wrong = (kind: string, said: string[], rest = "") => said.filter((one) => answerIn(read(one + rest), belts).kind !== kind);

  it.each(Object.entries(NAMING_IT))("that name the quote are a %s", (kind, said) => expect(wrong(kind, said)).toEqual([]));
  it.each(Object.entries(ABOVE_IT))("that stand above it are a %s", (kind, said) => expect(wrong(kind, said, under)).toEqual([]));
});

describe("why a quote is lost", () => {
  it.each([
    ["Q-10428 is too high for us, we will pass this time.", "Price"],
    ["We found them cheaper somewhere else", "Price"],
    ["We lost the job, so Q-10428 is dead.", "Job cancelled or on hold"],
    ["please cancel Q-10428, the customer went another way.", "Job cancelled or on hold"],
    ["we went with somebody else on Q-10428.", "Another reason"],
    ["We are not going to move forward with Q-10428", "Another reason"],
    ["You took too long, we went with somebody else", "Too slow"],
  ])("is what comes closest to their words: %j", (words, reason) => expect(reasonFor(words)).toBe(reason));
});
