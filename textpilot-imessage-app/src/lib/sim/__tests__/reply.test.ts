import { describe, expect, it } from "vitest";
import { readAnswer, type Act, type Answer } from "../reply";
import { normalize } from "../text";

/* What counts as an answer to “want me to?”. The promise that nothing goes out without a yes rests on this. */

const NAMES: Partial<Record<Act, string[]>> = { book: ["osteria lena", "osteria"], send: ["jake"] };
/** A fare that drops is news, not a question. The others were just asked about. */
const read = (text: string, act: Act) => readAnswer(normalize(text), text, act, { names: NAMES[act], asked: act !== "buy" && act !== "erase" });
const each = (texts: string[], act: Act, answer: Answer | undefined) =>
  expect(texts.filter((t) => read(t, act) !== answer).map((t) => `“${t}” reads as ${read(t, act)}`)).toEqual([]);

describe("a yes", () => {
  it("in so many words", () => {
    const yes = ["yes", "Yes!", "yeah", "yep", "sure", "sure thing", "please do", "do it", "go ahead", "go for it", "let’s do it", "absolutely", "why not?", "👍", "👍🏽", "yes yes yes", "I do", "make it happen", "yes please, thanks"];
    for (const act of ["book", "buy", "send"] as const) each(yes, act, "yes");
  });

  it("to a table", () => {
    each(["Book it", "book it please", "book it!!", "yes book it", "ok, book it", "sounds good, book it", "Book Osteria Lena", "reserve the table", "take it", "I’ll take it", "we’ll take it", "grab that one", "lock it in", "yes, that works. book it now", "you can book it", "ok", "perfect", "sounds good", "I want it", "book it for us", "go ahead and book it"], "book", "yes");
  });

  it("to a fare", () => {
    each(["Grab it", "Grab the flight", "buy it", "book it", "get it", "book that flight", "yes grab it", "get the ticket", "I’ll take it", "buy it now", "deal"], "buy", "yes");
  });

  it("to a message", () => {
    each(["Send it", "send", "yes send it", "Send it to Jake", "send it to him", "send it now", "send it off", "ok send that", "send the text", "looks good, send it", "perfect", "good to go", "fire away", "text him"], "send", "yes");
  });

  it("to wiping its memory", () => {
    each(["Yes, forget everything", "forget everything", "yes", "do it", "erase it all"], "erase", "yes");
  });
});

describe("not a yes", () => {
  it("a no", () => {
    const no = ["no", "nope", "nah", "no thanks", "never mind", "cancel that", "forget it", "leave it", "don’t", "please don’t", "Don’t bother", "I don’t want it", "I don’t want to", "actually no", "wait, no", "hmm, no", "ok no", "i changed my mind", "on second thought, no", "not this time", "I’ll pass", "scrap that", "drop it", "I don’t think so", "absolutely not", "I’d rather not", "no way", "no need", "👎", "no, that’s fine", "nah I’m good", "no, it’s ok", "nope, all good"];
    for (const act of ["book", "buy", "send"] as const) each(no, act, "no");
  });

  it("a no that names the thing", () => {
    each(["Don’t book it", "dont book it", "do not book it", "no don't book it", "please don’t book that", "don’t reserve anything", "you don’t need to book it", "could you not book it", "cancel the table", "release the table"], "book", "no");
    each(["don’t grab it", "dont buy it", "don't get that one", "don’t book the flight", "never buy that"], "buy", "no");
    each(["don’t buy it without asking me again"], "buy", "wait");
    each(["Don’t send it", "dont send it", "do not send it", "stop, don’t send anything", "don’t text him", "delete the message", "no don’t send that"], "send", "no");
    each(["don’t forget everything", "wait, don’t"], "erase", "no");
  });

  it("a wait", () => {
    const wait = ["let me think about it", "hold on", "hang on", "one sec", "give me a minute", "not yet", "not now", "maybe later", "I’m not sure", "not sure yet", "ask me tomorrow", "remind me tomorrow", "I’ll let you know", "let me check with Sam", "I need to ask Jake first", "in a bit", "ask me tomorrow at 9", "remind me on Friday", "text me again in an hour"];
    for (const act of ["book", "buy", "send"] as const) each(wait, act, "wait");
    each(["don’t book it yet", "book it later"], "book", "wait");
    each(["don't send that yet", "send it later", "don’t send it until I say so"], "send", "wait");
    // These are errands, whatever else is going on.
    each(["I need to check the oil", "I should look for a new apartment", "I have to ask for a raise"], "book", undefined);
  });

  it("someone else’s job", () => {
    each(["I’ll book it myself", "I already booked it", "Jake can book it", "let Sam book it", "I’ll do it myself", "leave it to me", "I’ve got it covered", "it’s already booked", "my wife will book it", "already done", "we already booked somewhere"], "book", "mine");
    each(["Jake can get there by 8", "Jake can make it at 8", "I already got a haircut", "I already booked a haircut for Tuesday"], "book", undefined);
    each(["I’ll send it myself", "I already sent it", "let Jake send it", "I’ll tell him myself", "I already told him"], "send", "mine");
  });

  it("a question", () => {
    each(["should I book it?", "how do I book it?", "what happens if I book it", "did you book it?", "is it booked?", "can I book it later?", "what does it cost?", "book it?", "is it any good?", "what about parking?", "will you book it?"], "book", "asks");
    each(["did you send it?", "who are you sending it to?", "when does it go"], "send", "asks");
  });

  it("a kind word about it", () => {
    each(["cool", "nice", "awesome", "wow", "wow nice"], "book", "weak");
    each(["cool", "nice", "great", "perfect", "ok", "wow", "sounds good", "love it"], "buy", "weak");
    each(["cool", "nice", "wow"], "send", "weak");
  });

  it("a yes with strings attached", () => {
    each(["book it if they have parking", "book it unless Sam says no", "I’ll book it", "yes but not too late", "book it under Sam’s name", "maybe book it", "I guess so", "book the other one", "take the later one"], "book", "unclear");
    each(["send it to Sam instead", "send it once he answers", "yes but shorter", "send it to everyone he knows", "send it tomorrow at 9"], "send", "unclear");
  });

  it("more than one thing at once", () => {
    // Read clause by clause, further up. On its own, none of these is a yes or a no.
    each(["yes, and text the group", "book it and remind me to call mom at 6", "yes, if they have parking"], "book", "unclear");
    for (const text of ["don’t send it, make it shorter", "not yet, make it shorter", "no, make it funnier"]) expect(["unclear", undefined], text).toContain(read(text, "send"));
  });

  it("something else entirely", () => {
    each(["Get milk", "buy eggs tomorrow", "book a haircut Tuesday at 4", "book dinner for 2 tomorrow at 7", "grab coffee with Sam Friday at 10", "thanks", "hi", "20% tip on 84", "somewhere cheaper", "make it 8", "take me off the list", "add book flights to my list", "I’m vegetarian"], "book", undefined);
    each(["Get milk", "buy eggs tomorrow", "book a haircut Tuesday at 4", "get me a taxi", "take the bins out"], "buy", undefined);
    each(["send me my briefing", "text Mom happy birthday", "remind me to call the bank at 5", "make it shorter"], "send", undefined);
  });
});

it("takes no time over a very long text", () => {
  const started = performance.now();
  for (const word of ["yes ", "right now ", "no ", "ok great ", "don’t ", "book it ", "wait "]) for (const act of ["book", "buy", "send"] as const) read(word.repeat(200), act);
  expect(performance.now() - started).toBeLessThan(400);
});
