import { describe, expect, it } from "vitest";
import { buildProspects } from "@/data/prospects";
import { SHOPS } from "@/data/shops";
import {
  countProspectFilters,
  countStages,
  demoShopFor,
  filterProspects,
  NO_PROSPECT_FILTERS,
  nextToContact,
  ordinal,
  patchFor,
  prospectsCsv,
  prospectsFileName,
  rankProspects,
  sayDay,
  sayWhen,
  scoreReasons,
  sortProspects,
  stageOf,
  summarizeProspects,
  type ProspectFilters,
} from "@/lib/prospects";
import type { Prospect, ProspectPatch, TestCall, TestCallResult } from "@/lib/types";

const TODAY = "2026-12-25";

const call = (result: TestCallResult, at = "2026-12-23T19:30:00", note = "Heard."): TestCall => ({
  at,
  result,
  rings: 6,
  note,
});

/** A shop with nothing going for it: answered, no reviews, books online and has a website. */
function shop(change: Partial<Prospect> = {}): Prospect {
  return {
    id: "plain",
    name: "Plain Plumbing",
    trade: "plumbing",
    area: "Dundas",
    city: "Hamilton",
    website: "plain.example",
    reviewCount: 0,
    rating: 4,
    claims247: false,
    onlineBooking: true,
    testCalls: [call("answered")],
    ...change,
  };
}

const scoreOf = (change: Partial<Prospect>) => rankProspects([shop(change)])[0]?.score;
const order = (...shops: Prospect[]) => rankProspects(shops).map(({ id }) => id);
const labels = (change: Partial<Prospect>) => scoreReasons(shop(change)).map(({ label }) => label);

describe("the score", () => {
  it("gives 45 for ringing out, 32 for voicemail and nothing for an answer", () => {
    expect(scoreOf({ testCalls: [call("no_answer")] })).toBe(45);
    expect(scoreOf({ testCalls: [call("voicemail")] })).toBe(32);
    expect(scoreOf({ testCalls: [call("answered")] })).toBe(0);
  });

  it("averages a shop's test calls, in whole points", () => {
    expect(scoreOf({ testCalls: [call("no_answer"), call("voicemail")] })).toBe(39);
    expect(scoreOf({ testCalls: [call("answered"), call("no_answer")] })).toBe(23);
    expect(scoreOf({ testCalls: [call("answered"), call("voicemail"), call("voicemail")] })).toBe(
      21,
    );
  });

  it.each([
    [0, 0],
    [9, 0],
    [10, 5],
    [24, 5],
    [25, 10],
    [50, 15],
    [99, 15],
    [100, 20],
    [199, 20],
    [200, 25],
    [5000, 25],
  ])("%i reviews are worth %i", (reviewCount, points) => {
    expect(scoreOf({ reviewCount })).toBe(points);
  });

  it("counts a 24/7 promise only when it was not kept", () => {
    expect(scoreOf({ claims247: true })).toBe(0);
    expect(scoreOf({ claims247: true, testCalls: [call("voicemail")] })).toBe(32 + 15);
    // One missed call out of two is still a promise that was not kept.
    expect(scoreOf({ claims247: true, testCalls: [call("answered"), call("no_answer")] })).toBe(
      23 + 15,
    );
  });

  it("adds 8 without online booking and 7 without a website", () => {
    expect(scoreOf({ onlineBooking: false })).toBe(8);
    expect(scoreOf({ website: null })).toBe(7);
  });

  it("reaches 100 and no further", () => {
    const worst = scoreReasons(
      shop({
        testCalls: [call("no_answer"), call("no_answer")],
        reviewCount: 900,
        claims247: true,
        onlineBooking: false,
        website: null,
      }),
    );
    expect(worst.reduce((sum, { points }) => sum + points, 0)).toBe(100);
    expect(worst.reduce((sum, { max }) => sum + max, 0)).toBe(100);
  });

  it("copes with a shop nobody has rung yet", () => {
    const [ranked] = rankProspects([shop({ testCalls: [], reviewCount: 60 })]);
    expect(ranked?.reasons[0]).toEqual({ label: "Not called after 6 PM yet", points: 0, max: 45 });
    expect(ranked?.score).toBe(15);
  });
});

describe("the reasons", () => {
  it("answer the same five questions for every shop, whatever they are worth", () => {
    expect(labels({})).toEqual([
      "Picked up after 6 PM",
      "0 reviews, too few to tell",
      "Does not advertise 24/7",
      "Takes bookings online",
      "Has a website, plain.example",
    ]);
    expect(
      labels({
        testCalls: [call("no_answer")],
        reviewCount: 212,
        claims247: true,
        onlineBooking: false,
        website: null,
      }),
    ).toEqual([
      "Rang out after 6 PM",
      "212 reviews, a very busy shop",
      "Advertises 24/7 and still missed the call",
      "No online booking",
      "No website",
    ]);
  });

  it.each<[string, TestCallResult[]]>([
    ["Voicemail after 6 PM", ["voicemail"]],
    ["Voicemail both times", ["voicemail", "voicemail"]],
    ["Rang out all 3 times", ["no_answer", "no_answer", "no_answer"]],
    ["Rang out once, voicemail once", ["voicemail", "no_answer"]],
    ["Voicemail twice, picked up once", ["voicemail", "answered", "voicemail"]],
    [
      "Rang out 3 times, voicemail once, picked up once",
      ["no_answer", "no_answer", "answered", "voicemail", "no_answer"],
    ],
  ])("say %s", (label, results) => {
    expect(labels({ testCalls: results.map((result) => call(result)) })[0]).toBe(label);
  });
});

describe("the ranking", () => {
  it("puts shops that always answer last, whatever else is true of them", () => {
    const quietButMissed = shop({
      id: "missed",
      testCalls: [call("answered"), call("answered"), call("answered"), call("voicemail")],
    });
    const busyButAnswers = shop({
      id: "answers",
      reviewCount: 900,
      claims247: true,
      onlineBooking: false,
      website: null,
    });
    const [first, second] = rankProspects([busyButAnswers, quietButMissed]);
    expect([first?.id, second?.id]).toEqual(["missed", "answers"]);
    expect(first?.score).toBeLessThan(second?.score ?? 0);
  });

  it("breaks a tie by reviews, then the latest call, then the name", () => {
    const missed = { testCalls: [call("voicemail")] };
    const later = { testCalls: [call("voicemail", "2026-12-24T18:10:00")] };
    expect(
      order(
        shop({ id: "b-name", name: "Beta", reviewCount: 110, ...missed }),
        shop({ id: "a-name", name: "Alpha", reviewCount: 110, ...missed }),
        shop({ id: "later", name: "Zeta", reviewCount: 110, ...later }),
        shop({ id: "busier", name: "Omega", reviewCount: 180, ...missed }),
      ),
    ).toEqual(["busier", "later", "a-name", "b-name"]);
  });

  it("does not depend on the order it was given, and leaves that list alone", () => {
    const given = buildProspects(TODAY);
    const before = given.map(({ id }) => id);
    const forwards = rankProspects(given).map(({ id }) => id);
    expect(rankProspects([...given].reverse()).map(({ id }) => id)).toEqual(forwards);
    expect(given.map(({ id }) => id)).toEqual(before);
  });

  it("reads sensibly from the top and from the bottom", () => {
    const ranked = rankProspects(buildProspects(TODAY));
    expect(ranked.map(({ rank }) => rank)).toEqual(ranked.map((_, index) => index + 1));
    expect(ranked.slice(0, 5).map(({ name, score }) => `${name} ${score}`)).toEqual([
      "Highwater Restoration 87",
      "Quillan Drain & Plumbing 83",
      "Weatherby & Cole Roofing 82",
      "Pardoe & Daughters Plumbing 80",
      "Drybarn Restoration 78",
    ]);
    const answered = ranked.slice(-6);
    expect(answered.map(({ name }) => name)).toEqual([
      "Wexcombe Heating & Cooling",
      "Sequeira Bros. Roofing",
      "Perovic & Sons Electric",
      "Marrowstone Restoration",
      "Brass Kettle Plumbing",
      "Dhanoa Home Heating",
    ]);
    expect(answered.every(({ reasons }) => reasons[0]?.points === 0)).toBe(true);
    for (const { reasons, score } of ranked) {
      expect(reasons.reduce((sum, { points }) => sum + points, 0)).toBe(score);
      expect(reasons.every(({ points, max }) => points >= 0 && points <= max)).toBe(true);
    }
  });

  it("is the same on every demo day", () => {
    const ids = (day: string) => rankProspects(buildProspects(day)).map(({ id }) => id);
    expect(ids("2026-07-01")).toEqual(ids(TODAY));
    expect(ids("2027-03-15")).toEqual(ids(TODAY));
  });

  it.each([
    [1, "1st"],
    [2, "2nd"],
    [3, "3rd"],
    [4, "4th"],
    [11, "11th"],
    [12, "12th"],
    [13, "13th"],
    [20, "20th"],
    [21, "21st"],
    [30, "30th"],
    [112, "112th"],
  ])("%i is said %s", (value, text) => {
    expect(ordinal(value)).toBe(text);
  });
});

describe("the finding", () => {
  it("counts who did not pick up, and who of those said they would", () => {
    const { tested, missed, missed247, groups } = summarizeProspects(buildProspects(TODAY));
    expect({ tested, missed, missed247 }).toEqual({ tested: 30, missed: 23, missed247: 9 });
    expect(groups.map(({ result, shops, advertise247 }) => [result, shops.length, advertise247]))
      // Four and five make the nine.
      .toEqual([
        ["no_answer", 11, 4],
        ["voicemail", 12, 5],
        ["answered", 7, 3],
      ]);
  });

  it("goes by the latest call and leaves out shops nobody has rung", () => {
    const { tested, missed, missed247 } = summarizeProspects([
      shop({ claims247: true, testCalls: [call("answered"), call("no_answer")] }),
      shop({ claims247: true, testCalls: [call("voicemail"), call("answered")] }),
      shop({ testCalls: [] }),
    ]);
    expect({ tested, missed, missed247 }).toEqual({ tested: 2, missed: 1, missed247: 1 });
  });

  it("lists the 24/7 shops first in each group, so they can be underlined together", () => {
    for (const { shops, advertise247 } of summarizeProspects(buildProspects(TODAY)).groups) {
      expect(shops.map(({ claims247 }) => claims247)).toEqual(
        shops.map((_, index) => index < advertise247),
      );
    }
  });
});

describe("following up", () => {
  const ranked = rankProspects(buildProspects(TODAY));
  const id = (index: number) => ranked[index]?.id ?? "";

  it("starts everybody at To contact and counts every shop once", () => {
    const patches: Record<string, ProspectPatch> = {
      [id(0)]: { stage: "contacted" },
      [id(1)]: { stage: "demo_booked", note: "Tuesday" },
      [id(2)]: { note: "Only a note" },
      "gone-out-of-business": { stage: "not_a_fit" },
    };
    expect(stageOf({})).toBe("to_contact");
    expect(countStages(ranked, patches)).toEqual({
      to_contact: 28,
      contacted: 1,
      demo_booked: 1,
      not_a_fit: 0,
    });
  });

  it("never mistakes an inherited name for something written down", () => {
    expect(patchFor({}, "constructor")).toEqual({});
    expect(patchFor({}, "__proto__")).toEqual({});
  });

  it("suggests the best shop nobody has contacted", () => {
    expect(nextToContact(ranked, {})?.id).toBe(id(0));
    expect(
      nextToContact(ranked, { [id(0)]: { stage: "contacted" }, [id(1)]: { stage: "not_a_fit" } })
        ?.id,
    ).toBe(id(2));
    const everybody = Object.fromEntries(
      ranked.map((prospect) => [prospect.id, { stage: "contacted" as const }]),
    );
    expect(nextToContact(ranked, everybody)?.id).toBe(id(0));
    expect(nextToContact([], {})).toBeNull();
  });
});

describe("filters", () => {
  const ranked = rankProspects(buildProspects(TODAY));
  const names = (change: Partial<ProspectFilters>, patches: Record<string, ProspectPatch> = {}) =>
    filterProspects(ranked, { ...NO_PROSPECT_FILTERS, ...change }, patches).map(({ name }) => name);

  it("lets all thirty through to begin with, best first", () => {
    expect(names({})).toEqual(ranked.map(({ name }) => name));
    expect(countProspectFilters(NO_PROSPECT_FILTERS)).toBe(0);
  });

  it("narrow by trade, result, stage, the 24/7 promise and a missing website", () => {
    expect(names({ trade: "roofing" })).toHaveLength(6);
    expect(names({ result: "answered" })).toHaveLength(7);
    expect(names({ advertises247: true })).toHaveLength(12);
    expect(names({ noWebsite: true })).toHaveLength(6);
    expect(names({ stage: "contacted" })).toEqual([]);
    expect(names({ stage: "contacted" }, { "tibbet-plumbing": { stage: "contacted" } })).toEqual([
      "Tibbet Plumbing",
    ]);
  });

  it("work together", () => {
    expect(names({ trade: "electrical", result: "voicemail", advertises247: true })).toEqual([
      "Larkfield Electrical",
    ]);
    expect(names({ noWebsite: true, advertises247: true })).toEqual([]);
    expect(
      countProspectFilters({
        query: " ",
        trade: "hvac",
        result: null,
        stage: "contacted",
        advertises247: true,
        noWebsite: false,
      }),
    ).toBe(3);
  });

  it.each([
    ["weatherby cole", ["Weatherby & Cole Roofing"]],
    ["HOLD music", ["Highwater Restoration"]],
    ["highwater.example", ["Highwater Restoration"]],
    ["dundas roof", ["Weatherby & Cole Roofing"]],
    ["mailbox full", ["Ferncastle Plumbing"]],
    ["zzz", []],
  ])("a search for “%s” finds the right shops", (query, found) => {
    expect(names({ query })).toEqual(found);
  });

  it("a search reads the private note, and forgets it once it changes", () => {
    expect(names({ query: "renee" })).toEqual([]);
    expect(names({ query: "renee" }, { "ashbolt-hvac": { note: "Ask for Renée" } })).toEqual([
      "Ashbolt HVAC",
    ]);
    expect(names({ query: "renee" }, { "ashbolt-hvac": { note: "" } })).toEqual([]);
  });

  it("a search for 24/7 finds everybody who advertises it", () => {
    expect(names({ query: "24/7" })).toEqual(names({ advertises247: true }));
  });
});

describe("the order of the list", () => {
  const ranked = rankProspects(buildProspects(TODAY));

  it("is by rank, by reviews or by the latest call, both ways round", () => {
    expect(sortProspects(ranked, "score")).toEqual(ranked);
    expect(sortProspects(ranked, "score", "asc")).toEqual([...ranked].reverse());

    const reviews = sortProspects(ranked, "reviews").map(({ reviewCount }) => reviewCount);
    expect(reviews).toEqual([...reviews].sort((a, b) => b - a));
    expect(sortProspects(ranked, "reviews", "asc")[0]?.name).toBe("Dovetail Ridge Roofing");

    const calls = sortProspects(ranked, "last_call").map(({ testCalls }) => testCalls[0]?.at ?? "");
    expect(calls).toEqual([...calls].sort().reverse());
    expect(sortProspects(ranked, "last_call")[0]?.name).toBe("Pardoe & Daughters Plumbing");
  });

  it("falls back to rank between equals, whichever way it runs", () => {
    const twins = rankProspects([
      shop({ id: "low", name: "Low", reviewCount: 40 }),
      shop({ id: "high", name: "High", reviewCount: 40, testCalls: [call("no_answer")] }),
    ]);
    expect(sortProspects(twins, "reviews", "desc").map(({ id }) => id)).toEqual(["high", "low"]);
    expect(sortProspects(twins, "reviews", "asc").map(({ id }) => id)).toEqual(["high", "low"]);
  });
});

describe("saying when", () => {
  it.each([
    ["2026-12-25T19:14:00", "tonight at 7:14 PM"],
    ["2026-12-25T18:36:00", "this evening at 6:36 PM"],
    ["2026-12-24T21:22:00", "last night at 9:22 PM"],
    ["2026-12-24T18:51:00", "yesterday at 6:51 PM"],
    ["2026-12-23T20:41:00", "Wednesday at 8:41 PM"],
    ["2026-12-19T18:19:00", "Saturday at 6:19 PM"],
    // A week back, "Friday" would mean today.
    ["2026-12-18T18:28:00", "December 18 at 6:28 PM"],
  ])("%s is %s", (moment, words) => {
    expect(sayWhen(moment, TODAY)).toBe(words);
  });

  it("crosses a new year and the end of daylight saving", () => {
    expect(sayDay("2026-12-31T20:00:00", "2027-01-01")).toBe("last night");
    expect(sayDay("2026-10-31T20:00:00", "2026-11-02")).toBe("Saturday");
  });
});

describe("the demo shop to show them", () => {
  it("is their own trade where there is one, and the plumber for water damage", () => {
    expect(demoShopFor("plumbing", SHOPS)?.id).toBe("northline");
    expect(demoShopFor("hvac", SHOPS)?.id).toBe("summit");
    expect(demoShopFor("roofing", SHOPS)?.id).toBe("redcedar");
    expect(demoShopFor("restoration", SHOPS)?.id).toBe("northline");
    expect(demoShopFor("electrical", SHOPS)).toBeNull();
    expect(demoShopFor("restoration", [])).toBeNull();
  });
});

describe("the spreadsheet", () => {
  const ranked = rankProspects(buildProspects(TODAY));
  const rows = ranked.map((prospect) => ({
    prospect,
    patch:
      prospect.rank === 1 ? { stage: "contacted" as const, note: '=SUM(1,2) said "later"' } : {},
    messageType: "Email",
    message: "Subject: Hello\n\nHi, it’s me.",
  }));

  /** Reads RFC 4180 back, so the test sees what a spreadsheet would. */
  function parse(csv: string): string[][] {
    const cells = csv.replace(/^\uFEFF/, "").matchAll(/(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r\n)/g);
    const table: string[][] = [[]];
    for (const [, quoted, bare, end] of cells) {
      table.at(-1)?.push(quoted?.replaceAll('""', '"') ?? bare ?? "");
      if (end === "\r\n") table.push([]);
    }
    return table.slice(0, -1);
  }

  const [head = [], ...body] = parse(prospectsCsv(rows));
  const cell = (row: number, title: string) => body[row]?.[head.indexOf(title)];

  it("has a column for everything the brief asks for, and a row for every shop given", () => {
    for (const title of [
      "Rank",
      "Score (of 100)",
      "Why it ranks here",
      "Result",
      "Stage",
      "Private note",
      "Draft message (nothing is sent)",
    ]) {
      expect(head).toContain(title);
    }
    expect(body).toHaveLength(30);
    expect(body.every((row) => row.length === head.length)).toBe(true);
    expect(new Set(head).size).toBe(head.length);
  });

  it("explains the score in the same words and points as the screen", () => {
    expect(cell(0, "Why it ranks here")).toBe(
      "Rang out once, voicemail once (39); 229 reviews, a very busy shop (25); Advertises 24/7 and still missed the call (15); No online booking (8)",
    );
    expect(cell(0, "Score (of 100)")).toBe("87");
  });

  it("carries both test calls, the stage and the note", () => {
    expect(cell(0, "Last test call")).toBe("2026-12-24");
    expect(cell(0, "Time")).toBe("9:22 PM");
    expect(cell(0, "Result")).toBe("Voicemail");
    expect(cell(0, "Earlier test calls")).toBe(
      "Sun Dec 20 7:41 PM. No answer, 10 rings. Never got as far as the hold music.",
    );
    expect(cell(0, "Stage")).toBe("Contacted");
    // A leading apostrophe stops a spreadsheet from running it.
    expect(cell(0, "Private note")).toBe(`'=SUM(1,2) said "later"`);
    expect(cell(1, "Stage")).toBe("To contact");
    expect(cell(1, "Private note")).toBe("");
  });

  it("keeps the line breaks of a message inside its cell", () => {
    expect(cell(5, "Draft message (nothing is sent)")).toBe("Subject: Hello\n\nHi, it’s me.");
  });

  it("says on every row that the shop is not a real one", () => {
    expect(body.map((row) => row.at(-1))).toEqual(body.map(() => "Fictional shop, demo data"));
  });

  it("copes with a shop nobody has rung", () => {
    const [untested] = rankProspects([shop({ testCalls: [], website: null })]);
    if (!untested) throw new Error("There should be one shop.");
    const csv = prospectsCsv([{ prospect: untested, patch: {}, messageType: "", message: "" }]);
    expect(csv).not.toMatch(/undefined|null|NaN/);
  });

  it("has a name that says what it is", () => {
    expect(prospectsFileName("Hamilton", TODAY)).toBe("ringback-prospects-hamilton-2026-12-25.csv");
    expect(prospectsFileName("Trois-Rivières", TODAY)).toBe(
      "ringback-prospects-troisrivieres-2026-12-25.csv",
    );
    expect(prospectsFileName("St. John’s", TODAY)).toBe(
      "ringback-prospects-st-johns-2026-12-25.csv",
    );
  });
});
