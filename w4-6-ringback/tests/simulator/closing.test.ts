import { describe, expect, it } from "vitest";
import { scenariosFor } from "@/data/scenarios";
import { SHOPS } from "@/data/shops";
import { defaultSettings } from "@/data/settings";
import { closing, type Closing } from "@/features/simulator/closing";
import { buildRun } from "@/lib/engine";
import { isRecoveredBooking, summarize } from "@/lib/metrics";
import { resolveActivity } from "@/lib/resolve";
import type { JobPatch, Scenario, SimRun } from "@/lib/types";
import {
  burstPipe,
  FRIDAY,
  makeEscalation,
  makeJob,
  makeSettings,
  movedVisit,
  optOut,
  play,
  priceCheck,
  shop,
  unhappy,
  wentElsewhere,
  wentQuiet,
  wrongNumber,
} from "../engine/fixtures";

const settings = makeSettings();

/** The closing of a run on a board that already holds one $285 job, after an optional change to it. */
function close(run: SimRun, patch?: JobPatch, { gone = false } = {}): Closing {
  const before = makeJob();
  const { calls } = resolveActivity({
    shop,
    settings,
    calls: [
      ...(gone ? [] : [run.call]),
      { ...run.call, id: "NL-C2041", scenarioId: null, result: "job", jobId: before.id },
    ],
    jobs: [before, ...(run.job && !gone ? [run.job] : [])],
    patches: run.job && patch ? { [run.job.id]: patch } : {},
  });
  return closing({
    run,
    call: calls.find((call) => call.id === run.call.id) ?? null,
    month: summarize(calls),
    shop,
    ownerName: settings.escalation.ownerName,
  });
}

const run = (scenario: Scenario, over = {}) => play({ scenario, settings, ...over });

describe("a recovered booking", () => {
  it("names the time, the new count and the money that was on its way elsewhere", () => {
    expect(close(run(burstPipe))).toEqual({
      headline: "Booked for 8:30 PM tonight. That makes 2 recovered jobs this month.",
      sub: "That’s $650 that was headed for the next plumber on Google. The last 30 days now stand at $935.",
    });
  });

  it("talks about the crew instead of the competition when the shop was open", () => {
    const { sub } = close(run({ ...burstPipe, missedAt: "10:12:00" }));
    expect(sub).toBe(
      "That’s $650 without anybody on the crew putting a tool down. The last 30 days now stand at $935.",
    );
  });

  it("follows a price set by hand and a visit moved on the board", () => {
    const booked = run(burstPipe);
    const later = { start: "2026-12-24T09:00:00", windowMin: 60 };
    const { headline, sub } = close(booked, { valueOverride: 900, slot: later });
    expect(headline).toMatch(/^Booked for 9:00 AM tomorrow\. /);
    expect(sub).toMatch(/^That’s \$900 .* stand at \$1,185\.$/);
  });

  it("counts a quote that was booked from its ticket afterwards", () => {
    const quoted = run(priceCheck);
    const slot = { start: "2026-12-24T09:00:00", windowMin: 120 };
    expect(close(quoted, { status: "booked", slot, techId: "nl-owen" })).toEqual({
      headline: "Booked for 9:00 AM tomorrow. That makes 2 recovered jobs this month.",
      sub: "That’s $1,850 that started as a missed call. The last 30 days now stand at $2,135.",
    });
  });
});

describe("work that is not revenue", () => {
  const month = "The month stays at 1 recovered job and $285.";

  it("does not count a visit the shop had already won", () => {
    expect(close(run(movedVisit))).toEqual({
      headline: expect.stringMatching(
        /^Moved to \d{1,2}:\d{2} [AP]M .+ with [A-Z]\w+ [A-Z]\. The visit stays on the books\.$/,
      ),
      sub: `This $420 visit was already won, so it isn’t counted. ${month}`,
    });
  });

  it("does not count a quote until somebody says yes", () => {
    expect(close(run(priceCheck))).toEqual({
      headline: "Quote sent. $1,850 is on the board, waiting for a yes.",
      sub: `Quotes aren’t counted until they book. ${month}`,
    });
  });

  it("says when a promised callback is due, and leaves open who makes it", () => {
    const { headline, sub } = close(run(unhappy));
    expect(headline).toMatch(
      /^Priya gets a call back by \d{1,2}:\d{2} PM, with the whole story on the ticket\.$/,
    );
    expect(sub).toBe(
      "It’s on the board under Needs callback. Nothing is counted until it’s booked.",
    );
  });

  it("names the area it does not cover, and where to add it", () => {
    const elsewhere = makeSettings({ serviceAreas: ["Leslieville"] });
    expect(close(run(burstPipe, { settings: elsewhere }))).toEqual({
      headline: "East York is outside the service area, so this one was turned down by text.",
      sub: "Priya got a straight answer. If your crew does go there, add East York in Settings.",
    });
  });

  it("admits it when the job went to somebody else", () => {
    expect(close(run(wentElsewhere))).toEqual({
      headline: "This one got away. The reason is on the ticket.",
      sub: `Nobody spent the day chasing it, and nothing is counted. ${month}`,
    });
  });

  it("says so when somebody has moved the job on the board since", () => {
    expect(close(run(burstPipe), { status: "lost", slot: null, techId: null })).toEqual({
      headline: "Booked by text, then moved to Lost on the board.",
      sub: "The month now stands at 1 recovered job and $285.",
    });
  });
});

describe("a call that was never a job", () => {
  const month = "The month stays at 1 recovered job and $285.";

  it("covers a wrong number, an opt out and silence", () => {
    const quiet = makeSettings({ escalation: makeEscalation({ rules: { no_reply: false } }) });
    expect(close(run(wrongNumber))).toEqual({
      headline: "Wrong number. Nobody had to call back to find out.",
      sub: `No job, no ticket, only a line in the log. ${month}`,
    });
    expect(close(run(optOut))).toEqual({
      headline: "Opted out. This number gets no more texts.",
      sub: `RingBack stops the moment somebody asks. ${month}`,
    });
    expect(close(run(wentQuiet, { settings: quiet }))).toEqual({
      headline: "Priya went quiet, so nothing went on the board.",
      sub: `RingBack checked in once and left it there. ${month}`,
    });
  });

  it("mentions the owner only when the owner was told", () => {
    expect(close(run(wentQuiet)).sub).toMatch(
      /^RingBack checked in once, then told Dave at \d{1,2}:\d{2} PM, who can decide whether to call\.$/,
    );
  });

  it("never claims a month for a job that is no longer on the board", () => {
    const { headline, sub } = close(run(burstPipe), undefined, { gone: true });
    expect(headline).toMatch(/^Job NL-\d+ is booked for 8:30 PM tonight/);
    expect(sub).toBe("It has since been taken off the board.");
  });
});

describe("every call in the demo", () => {
  const endings = SHOPS.flatMap((each) =>
    scenariosFor(each, FRIDAY).map((scenario) => {
      const own = defaultSettings(each);
      const played = buildRun({ scenario, shop: each, settings: own, demoDay: FRIDAY, jobs: [] });
      const { calls } = resolveActivity({
        shop: each,
        settings: own,
        calls: [played.call],
        jobs: played.job ? [played.job] : [],
      });
      const [call] = calls;
      if (!call) throw new Error(`${scenario.id} left no call behind`);
      const words = closing({
        run: played,
        call,
        month: summarize(calls),
        shop: each,
        ownerName: own.escalation.ownerName,
      });
      return { id: `${each.id} ${scenario.id}`, call, words };
    }),
  );

  it.each(endings)("$id closes in one or two plain sentences", ({ words }) => {
    for (const line of [words.headline, words.sub]) {
      expect(line).toMatch(/^[A-Z$].*[.]$/);
      expect(line).not.toMatch(/undefined|null|NaN|\{|\.\.|\s{2}|[—·→]/);
    }
    // Two lines of the headline beside the controls, and one or two underneath.
    expect(words.headline.length).toBeLessThanOrEqual(80);
    expect(words.sub.length).toBeLessThanOrEqual(120);
  });

  it.each(endings)("$id claims money only for a recovered booking", ({ call, words }) => {
    const claims = /That makes|now stand at/.test(`${words.headline} ${words.sub}`);
    expect(claims).toBe(isRecoveredBooking(call));
  });
});
