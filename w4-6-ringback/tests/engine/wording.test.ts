import { describe, expect, it } from "vitest";
import { fillTokens, firstText, headline, servesArea } from "@/lib/engine";
import { firstNameOf, priceRange, spokenChoice, thumbedPair } from "@/lib/engine/tokens";
import { closeSentence, mentions, oneSentence, quoted, unique } from "@/lib/engine/wording";
import { burstPipe, DAY, makeEscalation, makeSettings, NEVER, shop } from "./fixtures";

const NOW = `${DAY}T19:42:10`;

describe("fillTokens", () => {
  it("fills what it knows and leaves the rest where it can be seen", () => {
    const values = { shop: "Northline", opens: "8:00 AM tomorrow", low: null };
    expect(fillTokens("{shop} opens at {opens}. {low} {nope}", values)).toBe(
      "Northline opens at 8:00 AM tomorrow. {low} {nope}",
    );
  });

  it("forgives capitals and spaces, which owners type", () => {
    expect(fillTokens("{Shop} and { SHOP }", { shop: "Northline" })).toBe(
      "Northline and Northline",
    );
    expect(fillTokens("{slotA} {SLOTA}", { slotA: "8:30 PM" })).toBe("8:30 PM {SLOTA}");
  });

  it("starts a sentence with a capital", () => {
    const values = { owner: "the owner", tech: "a tech" };
    expect(fillTokens("{owner} will call. {tech} is booked, says {owner}.", values)).toBe(
      "The owner will call. A tech is booked, says the owner.",
    );
  });

  it("keeps a and an right whatever the job is worth", () => {
    const job = (value: string) => fillTokens("That’s a {value} job", { value });
    expect(job("$650")).toBe("That’s a $650 job");
    expect(job("$890")).toBe("That’s an $890 job");
    expect(job("$8,400")).toBe("That’s an $8,400 job");
    expect(job("$11,500")).toBe("That’s an $11,500 job");
    expect(job("$18")).toBe("That’s an $18 job");
    expect(job("$1,850")).toBe("That’s a $1,850 job");
    expect(job("$110")).toBe("That’s a $110 job");
    expect(fillTokens("A {value} job", { value: "$85" })).toBe("An $85 job");
  });

  it("does not trip over names from the prototype", () => {
    expect(fillTokens("{constructor} {toString}", {})).toBe("{constructor} {toString}");
  });
});

describe("headline", () => {
  it("puts the call, the shop and the money in front of the visitor", () => {
    expect(headline(burstPipe, shop, makeSettings())).toEqual({
      headline: "It’s 7:42 PM. A burst pipe just called Northline and nobody picked up.",
      sub: "That’s a $650 job on its way to somebody else.",
    });
  });

  it("follows the figure in Settings", () => {
    const settings = makeSettings({ jobValues: { burst_pipe: 875 } });
    expect(headline(burstPipe, shop, settings).sub).toBe(
      "That’s an $875 job on its way to somebody else.",
    );
  });
});

describe("times in a text", () => {
  it("types a time the way a thumb does", () => {
    expect(thumbedPair(`${DAY}T20:30:00`, `${DAY}T21:15:00`, NOW)).toEqual(["8:30", "9:15"]);
    expect(thumbedPair("2026-12-24T08:00:00", "2026-12-24T10:00:00", NOW)).toEqual(["8", "10"]);
  });

  it("adds what is needed to tell two equal times apart", () => {
    expect(thumbedPair("2026-12-24T08:00:00", "2026-12-24T20:00:00", NOW)).toEqual(["8am", "8pm"]);
    expect(thumbedPair("2026-12-24T13:00:00", "2026-12-28T13:00:00", NOW)).toEqual([
      "tomorrow at 1",
      "monday at 1",
    ]);
  });

  it("says the day once when both times share it", () => {
    expect(spokenChoice(`${DAY}T20:30:00`, `${DAY}T21:15:00`, NOW)).toBe(
      "8:30 PM or 9:15 PM tonight",
    );
    expect(spokenChoice("2026-12-24T10:00:00", "2026-12-25T13:00:00", NOW)).toBe(
      "10:00 AM tomorrow or 1:00 PM Friday",
    );
  });

  it("never says today and tonight in one breath", () => {
    expect(spokenChoice(`${DAY}T16:30:00`, `${DAY}T17:15:00`, `${DAY}T12:20:00`)).toBe(
      "4:30 PM or 5:15 PM today",
    );
    // After midnight is another date but the same night.
    expect(spokenChoice(`${DAY}T23:30:00`, "2026-12-24T00:15:00", NOW)).toBe(
      "11:30 PM or 12:15 AM tonight",
    );
  });
});

describe("oneSentence", () => {
  const say = (...notes: string[]) => oneSentence("Marked same day", notes, ["Priya", "", "Ajax"]);

  it("runs short notes on after a colon", () => {
    expect(say("Only toilet in the house.")).toBe("Marked same day: only toilet in the house.");
    expect(say("Emergency call.", "Job worth $650.")).toBe(
      "Marked same day: emergency call, job worth $650.",
    );
  });

  it("knows which capitals to leave alone", () => {
    expect(say("Priya asked for a person.")).toBe("Marked same day: Priya asked for a person.");
    expect(say("AC is out.")).toBe("Marked same day: AC is out.");
    expect(say("I smell gas!")).toBe("Marked same day: I smell gas!");
    expect(say("A pipe let go.")).toBe("Marked same day: a pipe let go.");
  });

  it("stands on its own when there is nothing to add", () => {
    expect(say()).toBe("Marked same day.");
    expect(say(" ", "")).toBe("Marked same day.");
  });
});

it("quotes 15% either side, to the nearest $5", () => {
  expect(priceRange(1850)).toEqual({ low: 1575, high: 2130 });
  expect(priceRange(0)).toEqual({ low: 0, high: 0 });
});

it("uses first names only", () => {
  const named = (name: string) => firstNameOf({ id: "x", name, role: "", onCall: true });
  expect(named("Marco D.")).toBe("Marco");
  expect(named("Jean Luc P")).toBe("Jean Luc");
  expect(named("Émilie Ô.")).toBe("Émilie");
  expect(named("Cher")).toBe("Cher");
});

describe("firstText", () => {
  const send = (greeting: string, over = {}) => firstText(greeting, shop, makeSettings(over), NOW);

  it("always leaves a way out", () => {
    expect(send("Hi from {shop}")).toBe(
      "Hi from Northline Plumbing & Drain. Reply STOP to opt out.",
    );
    expect(send("What’s going on?")).toBe("What’s going on? Reply STOP to opt out.");
    expect(send("Hi! Reply STOP to end.")).toBe("Hi! Reply STOP to end.");
    expect(send("Hi! Text “stop” any time.")).toBe("Hi! Text “stop” any time.");
  });

  it("does not take a visit for an opt-out", () => {
    expect(send("We can stop by tonight.")).toBe("We can stop by tonight. Reply STOP to opt out.");
  });

  it("has words for a shop without hours or an owner without a name", () => {
    expect(send("Open again at {opens}.", { hours: NEVER })).toContain(
      "Open again at a later date.",
    );
    expect(send("{owner} is out.", { escalation: makeEscalation({ ownerName: "" }) })).toContain(
      "The owner is out.",
    );
  });

  it("knows the opening after this one while the shop is open", () => {
    expect(firstText("Back at {opens}.", shop, makeSettings(), `${DAY}T10:00:00`)).toContain(
      "Back at 8:00 AM tomorrow.",
    );
  });
});

describe("servesArea", () => {
  it("matches a place however it was typed", () => {
    const areas = ["Ajax, ON", "The Beaches", "Hastings-Sunrise", "Montréal"];
    for (const area of ["ajax", " AJAX ", "Beaches", "Hastings Sunrise", "Montreal"]) {
      expect(servesArea(areas, area)).toBe(true);
    }
  });

  it("does not match a different place", () => {
    expect(servesArea(["North York", "York"], "East York")).toBe(false);
    expect(servesArea([], "Ajax")).toBe(false);
    expect(servesArea(["", "  "], "Ajax")).toBe(false);
  });
});

it("recognises an address in the way people type", () => {
  expect(mentions("42 fairholt cres, east york", "42 Fairholt Cres")).toBe(true);
  expect(mentions("Still 42 Fairholt Cres?", "42 Fairholt Cres")).toBe(true);
  expect(mentions("142 fairholt cres", "42 Fairholt Cres")).toBe(false);
  expect(mentions("anything", "")).toBe(false);
});

it("puts sentences together", () => {
  expect(closeSentence("Tank still works")).toBe("Tank still works.");
  expect(closeSentence("Really? ")).toBe("Really?");
  expect(closeSentence("Priya said “help!”")).toBe("Priya said “help!”");
  expect(quoted([])).toBe("");
  expect(quoted(["burst", "flooding", "sewage"])).toBe("“burst”, “flooding” and “sewage”");
  expect(unique(["Burst", "burst", "flood"])).toEqual(["Burst", "flood"]);
});
