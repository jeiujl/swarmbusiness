import { buildRun, frameAt, type PlaybackFrame, type RunInput } from "@/lib/engine";
import type {
  DayHours,
  EscalationSettings,
  IntakeQuestion,
  Job,
  Scenario,
  ScriptStep,
  Shop,
  ShopSettings,
  SimRun,
  ThreadMessage,
  WeekHours,
} from "@/lib/types";

/**
 * A shop, its settings and one short script for every kind of step. They are kept apart from the demo
 * data on purpose, so rewording a shipped scenario never breaks a test about the rules.
 */

/** A Wednesday. */
export const DAY = "2026-12-23";
export const FRIDAY = "2026-12-25";
export const SATURDAY = "2026-12-26";

export const shop: Shop = {
  id: "northline",
  name: "Northline Plumbing & Drain",
  shortName: "Northline",
  trade: "plumbing",
  city: "Toronto",
  region: "ON",
  code: "NL",
  techs: [
    { id: "nl-marco", name: "Marco D.", role: "Service plumber", onCall: true },
    { id: "nl-devon", name: "Devon K.", role: "Service plumber", onCall: true },
    { id: "nl-priti", name: "Priti S.", role: "Drain technician", onCall: false },
    { id: "nl-owen", name: "Owen B.", role: "Installer", onCall: false },
  ],
};

export const CLOSED: DayHours = { open: false, from: "09:00", to: "14:00" };
export const OPEN: DayHours = { open: true, from: "08:00", to: "18:00" };
export const WEEKDAYS: WeekHours = [CLOSED, OPEN, OPEN, OPEN, OPEN, OPEN, CLOSED];
export const NEVER: WeekHours = [CLOSED, CLOSED, CLOSED, CLOSED, CLOSED, CLOSED, CLOSED];

export function question(id: string, over: Partial<IntakeQuestion> = {}): IntakeQuestion {
  return {
    id,
    label: id.charAt(0).toUpperCase() + id.slice(1),
    text: `What about the ${id}?`,
    enabled: true,
    custom: false,
    demoReply: "",
    ...over,
  };
}

export function makeSettings(over: Partial<ShopSettings> = {}): ShopSettings {
  return {
    hours: WEEKDAYS,
    holidays: null,
    greetings: {
      afterHours: "{shop} here, sorry we missed you. The office opens at {opens}. What’s going on?",
      onJob: "{shop} here, sorry we missed you. {owner} is out on a job. What’s going on?",
    },
    intakeQuestions: [
      question("shutoff", { label: "Main shutoff", text: "Did the water stop?" }),
      question("photo", { text: "Can you text me a photo?" }),
      question("address", { text: "What’s the address?" }),
      question("access", { text: "Will someone be home?" }),
    ],
    emergencyKeywords: ["burst", "flood", "sewage", "no water"],
    escalation: makeEscalation(),
    serviceAreas: ["East York", "Leslieville"],
    jobValues: { burst_pipe: 650, water_heater: 1850, clogged_drain: 285, fixture_install: 420 },
    ...over,
  };
}

export function makeEscalation({
  rules,
  ...over
}: Partial<Omit<EscalationSettings, "rules">> & {
  rules?: Partial<EscalationSettings["rules"]>;
} = {}): EscalationSettings {
  return {
    ownerName: "Dave",
    ownerNumber: "416-•••-••05",
    highValueThreshold: 1500,
    noReplyMinutes: 10,
    ...over,
    rules: {
      emergency: true,
      angry_caller: true,
      asks_for_person: true,
      high_value: true,
      no_reply: true,
      ...rules,
    },
  };
}

export function makeJob(over: Partial<Job> = {}): Job {
  return {
    id: "NL-4130",
    shopId: shop.id,
    callId: "NL-C2041",
    createdAt: `${DAY}T09:00:00`,
    status: "booked",
    issueId: "clogged_drain",
    urgency: "same_day",
    customer: "Tariq",
    area: "Leslieville",
    address: "12 Pape Ave",
    slot: { start: `${DAY}T11:00:00`, windowMin: 60 },
    techId: "nl-priti",
    note: "Kitchen drain, slow for a week.",
    rescheduled: false,
    ownerAlerted: false,
    valueOverride: null,
    source: "seed",
    ...over,
  };
}

/** A booked visit that keeps one tech busy around `start`. */
export function visit(techId: string, start: string, windowMin = 60): Job {
  return makeJob({
    id: "NL-4100",
    callId: `NL-C-${techId}-${start}`,
    techId,
    slot: { start, windowMin },
  });
}

function makeScenario(id: string, steps: ScriptStep[], over: Partial<Scenario> = {}): Scenario {
  return {
    id,
    shopId: shop.id,
    kind: "emergency",
    title: "Burst pipe under the sink",
    setup: "Water all over a kitchen floor.",
    hook: {
      headline: "It’s {time}. A burst pipe just called {shop} and nobody picked up.",
      sub: "That’s a {value} job on its way to somebody else.",
    },
    caller: {
      firstName: "Priya",
      maskedNumber: "416-•••-••27",
      area: "East York",
      address: "42 Fairholt Cres",
    },
    issueId: "burst_pipe",
    missedAt: "19:42:10",
    ringSec: 24,
    textBackSec: 8,
    expectedUrgency: "emergency",
    steps,
    jobNote: "Supply line let go under the sink. Main is closed.",
    ...over,
  };
}

/** greet, caller, classify, say, intake, check_area, offer_slots, book */
export const burstPipe = makeScenario("burst-pipe", [
  { do: "greet" },
  { do: "caller", text: "Pipe burst under my kitchen sink, water everywhere!!", afterSec: 23 },
  { do: "classify", fallback: "same_day", because: "Water under the kitchen sink" },
  { do: "say", text: "Okay, let’s stop the water first." },
  {
    do: "intake",
    answers: {
      shutoff: { reply: "ok its off now", record: "Closed", afterSec: 34, ack: "Nice work." },
      address: {
        reply: "42 fairholt cres",
        record: "42 Fairholt Cres",
        afterSec: 13,
        ack: "Thanks.",
      },
      access: { reply: "yes im here all night", record: "Home all night", afterSec: 9 },
    },
  },
  {
    do: "check_area",
    declineText: "East York is outside the area we cover, so please try a plumber nearby.",
    callerReply: "ok thanks for telling me fast",
  },
  {
    do: "offer_slots",
    text: "I have {tech} at {slotA} or {slotB}. Which works?",
    pick: 0,
    reply: "{timeA} please",
    afterSec: 11,
  },
  { do: "book", text: "Booked. {tech} arrives at {slot}, job {job}." },
]);

/** quote, with a photo on the way */
export const priceCheck = makeScenario(
  "price-check",
  [
    { do: "greet" },
    { do: "caller", text: "how much for a new water heater", afterSec: 40 },
    { do: "classify", fallback: "routine", because: "Tank still works, pricing a replacement" },
    {
      do: "intake",
      answers: {
        photo: {
          reply: "this is the label",
          record: "50 gallon, power vent",
          afterSec: 60,
          photo: "Rating plate on the old tank",
        },
      },
    },
    {
      do: "quote",
      text: "Installed, that runs {low} to {high}. {owner} confirms the exact price.",
    },
  ],
  {
    kind: "quote_request",
    issueId: "water_heater",
    missedAt: "14:15:46",
    expectedUrgency: "routine",
  },
);

/** escalate for an unhappy customer, then callback */
export const unhappy = makeScenario(
  "unhappy",
  [
    { do: "greet" },
    { do: "caller", text: "same sink is dripping AGAIN and i already paid", afterSec: 30 },
    { do: "classify", fallback: "same_day", because: "Repeat drip a week after the repair" },
    { do: "say", text: "I’m sorry, {name}. I’m putting this in front of {owner} now." },
    {
      do: "escalate",
      trigger: "angry_caller",
      summary: "{name}’s sink is dripping again after a paid repair",
    },
    { do: "caller", text: "good", afterSec: 25 },
    { do: "callback", text: "{owner} will call you within 20 minutes.", withinMin: 20 },
  ],
  {
    kind: "angry_customer",
    issueId: "clogged_drain",
    missedAt: "18:50:03",
    expectedUrgency: "same_day",
  },
);

/** escalate for somebody who wants a person, before anything is classified */
export const wantsPerson = makeScenario(
  "wants-person",
  [
    { do: "greet" },
    { do: "caller", text: "is this a robot", afterSec: 15 },
    { do: "escalate", trigger: "asks_for_person", summary: "{name} wants to talk to a person." },
    { do: "callback", text: "{owner} will call this number shortly.", withinMin: 30 },
  ],
  { kind: "wants_a_person", issueId: null, missedAt: "15:40:27", expectedUrgency: "none" },
);

/** close as a wrong number */
export const wrongNumber = makeScenario(
  "wrong-number",
  [
    { do: "greet" },
    { do: "caller", text: "Hello, I need to move my cleaning with Dr. Lam", afterSec: 50 },
    { do: "caller", text: "Any morning is fine", afterSec: 12 },
    { do: "say", text: "Hi {name}, this is {shop}, so no dentist here." },
    { do: "caller", text: "Oh for heaven’s sake", afterSec: 20 },
    {
      do: "close",
      result: "wrong_number",
      text: "No trouble at all.",
      note: "Wanted a dentist. No job created.",
    },
  ],
  { kind: "wrong_number", issueId: null, missedAt: "20:05:51", expectedUrgency: "none" },
);

/** a check-in, escalate on silence, close without a reply */
export const wentQuiet = makeScenario(
  "went-quiet",
  [
    { do: "greet" },
    { do: "caller", text: "kitchen tap drips all night", afterSec: 40 },
    { do: "classify", fallback: "routine", because: "Steady drip, the tap still works" },
    { do: "say", text: "Are mornings or afternoons better for you?" },
    { do: "say", text: "Still here if you want that drip gone, {name}." },
    { do: "escalate", trigger: "no_reply", summary: "{name} asked about a drip, then went quiet." },
    { do: "close", result: "no_reply", note: "Went quiet after one answer." },
  ],
  {
    kind: "went_quiet",
    issueId: "fixture_install",
    missedAt: "21:10:44",
    expectedUrgency: "routine",
  },
);

/** close on STOP */
export const optOut = makeScenario(
  "opt-out",
  [
    { do: "greet" },
    { do: "caller", text: "STOP", afterSec: 6 },
    { do: "close", result: "opted_out", note: "Asked for no more texts." },
  ],
  { kind: "opt_out", issueId: null, missedAt: "12:00:00", expectedUrgency: "none" },
);

/** close as lost, with a last word */
export const wentElsewhere = makeScenario(
  "went-elsewhere",
  [
    { do: "greet" },
    { do: "caller", text: "how much to clear a drain", afterSec: 20 },
    { do: "classify", fallback: "routine", because: "Asking for a price, nothing urgent" },
    { do: "say", text: "For a single drain it’s {low} to {high}." },
    { do: "caller", text: "gonna go with the cheap guy", afterSec: 30 },
    {
      do: "close",
      result: "lost",
      text: "Fair enough, {name}.",
      note: "Went with a cheaper quote.",
    },
  ],
  {
    kind: "price_shopper",
    issueId: "clogged_drain",
    missedAt: "11:35:26",
    expectedUrgency: "routine",
  },
);

/** offer_slots with the second pick, then a moved visit */
export const movedVisit = makeScenario(
  "moved-visit",
  [
    { do: "greet" },
    { do: "caller", text: "can we move my visit, i got called in to work", afterSec: 35 },
    { do: "classify", fallback: "routine", because: "Existing visit, needs a new time" },
    { do: "say", text: "No problem, {name}. Still 42 Fairholt Cres?" },
    { do: "caller", text: "yep", afterSec: 8 },
    {
      do: "offer_slots",
      text: "I can do {slotA}, or there’s {slotB}. Which is better?",
      pick: 1,
      reply: "{timeB} is good",
      afterSec: 15,
    },
    { do: "book", text: "Moved. {tech} will see you at {slot}.", rescheduled: true },
  ],
  {
    kind: "reschedule",
    issueId: "fixture_install",
    missedAt: "18:35:20",
    expectedUrgency: "routine",
  },
);

/** Between them these use every step the script language has. */
export const SCRIPTS: readonly Scenario[] = [
  burstPipe,
  priceCheck,
  unhappy,
  wantsPerson,
  wrongNumber,
  wentQuiet,
  optOut,
  wentElsewhere,
  movedVisit,
];

/** The burst pipe on a weeknight, unless a test says otherwise. NL-4130 is on the board already. */
export function play(over: Partial<RunInput> = {}): SimRun {
  return buildRun({
    scenario: burstPipe,
    shop,
    settings: makeSettings(),
    demoDay: DAY,
    jobs: [makeJob()],
    ...over,
  });
}

/** The same script with some steps changed. */
export function rewrite(scenario: Scenario, change: (step: ScriptStep) => ScriptStep): Scenario {
  return { ...scenario, steps: scenario.steps.map(change) };
}

export function texts(run: SimRun, from?: ThreadMessage["from"]): string[] {
  return run.events
    .flatMap((event) => (event.message ? [event.message] : []))
    .filter((message) => from === undefined || message.from === from)
    .map((message) => message.text);
}

/** Everything the finished sheet says. */
export function lastFrame(run: SimRun): PlaybackFrame {
  return frameAt(run, run.totalMs);
}

export function summaries(run: SimRun, kind: SimRun["events"][number]["kind"]): string[] {
  return run.events.filter((event) => event.kind === kind).map((event) => event.summary);
}
