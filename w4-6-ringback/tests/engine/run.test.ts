import { describe, expect, it } from "vitest";
import { buildRun, nextJobId } from "@/lib/engine";
import { formatTime } from "@/lib/time";
import type { Job, ScriptStep, ShopSettings, WeekHours } from "@/lib/types";
import {
  burstPipe,
  CLOSED,
  DAY,
  FRIDAY,
  lastFrame,
  makeEscalation,
  makeJob,
  makeSettings,
  movedVisit,
  NEVER,
  OPEN,
  optOut,
  play,
  priceCheck,
  question,
  rewrite,
  SATURDAY,
  SCRIPTS,
  shop,
  summaries,
  texts,
  unhappy,
  visit,
  wantsPerson,
  WEEKDAYS,
  wentElsewhere,
  wentQuiet,
  wrongNumber,
} from "./fixtures";
import { expectSoundRun } from "./invariants";

describe("the burst pipe at 7:42 PM", () => {
  const run = play();
  const sheet = lastFrame(run).workOrder;

  it("texts back eight seconds after the miss", () => {
    expect(run.missedAt).toBe(`${DAY}T19:42:10`);
    expect(run.events[2]).toMatchObject({ at: `${DAY}T19:42:18`, lights: "texted" });
    expect(run).toMatchObject({ textBackSec: 8, afterHours: true, opensAt: "2026-12-24T08:00:00" });
  });

  it("calls it an emergency because of what Priya typed", () => {
    expect(sheet).toMatchObject({
      caller: "Priya",
      problem: "Burst pipe",
      urgency: "emergency",
      urgencyReason: "Priya said “burst”",
      matchedKeywords: ["burst"],
      value: 650,
    });
    expect(summaries(run, "classified")).toEqual([
      "Flagged as an emergency because Priya said “burst”.",
    ]);
  });

  it("offers 8:30 and 9:15 tonight and books the first on-call tech", () => {
    expect(sheet.slotsOffered).toEqual([
      { start: `${DAY}T20:30:00`, windowMin: 30 },
      { start: `${DAY}T21:15:00`, windowMin: 30 },
    ]);
    expect(run.job).toMatchObject({
      id: "NL-4131",
      status: "booked",
      urgency: "emergency",
      customer: "Priya",
      area: "East York",
      address: "42 Fairholt Cres",
      slot: { start: `${DAY}T20:30:00`, windowMin: 30 },
      techId: "nl-marco",
      ownerAlerted: true,
      rescheduled: false,
      valueOverride: null,
      source: "simulated",
    });
  });

  it("alerts the owner once, with the time and the reason", () => {
    expect(sheet.ownerAlert).toBe("Dave alerted at 7:42 PM. Emergency call.");
    expect(summaries(run, "owner_alerted")).toEqual([
      "Dave was alerted at 7:42 PM: emergency call.",
    ]);
  });

  it("can be followed by ear, one sentence per event", () => {
    const heard = run.events.filter((event) => !event.message).map((event) => event.summary);
    expect(heard).toEqual([
      "The phone is ringing at Northline.",
      "Flagged as an emergency because Priya said “burst”.",
      "Dave was alerted at 7:42 PM: emergency call.",
      "East York is in the service area.",
      "Offered 8:30 PM or 9:15 PM tonight.",
      "Job NL-4131 is booked for 8:30 PM tonight with Marco D.",
    ]);
  });

  it("reads like a conversation", () => {
    expect(texts(run)).toEqual([
      "Call at 7:42 PM, no answer",
      "Northline Plumbing & Drain here, sorry we missed you. The office opens at 8:00 AM tomorrow. What’s going on? Reply STOP to opt out.",
      "Pipe burst under my kitchen sink, water everywhere!!",
      "Okay, let’s stop the water first.",
      "Did the water stop?",
      "ok its off now",
      "Nice work. What’s the address?",
      "42 fairholt cres",
      "Thanks. Will someone be home?",
      "yes im here all night",
      "I have Marco at 8:30 PM or 9:15 PM tonight. Which works?",
      "8:30 please",
      "Booked. Marco arrives at 8:30 PM tonight, job NL-4131.",
    ]);
  });

  it("fills the sheet in as the facts come up, not all at once", () => {
    const filledBy = (key: string) =>
      run.events.find((event) => key in event.fills)?.message?.text ??
      run.events.find((event) => key in event.fills)?.kind;
    expect(filledBy("maskedNumber")).toBe("ring");
    expect(filledBy("caller")).toBe("Pipe burst under my kitchen sink, water everywhere!!");
    expect(filledBy("problem")).toBe("Pipe burst under my kitchen sink, water everywhere!!");
    expect(filledBy("urgency")).toBe("classified");
    expect(filledBy("details")).toBe("ok its off now");
    expect(filledBy("address")).toBe("42 fairholt cres");
    expect(filledBy("inArea")).toBe("area_checked");
    expect(filledBy("slotsOffered")).toBe("slots_offered");
    expect(filledBy("slotPicked")).toBe("8:30 please");
    expect(filledBy("jobId")).toBe("job_created");
    expect(sheet.details).toEqual([
      { id: "shutoff", label: "Main shutoff", value: "Closed" },
      { id: "access", label: "Access", value: "Home all night" },
    ]);
  });

  it("lights the keyword the moment the text lands", () => {
    const text = run.events.find((event) => event.message?.from === "caller");
    expect(text?.message?.keywords).toEqual(["burst"]);
    expect(run.events.findIndex((event) => event.kind === "classified")).toBeGreaterThan(
      run.events.findIndex((event) => event === text),
    );
  });

  it("lasts between 30 and 45 seconds, with the wait in real time", () => {
    expect(run.totalMs).toBeGreaterThanOrEqual(30_000);
    expect(run.totalMs).toBeLessThanOrEqual(45_000);
    expect(run.events[1]?.playAtMs).toBe(3000);
    expect(run.events[2]?.playAtMs).toBe(11_000);
  });

  it("leaves a call record with the whole thread", () => {
    expect(run.call).toMatchObject({
      id: "NL-SIM-burst-pipe",
      at: run.missedAt,
      disposition: "missed",
      caller: { firstName: "Priya", maskedNumber: "416-•••-••27", area: "East York" },
      durationSec: 24,
      textBackSec: 8,
      replied: true,
      result: "job",
      jobId: "NL-4131",
      source: "simulated",
      scenarioId: "burst-pipe",
    });
    expect(run.call.thread?.map((message) => message.text)).toEqual(texts(run));
  });
});

describe("every kind of step", () => {
  const VARIATIONS: Record<string, Partial<ShopSettings>> = {
    "factory-like settings": {},
    "a shop that never opens": { hours: NEVER },
    "no keywords, no questions, no areas": {
      emergencyKeywords: [],
      intakeQuestions: [],
      serviceAreas: [],
    },
    "every rule off": {
      escalation: makeEscalation({
        rules: {
          emergency: false,
          angry_caller: false,
          asks_for_person: false,
          high_value: false,
          no_reply: false,
        },
      }),
    },
    "blank names and greetings": {
      greetings: { afterHours: "  ", onJob: "" },
      escalation: makeEscalation({ ownerName: " " }),
    },
  };

  it("covers the whole script language", () => {
    const used = new Set(SCRIPTS.flatMap((script) => script.steps.map((step) => step.do)));
    const all: Record<ScriptStep["do"], true> = {
      greet: true,
      caller: true,
      say: true,
      intake: true,
      classify: true,
      check_area: true,
      escalate: true,
      offer_slots: true,
      book: true,
      quote: true,
      callback: true,
      close: true,
    };
    expect([...used].sort()).toEqual(Object.keys(all).sort());
  });

  for (const [name, over] of Object.entries(VARIATIONS)) {
    it.each(SCRIPTS.map((script) => [script.id, script] as const))(
      `holds up under ${name}: %s`,
      (_, scenario) => {
        for (const demoDay of [DAY, FRIDAY, SATURDAY]) {
          const input = {
            scenario,
            shop,
            settings: makeSettings(over),
            demoDay,
            jobs: [makeJob()],
          };
          const run = buildRun(input);
          expectSoundRun(run, input);
          expect(buildRun(input)).toEqual(run);
        }
      },
    );
  }

  it("does not change what it is given", () => {
    const input = {
      scenario: burstPipe,
      shop,
      settings: makeSettings(),
      demoDay: DAY,
      jobs: [makeJob()],
    };
    const before = structuredClone(input);
    buildRun(input);
    expect(input).toEqual(before);
  });
});

describe("greetings", () => {
  const greeting = (over: Partial<ShopSettings>, scenario = burstPipe) =>
    texts(play({ scenario, settings: makeSettings(over) }), "ringback")[0];

  it("depends on whether the shop is open at that moment", () => {
    expect(greeting({})).toMatch(
      /^Northline Plumbing & Drain here, sorry we missed you\. The office/,
    );
    expect(greeting({}, priceCheck)).toBe(
      "Northline Plumbing & Drain here, sorry we missed you. Dave is out on a job. What’s going on? Reply STOP to opt out.",
    );
    const late: WeekHours = [CLOSED, OPEN, OPEN, { ...OPEN, to: "20:00" }, OPEN, OPEN, CLOSED];
    expect(greeting({ hours: late })).toContain("Dave is out on a job");
  });

  it("uses whatever the owner wrote", () => {
    const own = { afterHours: "Hey, it’s {owner} at {shop}. Back at {opens}", onJob: "" };
    expect(greeting({ greetings: own })).toBe(
      "Hey, it’s Dave at Northline Plumbing & Drain. Back at 8:00 AM tomorrow. Reply STOP to opt out.",
    );
  });

  it("adds the way out only when the greeting does not have one", () => {
    const own = { afterHours: "It’s {shop}. Text STOP and we’ll stop.", onJob: "" };
    expect(greeting({ greetings: own })).toBe(
      "It’s Northline Plumbing & Drain. Text STOP and we’ll stop.",
    );
  });

  it("still sends something sensible when the greeting is empty", () => {
    expect(greeting({ greetings: { afterHours: " ", onJob: " " } })).toBe(
      "Northline Plumbing & Drain here, sorry we missed your call. What’s going on? Reply STOP to opt out.",
    );
  });

  it("copes with a greeting nobody should send", () => {
    const long = `${"We are so sorry we missed you. ".repeat(80)}What’s going on?`;
    const settings = makeSettings({ greetings: { afterHours: long, onJob: long } });
    const run = play({ settings });
    expect(texts(run, "ringback")[0]).toBe(`${long} Reply STOP to opt out.`);
    expect(run.totalMs).toBeLessThanOrEqual(45_000);
  });
});

describe("intake questions", () => {
  const ask = (intakeQuestions: ShopSettings["intakeQuestions"]) =>
    play({ settings: makeSettings({ intakeQuestions }) });
  const address = question("address", { text: "What’s the address?" });
  const access = question("access", { text: "Will someone be home?" });

  it("asks in the order of Settings, in the words of Settings", () => {
    const run = ask([access, { ...address, text: "Where are you?" }]);
    expect(texts(run, "ringback").slice(2, 4)).toEqual(["Will someone be home?", "Where are you?"]);
    expect(lastFrame(run).workOrder.details).toEqual([
      { id: "access", label: "Access", value: "Home all night" },
    ]);
  });

  it("skips what is switched off, except the address", () => {
    const run = ask([
      { ...access, enabled: false },
      { ...address, enabled: false },
    ]);
    expect(texts(run)).not.toContain("Will someone be home?");
    expect(texts(run)).toContain("What’s the address?");
    expect(run.job?.address).toBe("42 Fairholt Cres");
  });

  it("falls back to plain words when the address question has none", () => {
    expect(texts(ask([{ ...address, text: " " }]))).toContain("What’s the address?");
  });

  it("asks an owner’s own question and writes down the answer", () => {
    const dog = question("q-dog", {
      label: "Dog",
      text: "Is there a dog on site?",
      custom: true,
      demoReply: "yes but shes friendly",
    });
    const run = ask([dog, address]);
    const said = texts(run);
    expect(said[said.indexOf("Is there a dog on site?") + 1]).toBe("yes but shes friendly");
    expect(lastFrame(run).workOrder.details).toEqual([
      { id: "q-dog", label: "Dog", value: "Yes but shes friendly" },
    ]);
    expect(texts(ask([{ ...dog, enabled: false }, address]))).not.toContain(dog.text);
  });

  it("has an answer ready when the owner left the demo reply blank", () => {
    const parking = question("q-park", { label: " ", text: "Where can we park?", custom: true });
    const run = ask([parking, address]);
    expect(texts(run, "caller")).toContain("not sure, can you check when you get here?");
    expect(lastFrame(run).workOrder.details).toEqual([
      { id: "q-park", label: "Where can we park?", value: "Not sure" },
    ]);
  });

  it("gives ten extra questions more time, not an unreadable blur", () => {
    const extra = Array.from({ length: 10 }, (_, index) =>
      question(`q-${index}`, { custom: true, demoReply: "no idea sorry" }),
    );
    const run = ask([...extra, address]);
    expect(run.totalMs).toBeGreaterThan(45_000);
    const said = run.events.filter((event) => event.message);
    for (const [index, event] of said.entries()) {
      const before = said[index - 1];
      if (before) expect(event.playAtMs - before.playAtMs).toBeGreaterThan(1000);
    }
  });
});

describe("urgency", () => {
  const says = (text: string, over: Partial<ShopSettings> = {}) =>
    play({
      scenario: rewrite(burstPipe, (step) => (step.do === "caller" ? { ...step, text } : step)),
      settings: makeSettings(over),
    });

  it("drops to the fallback without “burst” in Settings", () => {
    const run = play({ settings: makeSettings({ emergencyKeywords: ["flood"] }) });
    expect(run.job).toMatchObject({
      urgency: "same_day",
      ownerAlerted: false,
      slot: { start: "2026-12-24T08:00:00", windowMin: 60 },
    });
    expect(lastFrame(run).workOrder).toMatchObject({
      urgencyReason: "Water under the kitchen sink",
      matchedKeywords: [],
      ownerAlert: null,
    });
    expect(texts(run, "ringback").at(-1)).toBe(
      "Booked. Marco arrives at 8:00 AM tomorrow, job NL-4131.",
    );
  });

  it("never finds an emergency with an empty keyword list", () => {
    expect(play({ settings: makeSettings({ emergencyKeywords: [] }) }).job?.urgency).toBe(
      "same_day",
    );
  });

  it("knows “not flooding” from “flooding”", () => {
    expect(says("small drip, not flooding or anything").job?.urgency).toBe("same_day");
    expect(says("its FLOODING down here").job?.urgency).toBe("emergency");
    expect(says("theres no water at all").job?.urgency).toBe("emergency");
  });

  it("names every keyword it heard, as typed, once", () => {
    const run = says("Burst pipe, basement is flooding. burst!!");
    expect(lastFrame(run).workOrder.urgencyReason).toBe("Priya said “Burst” and “flooding”");
  });

  it("keeps listening until times are offered", () => {
    const late = (change: (step: ScriptStep) => ScriptStep) =>
      play({
        scenario: rewrite(burstPipe, (step) =>
          step.do === "caller" ? { ...step, text: "water under my sink" } : change(step),
        ),
      });
    const duringIntake = late((step) =>
      step.do === "intake"
        ? {
            ...step,
            answers: {
              ...step.answers,
              shutoff: { reply: "no and now theres sewage", record: "Stuck", afterSec: 20 },
            },
          }
        : step,
    );
    expect(summaries(duringIntake, "classified")).toEqual([
      "Marked same day: water under the kitchen sink.",
      "Flagged as an emergency because Priya said “sewage”.",
    ]);
    expect(summaries(duringIntake, "owner_alerted")).toHaveLength(1);
    expect(duringIntake.job).toMatchObject({ urgency: "emergency", techId: "nl-marco" });

    const afterTheOffer = late((step) =>
      step.do === "offer_slots" ? { ...step, reply: "{timeA}, hope it doesnt flood" } : step,
    );
    expect(afterTheOffer.job?.urgency).toBe("same_day");
    expect(summaries(afterTheOffer, "classified")).toHaveLength(1);
  });
});

describe("owner alerts", () => {
  /** The line each alert leaves on the sheet. */
  const alerts = (over: Parameters<typeof makeEscalation>[0], scenario = burstPipe) =>
    play({ scenario, settings: makeSettings({ escalation: makeEscalation(over) }) })
      .events.filter((event) => event.kind === "owner_alerted")
      .map((event) => event.fills.ownerAlert);

  it("goes to whoever Settings names", () => {
    expect(alerts({ ownerName: "Rita" })).toEqual(["Rita alerted at 7:42 PM. Emergency call."]);
    expect(alerts({ ownerName: "" })).toEqual(["Owner alerted at 7:42 PM. Emergency call."]);
  });

  it("never fires a rule that is off", () => {
    expect(alerts({ rules: { emergency: false } })).toEqual([]);
    expect(alerts({ rules: { angry_caller: false } }, unhappy)).toEqual([]);
    expect(alerts({ rules: { asks_for_person: false } }, wantsPerson)).toEqual([]);
    expect(alerts({ rules: { no_reply: false } }, wentQuiet)).toEqual([]);
    expect(alerts({ rules: { high_value: false } }, priceCheck)).toEqual([]);
  });

  it("fires on big jobs from the threshold up", () => {
    expect(alerts({ highValueThreshold: 1850 }, priceCheck)).toEqual([
      "Dave alerted at 2:16 PM. Job worth $1,850.",
    ]);
    expect(alerts({ highValueThreshold: 1851 }, priceCheck)).toEqual([]);
  });

  it("sends one alert when two rules match", () => {
    expect(alerts({ highValueThreshold: 600 })).toEqual([
      "Dave alerted at 7:42 PM. Emergency call. Job worth $650.",
    ]);
  });

  it("puts what a script knows straight away into the same alert", () => {
    const abrupt = { ...unhappy, steps: unhappy.steps.filter((step) => step.do !== "say") };
    const upset = "Priya’s sink is dripping again after a paid repair.";
    expect(alerts({ highValueThreshold: 200 }, abrupt)).toEqual([
      `Dave alerted at 6:50 PM. ${upset} Job worth $285.`,
    ]);
    // Without that rule the job is still big enough to mention.
    const rules = { angry_caller: false };
    expect(alerts({ highValueThreshold: 200, rules }, abrupt)).toEqual([
      "Dave alerted at 6:50 PM. Job worth $285.",
    ]);
  });

  it("passes on what the caller is upset about or asked for", () => {
    expect(alerts({}, unhappy)).toEqual([
      "Dave alerted at 6:50 PM. Priya’s sink is dripping again after a paid repair.",
    ]);
    expect(alerts({}, wantsPerson)).toEqual([
      "Dave alerted at 3:40 PM. Priya wants to talk to a person.",
    ]);
  });

  it("waits out the silence from Settings", () => {
    expect(alerts({ noReplyMinutes: 10 }, wentQuiet)).toEqual([
      "Dave alerted at 9:21 PM. Priya asked about a drip, then went quiet.",
    ]);
    expect(alerts({ noReplyMinutes: 45 }, wentQuiet)).toEqual([
      "Dave alerted at 9:56 PM. Priya asked about a drip, then went quiet.",
    ]);
  });
});

describe("service area", () => {
  it("declines politely and leaves a lost job", () => {
    const run = play({ settings: makeSettings({ serviceAreas: ["Leslieville"] }) });
    expect(texts(run).slice(-2)).toEqual([
      "East York is outside the area we cover, so please try a plumber nearby.",
      "ok thanks for telling me fast",
    ]);
    expect(run.job).toMatchObject({
      status: "lost",
      slot: null,
      techId: null,
      note: "Outside the service area (East York). Declined by text.",
    });
    expect(summaries(run, "slots_offered")).toEqual([]);
    expect(lastFrame(run).workOrder.inArea).toBe(false);
  });

  it("books the same call once the town is added", () => {
    const over = { serviceAreas: ["Leslieville", "east york, ON"] };
    expect(play({ settings: makeSettings(over) }).job?.status).toBe("booked");
  });

  it("covers nowhere when the list is empty", () => {
    expect(play({ settings: makeSettings({ serviceAreas: [] }) }).job?.status).toBe("lost");
  });
});

describe("job values", () => {
  it("come from Settings, in the texts and on the sheet", () => {
    const settings = makeSettings({ jobValues: { water_heater: 2400 } });
    const run = play({ scenario: priceCheck, settings });
    expect(texts(run, "ringback").at(-1)).toBe(
      "Installed, that runs $2,040 to $2,760. Dave confirms the exact price.",
    );
    expect(lastFrame(run).workOrder.value).toBe(2400);
    expect(lastFrame(run).workOrder.ownerAlert).toBe("Dave alerted at 2:16 PM. Job worth $2,400.");
  });
});

describe("the calendar", () => {
  it("rolls over midnight without losing the thread", () => {
    const scenario = { ...burstPipe, missedAt: "23:58:30" };
    const run = play({ scenario });
    expect(run.missedAt).toBe(`${DAY}T23:58:30`);
    expect(run.events.at(-1)?.at.slice(0, 10)).toBe("2026-12-24");
    expect(run.job?.slot?.start).toBe("2026-12-24T01:00:00");
    expect(texts(run)).toContain("I have Marco at 1:00 AM or 1:45 AM tonight. Which works?");
    expect(texts(run)).toContain("1 please");
    expect(texts(run).at(-1)).toBe("Booked. Marco arrives at 1:00 AM tonight, job NL-4131.");
  });

  it("knows Friday evening from Saturday morning", () => {
    expect(texts(play({ demoDay: FRIDAY }), "ringback")[0]).toContain("opens at 8:00 AM Monday");
    const saturdays: WeekHours = [CLOSED, OPEN, OPEN, OPEN, OPEN, OPEN, { ...CLOSED, open: true }];
    const settings = makeSettings({ hours: saturdays });
    expect(texts(play({ demoDay: FRIDAY, settings }), "ringback")[0]).toContain("9:00 AM tomorrow");
    const morning = { ...priceCheck, missedAt: "09:30:00" };
    expect(play({ scenario: morning, demoDay: SATURDAY, settings }).afterHours).toBe(false);
    expect(play({ scenario: morning, demoDay: SATURDAY }).afterHours).toBe(true);
  });

  it("keeps working for a shop that never opens", () => {
    const settings = makeSettings({ hours: NEVER });
    const run = play({ settings });
    expect(run).toMatchObject({ afterHours: true, opensAt: null });
    expect(texts(run, "ringback")[0]).toContain("The office opens at a later date.");
    expect(run.job?.slot?.start).toBe(`${DAY}T20:30:00`);
    expect(play({ settings, scenario: movedVisit }).job?.slot?.start).toBe("2026-12-25T13:00:00");
  });
});

describe("the crew", () => {
  it("gives the job to the next on-call tech when the first is out", () => {
    const run = play({ jobs: [visit("nl-marco", `${DAY}T19:30:00`)] });
    expect(run.job).toMatchObject({ techId: "nl-devon", slot: { start: `${DAY}T20:30:00` } });
    expect(texts(run)).toContain("I have Devon at 8:30 PM or 9:15 PM tonight. Which works?");
  });

  it("moves the times when everybody on call is out, and the caller’s answer moves along", () => {
    const run = play({
      jobs: [visit("nl-marco", `${DAY}T20:00:00`), visit("nl-devon", `${DAY}T20:15:00`)],
    });
    expect(run.job).toMatchObject({ techId: "nl-marco", slot: { start: `${DAY}T22:30:00` } });
    expect(texts(run)).toContain("I have Marco at 10:30 PM or 11:15 PM tonight. Which works?");
    expect(texts(run, "caller").at(-1)).toBe("10:30 please");
  });

  it("does not name a tech when the two times belong to different people", () => {
    const run = play({
      jobs: [visit("nl-marco", `${DAY}T22:30:00`), visit("nl-devon", `${DAY}T18:45:00`)],
    });
    expect(texts(run)).toContain("I have a tech at 8:30 PM or 9:15 PM tonight. Which works?");
  });

  it("sends day crew in the morning when nobody is on call", () => {
    const crew = shop.techs.map((tech) => ({ ...tech, onCall: false }));
    const run = play({ shop: { ...shop, techs: crew } });
    expect(run.job).toMatchObject({
      urgency: "emergency",
      slot: { start: "2026-12-24T08:00:00", windowMin: 30 },
      techId: "nl-marco",
    });
  });

  it("books without a name when there is no crew at all", () => {
    const run = play({ shop: { ...shop, techs: [] } });
    expect(run.job).toMatchObject({ status: "booked", techId: null });
    expect(texts(run).at(-1)).toBe("Booked. A tech arrives at 8:00 AM tomorrow, job NL-4131.");
    expect(run.events.at(-1)?.summary).toBe(
      "Job NL-4131 is booked for 8:00 AM tomorrow and still needs a tech.",
    );
  });
});

describe("running it again", () => {
  const first = play();
  const board: Job[] = [makeJob(), first.job as Job];

  it("gives the same result under the same number", () => {
    expect(play({ jobs: board })).toEqual(first);
  });

  it("does not count its own earlier visit as a clash, but does count everybody else’s", () => {
    expect(play({ jobs: board }).job?.techId).toBe("nl-marco");
    const other = { ...(first.job as Job), callId: "NL-SIM-another-call", id: "NL-4131" };
    const run = play({ jobs: [makeJob(), other] });
    expect(run.job).toMatchObject({ id: "NL-4132", techId: "nl-devon" });
  });

  it("takes the next number on the pad", () => {
    expect(nextJobId(shop, [])).toBe("NL-1001");
    expect(nextJobId(shop, [{ id: "NL-4130" }, { id: "NL-4099" }])).toBe("NL-4131");
    expect(nextJobId(shop, [{ id: "SA-9000" }, { id: "NL-draft" }, { id: "NL-" }])).toBe("NL-1001");
    expect(nextJobId(shop, [{ id: "NL-9999" }])).toBe("NL-10000");
  });
});

describe("how calls end", () => {
  it("sends a price and waits for an answer", () => {
    const run = play({ scenario: priceCheck });
    expect(run.job).toMatchObject({
      status: "quote_sent",
      slot: null,
      techId: null,
      address: null,
    });
    expect(texts(run).at(-1)).toBe(
      "Installed, that runs $1,575 to $2,130. Dave confirms the exact price.",
    );
    expect(run.events.find((event) => event.message?.photo)?.message).toMatchObject({
      text: "this is the label",
      photo: "Rating plate on the old tank",
    });
  });

  it("puts a callback on the board with a time to beat", () => {
    const run = play({ scenario: unhappy });
    const sent = run.events.filter((event) => event.message).at(-1)?.at as string;
    expect(run.job).toMatchObject({ status: "needs_callback", ownerAlerted: true });
    const due = formatTime(sent.replace("18:51", "19:11"));
    expect(run.job?.note).toBe(
      `Supply line let go under the sink. Main is closed. Call by ${due}.`,
    );
  });

  it("records a customer who went elsewhere", () => {
    const run = play({ scenario: wentElsewhere });
    expect(run.job).toMatchObject({ status: "lost", note: "Went with a cheaper quote." });
    expect(run.call.result).toBe("job");
    expect(texts(run).at(-1)).toBe("Fair enough, Priya.");
  });

  it("marks a moved visit as moved", () => {
    const run = play({ scenario: movedVisit });
    expect(run.job).toMatchObject({
      status: "booked",
      rescheduled: true,
      slot: { start: "2026-12-25T13:00:00", windowMin: 120 },
      address: "42 Fairholt Cres",
    });
    expect(texts(run).slice(-3)).toEqual([
      "I can do 10:00 AM tomorrow, or there’s 1:00 PM Friday. Which is better?",
      "1 is good",
      "Moved. Owen will see you at 1:00 PM Friday.",
    ]);
    expect(run.events.at(-1)?.summary).toBe("Job NL-4131 has moved to 1:00 PM Friday with Owen B.");
  });

  it.each([
    {
      scenario: wrongNumber,
      result: "wrong_number",
      closing: "Wrong number. No job created.",
      summary: "Wrong number, so no job was created.",
    },
    {
      scenario: wentQuiet,
      result: "no_reply",
      closing: "No reply. No job created.",
      summary: "No reply, so no job was created.",
    },
    {
      scenario: optOut,
      result: "opted_out",
      closing: "Opted out. No more texts to this number.",
      summary: "Opted out, so this number gets no more texts.",
    },
  ])("creates no job after $result", ({ scenario, result, closing, summary }) => {
    const run = play({ scenario });
    expect(run.job).toBeNull();
    expect(run.call).toMatchObject({ result, jobId: null });
    expect(lastFrame(run).workOrder).toMatchObject({ closing });
    expect(run.events.at(-1)?.summary).toBe(summary);
  });

  it("waits out the whole silence even when nobody is told about it", () => {
    const steps = wentQuiet.steps.filter((step) => step.do !== "escalate");
    const run = play({ scenario: { ...wentQuiet, steps } });
    const asked = run.events.find((event) => event.message?.text.startsWith("Are mornings"));
    expect((run.events.at(-1)?.offsetSec ?? 0) - (asked?.offsetSec ?? 0)).toBe(601);
  });

  it("checks in halfway through the silence", () => {
    const run = play({ scenario: wentQuiet });
    const said = run.events.filter((event) => event.message?.from === "ringback");
    const [asked, checkedIn] = said.slice(-2);
    expect((checkedIn?.offsetSec ?? 0) - (asked?.offsetSec ?? 0)).toBeGreaterThanOrEqual(300);
    expect((run.events.at(-1)?.offsetSec ?? 0) - (asked?.offsetSec ?? 0)).toBeGreaterThanOrEqual(
      600,
    );
  });
});

describe("scripts that are not quite right", () => {
  const withSteps = (steps: ScriptStep[]) => play({ scenario: { ...burstPipe, steps } });

  it("leaves a callback when a script stops in the middle", () => {
    const run = withSteps(burstPipe.steps.slice(0, 5));
    expect(run.job).toMatchObject({ status: "needs_callback", note: burstPipe.jobNote });
    expect(run.events.at(-1)?.kind).toBe("job_created");
  });

  it("greets first even without being told to", () => {
    const run = withSteps([]);
    expect(run.events.map((event) => event.kind)).toEqual([
      "ring",
      "missed",
      "message",
      "job_created",
    ]);
    expect(run.call.replied).toBe(false);
  });

  it("ignores anything after the outcome", () => {
    const run = withSteps([...burstPipe.steps, { do: "say", text: "One more thing." }]);
    expect(texts(run)).not.toContain("One more thing.");
  });

  it("finds a time when a script books without offering one", () => {
    const run = withSteps(burstPipe.steps.filter((step) => step.do !== "offer_slots"));
    expect(run.job).toMatchObject({ status: "booked", slot: { start: `${DAY}T20:30:00` } });
    expect(texts(run).at(-1)).toBe("Booked. Marco arrives at 8:30 PM tonight, job NL-4131.");
  });

  it("talks about “the caller” when there is no name", () => {
    const run = play({
      scenario: { ...burstPipe, caller: { ...burstPipe.caller, firstName: "" } },
    });
    expect(run.call.caller.firstName).toBeNull();
    expect(lastFrame(run).workOrder.urgencyReason).toBe("The caller said “burst”");
  });

  it("keeps an issue nobody has heard of off the sheet instead of failing", () => {
    const run = play({ scenario: { ...burstPipe, issueId: "ufo_landing" } });
    expect(lastFrame(run).workOrder.problem).toBeUndefined();
    expect(run.job?.issueId).toBe("ufo_landing");
  });
});

it("honours hours that close at noon", () => {
  const settings = makeSettings({
    hours: WEEKDAYS.map((day) => ({ ...day, to: "12:00" })) as WeekHours,
  });
  expect(play({ scenario: priceCheck, settings }).afterHours).toBe(true);
});
