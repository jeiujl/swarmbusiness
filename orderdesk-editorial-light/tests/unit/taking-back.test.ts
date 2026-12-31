import { describe, expect, it } from "vitest";
import { checksOf, linesOf, read, remarksOf, struckOf } from "./engine-lines";

/** What takes a line off the order again, and what only sounds like it. */

const LIST = "6 QO120\n2 QO230\n4 HOM250";

describe("goods they name and do not want after all", () => {
  it.each<[text: string, kept: string[], struck: string[]]>([
    [`${LIST}\nscratch the HOM250`, ["6 QO120", "2 QO230"], ["4 HOM250 taken-back: scratch the HOM250"]],
    [`${LIST}\nActually we don't need the QO230 for this job.`, ["6 QO120", "4 HOM250"], ["2 QO230 taken-back: Actually we don't need the QO230 for this job"]],
    [`${LIST}\nplease remove the QO230 from this order, thx`, ["6 QO120", "4 HOM250"], ["2 QO230 taken-back: please remove the QO230 from this order"]],
    [`6 QO120, 2 QO230, don't need the QO230, we have plenty`, ["6 QO120"], ["2 QO230 taken-back: don't need the QO230"]],
    [`${LIST}\nscratch QO230`, ["6 QO120", "4 HOM250"], ["2 QO230 taken-back: scratch QO230"]],
    [`${LIST}\nthe QO230 we no longer need`, ["6 QO120", "4 HOM250"], ["2 QO230 taken-back: the QO230 we no longer need"]],
    [`${LIST}\nya no necesito el HOM250`, ["6 QO120", "2 QO230"], ["4 HOM250 taken-back: ya no necesito el HOM250"]],
    [`${LIST}\nquita los QO230 por favor`, ["6 QO120", "4 HOM250"], ["2 QO230 taken-back: quita los QO230 por favor"]],
    [`need 6 QO120 2 QO230 and 4 HOM250 leave off the HOM250`, ["6 QO120", "2 QO230"], ["4 HOM250 taken-back: leave off the HOM250"]],
    [`${LIST}\nkill the 230`, ["6 QO120", "4 HOM250"], ["2 QO230 taken-back: kill the 230"]],
    [`${LIST}\nnot the QO230, sorry`, ["6 QO120", "4 HOM250"], ["2 QO230 taken-back: not the QO230"]],
    [`${LIST}\nWe do need the QO230 but not the QO120`, ["2 QO230", "4 HOM250"], ["6 QO120 taken-back: not the QO120"]],
    ["12 FRN-R-30\n3 D222N\nWe're good on the fuses, found a box", ["3 D222N"], ["12 FRN-R-30 taken-back: We're good on the fuses"]],
    // Before the list as well as behind it, and only that one.
    [
      "Hi, please quote the below, we do not need the wire nuts, we have plenty.\n- 6 HOM120CAFI\n- 2 HOM115CAFI\n- 2 boxes yellow wire nuts",
      ["6 HOM120CAFI", "2 HOM115CAFI"],
      ["2 30-074 taken-back: we do not need the wire nuts"],
    ],
    ["Morning, skip the QO230 on this one, Dave had some.\n\n6 QO120\n2 QO230\n4 HOM250", ["6 QO120", "4 HOM250"], ["2 QO230 taken-back: skip the QO230 on this one"]],
  ])("%s", (text, kept, struck) => {
    expect(struckOf(text)).toEqual(struck);
    expect(linesOf(text)).toEqual(kept);
  });

  it.each<[text: string, words: string]>([
    ["2 QO230 (never mind)", "(never mind)"],
    ["2 QO230 (nvm, found one)", "(nvm, found one)"],
    ["1 T6 thermostat (we have one, never mind)", "(we have one, never mind)"],
    ["2 QO230 (already got these, skip it)", "(already got these, skip it)"],
    ["2 QO230, nevermind found one", "nevermind found one"],
    ["2 QO230 nevermind we have one", "nevermind we have one"],
    ["2 QO230 - scratch that", "scratch that"],
  ])("goes with a word behind it: %s", (line, words) => {
    const text = `6 QO120\n${line}`;
    expect(linesOf(text)).toEqual(["6 QO120"]);
    expect(struckOf(text)[0]).toContain(`: ${words}`);
  });

  it.each(["2 QO230 (have one)", "2 QO230 (have one already)", "2 QO230, never mind the packaging", "2 QO230, never mind the brand"])(
    "stays when that is not what they say: %s",
    (line) => expect(linesOf(`6 QO120\n${line}`)).toEqual(["6 QO120", "2 QO230"]),
  );

  it("takes all of them when they say so and several fit", () => {
    const list = "4 QO120\n3 QO330\n2 QO230\n1 QO360";
    expect(linesOf(`${list}\ndon't need the 3 pole ones`)).toEqual(["4 QO120", "2 QO230"]);
    expect(struckOf(`${list}\ndon't need the 3 pole ones`)).toHaveLength(2);
    expect(struckOf(`2 boxes yellow wire nuts\n4 QO120\n1 box red wire nuts\nforget the wire nuts`)).toHaveLength(2);
  });

  it("asks when they mean one and several fit", () => {
    const text = "4 QO130\n2 QO230\n1 QO330\nscratch the 30 amp breaker";
    expect(struckOf(text)).toEqual([]);
    expect(checksOf(text).flat()).toEqual(["qty-unclear"]);
    expect(read(text).lines.flatMap(({ issues }) => issues.map(({ message }) => message)).join()).toContain("“scratch the 30 amp breaker”");
  });

  it("goes on over an and, and stops at the next thing they ask for", () => {
    expect(linesOf(`${LIST}\nscratch the QO230 and the HOM250`)).toEqual(["6 QO120"]);
    expect(linesOf("6 QO120\n2 boxes yellow wire nuts\n1 250' roll 12/2 romex\ndon't need the wire nuts or the romex")).toEqual(["6 QO120"]);
    expect(linesOf(`${LIST}\nscratch the QO230 and add 3 QO260`)).toEqual(["6 QO120", "4 HOM250", "3 QO260"]);
  });

  it("takes off as many as they say", () => {
    const text = `${LIST}\ntake 2 of the QO120 off`;
    expect(struckOf(text)).toEqual([]);
    expect(linesOf(text)).toEqual(["4 QO120", "2 QO230", "4 HOM250"]);
    expect(checksOf(text)[0]).toEqual(["qty-unclear"]);
    expect(struckOf(`${LIST}\nscratch the 2 QO230`)).toHaveLength(1);
  });

  it("counts the lines when they do", () => {
    expect(linesOf(`${LIST}\nscratch the second one`)).toEqual(["6 QO120", "4 HOM250"]);
    expect(linesOf(`${LIST}\nplease delete line 3`)).toEqual(["6 QO120", "2 QO230"]);
    expect(linesOf(`${LIST}\nnvm the last two`)).toEqual(["6 QO120"]);
  });
});

describe("that, it and this one", () => {
  it.each<[text: string, kept: string[]]>([
    ["4 QO120\n2 QO230\nscratch that last one", ["4 QO120"]],
    ["4 QO120\n2 QO230\nscratch that", ["4 QO120"]],
    ["4 QO120, 2 QO230 nvm", ["4 QO120"]],
    ["4 QO120\n2 QO230 - never mind that one", ["4 QO120"]],
    ["4 QO120. 2 QO230, forget it, found some.", ["4 QO120"]],
    ["4 QO120\n2 QO230 don't need those", ["4 QO120"]],
    ["4 QO120\n2 QO230\nborra eso", ["4 QO120"]],
    ["6 QO120, scratch that 8 QO120", ["8 QO120"]],
    // They changed the count, not their mind.
    ["4 QO120\n2 QO230\nscratch that, make it 5", ["4 QO120", "5 QO230"]],
    ["4 QO120\n2 QO230\nscratch that\n6 QO130", ["4 QO120", "6 QO130"]],
  ])("%s", (text, kept) => {
    expect(linesOf(text)).toEqual(kept);
  });

  it("is nothing when it stands after something else", () => {
    expect(linesOf("4 QO120\n2 QO230\n\nIs Mike in on Saturday? Never mind that.")).toEqual(["4 QO120", "2 QO230"]);
  });
});

describe("words about something else than goods", () => {
  it.each([
    "Do not need delivery, will pick up.",
    "Don't need any substitutes please.",
    "If you don't need a PO number just ship it.",
    "Never mind the mess, typed this in the truck",
    "Do not need a quote, just ship it",
    "we don't need the invoice copy on these",
    "forget the small talk lol",
    "Skip the paperwork, Tony will sign for it",
    "dont need a callback",
    "no necesito entrega, paso por ellos",
    "Don't need them delivered",
    "cancel my 3pm with Renee",
    "drop them at the back door",
    "I forget what we paid last time",
  ])("leaves the list alone: %s", (said) => {
    expect(struckOf(`${LIST}\n${said}`)).toEqual([]);
    expect(linesOf(`${LIST}\n${said}`)).toEqual(["6 QO120", "2 QO230", "4 HOM250"]);
    expect(linesOf(`${said}\n\n${LIST}`)).toEqual(["6 QO120", "2 QO230", "4 HOM250"]);
  });

  it("is when the goods are due", () => {
    for (const text of ["6 QO120, don't need it till Friday", "6 QO120. We don't need them until Friday.", "6 QO120 but dont need the QO120 before friday", "6 QO120, do not need these right away"]) {
      expect(linesOf(text), text).toEqual(["6 QO120"]);
      expect(struckOf(text), text).toEqual([]);
    }
  });

  it("is a remark when it could be about goods and none of these fit", () => {
    const text = `${LIST}\nwe don't need the belts after all`;
    expect(linesOf(text)).toHaveLength(3);
    expect(remarksOf(text)).toEqual(["change: we don't need the belts after all"]);
  });
});

describe("goods that only look like the ones they name", () => {
  it.each([
    ["4 disconnects 60a 3r non fused\n6 QO120\ncancel all the 2in pvc", ["4 DU222RB", "6 QO120"]],
    ["6 QO120\n10 sticks 1/2 emt\ndon't need the 3/4 emt", ["6 QO120", "10 EMT-050"]],
    ["12 FRN-R-30\n6 QO120\nscratch the 60 amp fuses", ["12 FRN-R-30", "6 QO120"]],
  ])("stay on the order, and the words go to a person: %s", (text, lines) => {
    expect(linesOf(text)).toEqual(lines);
    expect(struckOf(text)).toEqual([]);
    expect(remarksOf(text)).toEqual([expect.stringMatching(/^change: /)]);
  });

  it.each([
    ["6 QO120, not the QO120CAFI", ["6 QO120"]],
    ["4 QO120 not QO230", ["4 QO120"]],
    ["6 QO120\n4 HOM250\nno QO230 today", ["6 QO120", "4 HOM250"]],
  ])("are only ruled out when nobody asked for them, and leave nothing open: %s", (text, lines) => {
    expect(linesOf(text)).toEqual(lines);
    expect(struckOf(text)).toEqual([]);
    expect(remarksOf(text)).toEqual([]);
  });

  it("go when somebody did ask for them, by whatever name", () => {
    expect(struckOf("2 30 amp 2 pole QO\n6 QO120\nnot the QO230, sorry")).toEqual(["2 QO230 taken-back: not the QO230"]);
    expect(linesOf("6 QO120, 2 QO230, 4 HOM250, not the QO230 or the HOM250")).toEqual(["6 QO120"]);
    expect(linesOf("Not the QO230 this time.\n\n6 QO120\n2 QO230")).toEqual(["6 QO120"]);
  });

  it("are no second line when they only come up again", () => {
    for (const said of ["please pull the QO230 and have it ready", "The QO230 is what I need most", "Do you have the QO230 in Rockford?"]) expect(linesOf(`${LIST}\n${said}`), said).toHaveLength(3);
  });
});

describe("words with an if, a question or somebody else's order in them", () => {
  it.each([
    "skip it if it's not in stock",
    "If the QO230 is backordered, scratch it",
    "drop the QO230 if you can't get it this week",
    "should we skip the QO230?",
    "scratch the QO230 from Monday's order",
  ])("keeps the line and hands on the words: %s", (said) => {
    const text = `${LIST}\n${said}`;
    expect(struckOf(text)).toEqual([]);
    expect(linesOf(text)).toEqual(["6 QO120", "2 QO230", "4 HOM250"]);
    expect(remarksOf(text)).toHaveLength(1);
  });

  it("still takes a polite if for a yes", () => {
    for (const said of ["If it's not too late, scratch the QO230", "scratch the QO230 if you can", "if you haven't pulled it yet please drop the QO230"]) {
      expect(linesOf(`${LIST}\n${said}`), said).toEqual(["6 QO120", "4 HOM250"]);
    }
  });
});

describe("do not forget", () => {
  it.each<[text: string, lines: string[]]>([
    ["4 QO120. Please don't forget 2 boxes of 76B.", ["4 QO120", "2 30-076"]],
    ["4 QO120. Can't forget the 2 rolls of 12/2 romex.", ["4 QO120", "2 NM-B 12/2"]],
    ["Don't forget the red wire nuts, 2 boxes.", ["2 30-076"]],
    ["4 QO120\n3 QO230\nPlease don't skip the QO230 like last time", ["4 QO120", "3 QO230"]],
    ["4 QO120\nand dont let me forget 2 QO230", ["4 QO120", "2 QO230"]],
    ["4 QO120\nno olvides 2 QO230 por favor", ["4 QO120", "2 QO230"]],
    ["4 QO120\nDo not leave off the 3 QO260 again", ["4 QO120", "3 QO260"]],
    ["4 QO120\n3 QO230\nplease do not cancel the QO230", ["4 QO120", "3 QO230"]],
  ])("%s", (text, lines) => {
    expect(struckOf(text)).toEqual([]);
    expect(linesOf(text).map((line) => line.replace(/NM-?B.*12.?2.*/, "NM-B 12/2"))).toEqual(lines);
  });
});

describe("goods under a no", () => {
  it("are struck like any others", () => {
    expect(struckOf("6 QO120\n2 QO230\n\nPlease take off the following:\n2 QO230")).toHaveLength(1);
    expect(linesOf("6 QO120\n2 QO230\n\nPlease take off the following:\n2 QO230")).toEqual(["6 QO120"]);
    expect(linesOf("Need these:\n6 QO120\n2 QO230\n\nDon't need these:\n4 HOM250\n1 QO330")).toEqual(["6 QO120", "2 QO230"]);
    expect(struckOf("Need these:\n6 QO120\n2 QO230\n\nDon't need these:\n4 HOM250\n1 QO330")).toHaveLength(2);
  });
});

describe("goods they only want later", () => {
  it.each([
    "4 QO120\n6 QO230 not needed until the 15th",
    "4 QO120\n6 QO230 (don't need these till Friday)",
    "4 QO120\n6 QO230, won't need these before the 15th",
    "4 QO120\n6 QO230 - not needed before Friday",
  ])("stay on the order: %s", (text) => {
    expect(linesOf(text)).toEqual(["4 QO120", "6 QO230"]);
    expect(struckOf(text)).toEqual([]);
  });
});

describe("what they turn out to have", () => {
  it.each([
    ["4 QO120\n2 QO230\n1 QO330\n\nwait I already have the 330", ["4 QO120", "2 QO230"], "wait I already have the 330"],
    ["4 QO120\n2 QO230\nwe have plenty of the 230s", ["4 QO120"], "we have plenty of the 230s"],
    ["4 QO120\n2 QO230\nJerry says no on the 230", ["4 QO120"], "says no on the 230"],
    ["Necesito 4 QO120 y 2 QO230. El QO230 ya no lo necesito", ["4 QO120"], "El QO230 ya no lo necesito"],
    ["4 QO120\n2 QO230\nalready got the QO230 from Dave", ["4 QO120"], "already got the QO230 from Dave"],
  ])("comes off, and a person agrees: %s", (text, wanted, words) => {
    expect(linesOf(text)).toEqual(wanted);
    expect(struckOf(text)).toHaveLength(1);
    expect(struckOf(text)[0]).toContain(words.split(" ").at(-1)!);
  });

  it.each([
    "We already have the panel, need 4 QO120 for it",
    "4 QO120\nwe already have the wire",
    "4 QO120, already have an account with you",
    "4 QO120, already have wire",
    "4 QO120, got the invoice for the last ones",
    "4 QO120, we already have the rough-in done",
    "4 QO120\nForget what I said about the QO120, we do need them",
    "4 QO120\nhe said no to the first price",
  ])("is nothing on this list: %s", (text) => {
    expect(linesOf(text)).toEqual(["4 QO120"]);
    expect(struckOf(text)).toEqual([]);
  });
});

describe("a bare number", () => {
  it.each([
    ["4 QO120\n2 QO230\nscratch the 230", ["4 QO120"]],
    ["4 QO120\n2 QO230\ndon't need the 230", ["4 QO120"]],
    ["4 HOM250\n2 QO230\nskip the 250", ["2 QO230"]],
    ["4 QO120\n2 QO230\ntake the 120 off", ["2 QO230"]],
  ])("means the part that has it: %s", (text, wanted) => {
    expect(linesOf(text)).toEqual(wanted);
    expect(struckOf(text)).toHaveLength(1);
  });

  it("is handed on when no part has it", () => {
    expect(linesOf("4 QO120\n2 QO230\nscratch the 460")).toEqual(["4 QO120", "2 QO230"]);
    expect(remarksOf("4 QO120\n2 QO230\nscratch the 460")).toEqual(["change: scratch the 460"]);
  });

  it("asks when more than one has it", () => {
    const text = "4 QO230\n2 HOM230\nscratch the 230";
    expect(linesOf(text)).toHaveLength(2);
    expect(checksOf(text).flat()).toContain("qty-unclear");
  });
});

describe("all but one", () => {
  it.each([
    ["4 QO120\n2 QO230\n1 QO330\ngo ahead with all but the QO230", ["4 QO120", "1 QO330"]],
    ["4 QO120\n2 QO230\n1 QO330\nsend everything except the QO230 please", ["4 QO120", "1 QO330"]],
    ["4 QO120\n2 QO230\n1 QO330\nI'll take it all, minus the QO330", ["4 QO120", "2 QO230"]],
    ["4 QO120\n2 QO230\n1 QO330\nship everything other than the 230s", ["4 QO120", "1 QO330"]],
  ])("takes that one off: %s", (text, wanted) => {
    expect(linesOf(text)).toEqual(wanted);
    expect(struckOf(text)).toHaveLength(1);
  });

  it.each([
    "4 QO120\n2 QO230\nEverything but the 230s can wait till Monday",
    "4 QO120\n2 QO230\nwe have everything but the QO230 so hurry",
    "4 QO120\n2 QO230\nyou shipped everything but the QO230 last time",
    "4 QO120\n2 QO230\nneed all of it by Friday except the QO230, that one by Monday",
  ])("and does not when it speaks of a day, or of what they have: %s", (text) => {
    expect(linesOf(text)).toEqual(["4 QO120", "2 QO230"]);
    expect(struckOf(text)).toEqual([]);
  });
});

describe("dropping goods somewhere", () => {
  it.each([
    "4 QO120\nSam B: drop it at gate 4 by 7 if the truck can do it",
    "4 QO120\ndrop the 120s off at the shop",
    "4 QO120\nyou can drop them by the back door",
    "4 QO120\ndrop them with the super",
    "4 QO120\ndrop these next to the trailer",
    "4 QO120\ndrop it by 3 if you can",
    "4 QO120\ndrop the order by 7",
    "4 QO120\ndrop the 120s to 1420 Harlem Rd",
    "4 QO120\ndrop the breakers on the dock",
    "4 QO120\njust drop everything in the yard",
  ])("takes nothing off: %s", (text) => {
    expect(linesOf(text)).toEqual(["4 QO120"]);
    expect(remarksOf(text).filter((one) => one.startsWith("change"))).toEqual([]);
  });

  it.each([
    "4 QO120\n2 QO230\ndrop it off the list",
    "4 QO120\n2 QO230\ndrop the 230s and ship on Friday",
    "4 QO120\n2 QO230\ndrop the 230s on this one",
    "4 QO120\n2 QO230\ndrop the 230s on this order please",
    "4 QO120\n2 QO230\ndrop the 230s in that case",
    "4 QO120\n2 QO230\ndrop the 230s on second thought",
    "4 QO120\n2 QO230\ndrop the 230s got some in the truck",
    "4 QO120\n2 QO230\ndrop the 230s there's a couple in the van",
    "4 QO120\n2 QO230\ndrop the QO230 we have two at the shop",
    "4 QO120\n2 QO230\ndrop the 230s to keep it under 100",
    "4 QO120\n2 QO230\ndrop the 230s over the price",
  ])("is not what this means: %s", (text) => {
    expect(linesOf(text)).toEqual(["4 QO120"]);
    expect(struckOf(text)).toHaveLength(1);
  });

  it("goes to a person when it is only for a while", () => {
    expect(remarksOf("4 QO120\n2 QO230\ndrop those 230s until next week")).toEqual(["change: drop those 230s until next week"]);
  });

  it("goes to a person when they name the goods and a place", () => {
    expect(remarksOf("4 QO120\n2 QO230\ndrop the 120s off at the shop")).toEqual(["delivery: drop the 120s off at the shop"]);
  });

  it.each([
    ["4 QO120\n2 QO230\ndrop the QO120 to 2", ["2 QO120", "2 QO230"]],
    ["4 QO120\n2 QO230\ndrop the QO120 down to 2 please", ["2 QO120", "2 QO230"]],
    ["4 QO120\n2 QO230\nlower the QO120 to 2", ["2 QO120", "2 QO230"]],
    ["4 QO120\n2 QO230\ncut the QO120 back to 2", ["2 QO120", "2 QO230"]],
    ["4 QO120\n2 QO230\nreduce the 230s to 1", ["4 QO120", "1 QO230"]],
  ])("may leave fewer of them, and the line says so: %s", (text, lines) => {
    expect(linesOf(text)).toEqual(lines);
    expect(read(text).lines.flatMap(({ issues }) => issues.map(({ message }) => message))).toContainEqual(expect.stringMatching(/^Changed from \d to \d further down\.$/));
  });
});

describe("holding some of it back", () => {
  it.each([
    "4 QO120\n2 QO230\nhold those 230s until next week",
    "4 QO120\n2 QO230\nhold the 230s till Friday",
    "4 QO120\n2 QO230\nplease hold the QO230 until the inspection",
    "4 QO120\n2 QO230\nhold back the 230s until I call",
    "4 QO120\n2 QO230\nhold off on the 230s until I hear from the GC",
    "4 QO120\n2 QO230\nhold the 230s",
    "4 QO120\n2 QO230\nwe need to hold the 230s till the panel shows up",
  ])("is never passed over: %s", (text) => {
    const told = [...struckOf(text), ...remarksOf(text).filter((one) => /^(?:change|delivery)/.test(one))];
    expect(told).toHaveLength(1);
  });

  it.each([
    "4 QO120\n2 QO230\nI was on hold with you guys for 20 minutes",
    "4 QO120\n2 QO230\nthe inspector is holding us up",
    "4 QO120\n2 QO230\nwill it hold up outdoors?",
    "4 QO120\n2 QO230\nI need it on our dock in 4 days to hold the build slot",
    "4 QO120\n2 QO230\nthe old ones would not hold the load",
  ])("is not every hold: %s", (text) => {
    expect(linesOf(text)).toEqual(["4 QO120", "2 QO230"]);
    expect(remarksOf(text).filter((one) => one.startsWith("change"))).toEqual([]);
  });
});

describe("a line by its number", () => {
  it.each([
    ["4 QO120\n2 QO230\n\nEDIT: skip line 2", ["4 QO120"]],
    ["4 QO120\n2 QO230\n1 QO330\ndrop item 1", ["2 QO230", "1 QO330"]],
    ["4 QO120\n2 QO230\nleave off #2", ["4 QO120"]],
  ])("comes off: %s", (text, wanted) => {
    expect(linesOf(text)).toEqual(wanted);
    expect(struckOf(text)).toHaveLength(1);
  });
});

describe("what they asked for before", () => {
  it("is no order when they no longer need it", () => {
    for (const text of ["no longer need the 4 QO120 I asked for on Monday", "we don't need the 4 QO120 I ordered Tuesday"]) {
      expect(linesOf(text), text).toEqual([]);
      expect(remarksOf(text), text).toHaveLength(1);
      expect(read(text).header.needBy, text).toBeNull();
    }
  });
});

describe("words that leave something off", () => {
  it.each([
    "4 QO120\n2 QO230\nBoss nixed the 2 poles",
    "4 QO120\n2 QO230\nWe'll supply the QO230 ourselves",
    "4 QO120\n2 QO230\nGC is furnishing the 230s",
    "4 QO120\n2 QO230\ncancel if you cant get them by friday",
    "4 QO120\n2 QO230\n2 poles got cut from the job",
  ])("are never passed over in silence: %s", (text) => {
    expect(struckOf(text).length + remarksOf(text).filter((one) => one.startsWith("change")).length, text).toBeGreaterThan(0);
  });

  it.each([
    "4 QO120\nplease drop these at the jobsite",
    "4 QO120\n1 drop ceiling fan box",
    "4 QO120\nthese are cut to length",
    "4 QO120\ndon't skip the QO120",
    "4 QO120\nNo subs, no exceptions",
  ])("are told from words that do not: %s", (text) => {
    expect(remarksOf(text).filter((one) => one.startsWith("change"))).toEqual([]);
  });
});
