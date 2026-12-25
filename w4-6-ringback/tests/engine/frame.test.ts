import { describe, expect, it } from "vitest";
import { frameAt, nextChangeAt } from "@/lib/engine";
import type { SimRun } from "@/lib/types";
import { DAY, play, SCRIPTS, wentQuiet } from "./fixtures";

const run = play();

describe("frameAt", () => {
  it("starts with a ringing phone and an almost empty sheet", () => {
    expect(frameAt(run, 0)).toMatchObject({
      phase: "ringing",
      finished: false,
      now: `${DAY}T19:41:46`,
      messages: [],
      workOrder: { maskedNumber: "416-•••-••27" },
      lamps: {},
      typing: null,
      textBackSec: null,
    });
  });

  it("counts the wait in tenths from the miss and freezes at the first text", () => {
    const counter = (ms: number) => frameAt(run, ms).textBackSec;
    expect(counter(2999)).toBeNull();
    expect(counter(3000)).toBe(0);
    expect(counter(3099)).toBe(0);
    expect(counter(3100)).toBe(0.1);
    expect(counter(7250)).toBe(4.2);
    expect(counter(10_999)).toBe(7.9);
    expect(counter(11_000)).toBe(8);
    expect(counter(run.totalMs)).toBe(8);
  });

  it("lets the clock on the wall tick along with the counter", () => {
    expect(frameAt(run, 3000).now).toBe(`${DAY}T19:42:10`);
    expect(frameAt(run, 6400).now).toBe(`${DAY}T19:42:13`);
    expect(frameAt(run, 11_000).now).toBe(`${DAY}T19:42:18`);
  });

  it("moves through the phases", () => {
    const phase = (ms: number) => frameAt(run, ms).phase;
    expect([0, 3000, 11_000, run.totalMs - 1, run.totalMs].map(phase)).toEqual([
      "ringing",
      "texting",
      "talking",
      "talking",
      "done",
    ]);
  });

  it("lights the lamps when the events happen, on the caller’s clock", () => {
    const { lamps } = frameAt(run, run.totalMs);
    expect(Object.keys(lamps)).toEqual(["missed", "texted", "replied", "qualified", "resolved"]);
    expect(lamps).toMatchObject({
      missed: `${DAY}T19:42:10`,
      texted: `${DAY}T19:42:18`,
      replied: `${DAY}T19:42:41`,
    });
    expect(frameAt(run, 11_000).lamps.replied).toBeUndefined();
  });

  it("shows dots before every text, from the person about to send it", () => {
    const texts = run.events.filter((event) => event.message && event.kind === "message");
    for (const event of texts) {
      expect(frameAt(run, event.playAtMs - 300).typing).toBe(event.message?.from);
      expect(frameAt(run, event.playAtMs).typing).toBeNull();
    }
    expect(frameAt(run, 3500).typing).toBeNull();
    expect(frameAt(run, run.totalMs).typing).toBeNull();
  });

  it("merges the sheet in order, the later line winning", () => {
    const [first] = run.events;
    const doubled: SimRun = {
      ...run,
      events: [
        { ...first!, fills: { problem: "Leak", area: "East York" } },
        { ...first!, id: "second", fills: { problem: "Burst pipe" } },
      ],
    };
    expect(frameAt(doubled, 0).workOrder).toEqual({ problem: "Burst pipe", area: "East York" });
  });

  it("survives a playhead that makes no sense", () => {
    expect(frameAt(run, -500)).toEqual(frameAt(run, 0));
    expect(frameAt(run, Number.NaN)).toEqual(frameAt(run, 0));
    expect(frameAt(run, Infinity)).toEqual(frameAt(run, run.totalMs));
    expect(frameAt(run, run.totalMs + 5000).finished).toBe(true);
  });

  it("never goes backwards", () => {
    let before = frameAt(run, 0);
    for (let ms = 0; ms <= run.totalMs; ms += 50) {
      const frame = frameAt(run, ms);
      expect(frame.now >= before.now).toBe(true);
      expect(frame.events.length).toBeGreaterThanOrEqual(before.events.length);
      expect(Object.keys(frame.lamps)).toEqual(expect.arrayContaining(Object.keys(before.lamps)));
      expect(frame.textBackSec ?? 0).toBeGreaterThanOrEqual(before.textBackSec ?? 0);
      before = frame;
    }
  });
});

describe("nextChangeAt", () => {
  it.each(SCRIPTS.map((script) => [script.id, script] as const))(
    "misses nothing in %s",
    (_, scenario) => {
      const subject = play({ scenario });
      let ms = 0;
      let steps = 0;
      while (Number.isFinite(nextChangeAt(subject, ms))) {
        const next = nextChangeAt(subject, ms);
        expect(next).toBeGreaterThan(ms);
        // Nothing changes on the way there, and something has changed on arrival.
        expect(frameAt(subject, (ms + next) / 2)).toEqual(frameAt(subject, ms));
        expect(frameAt(subject, next)).not.toEqual(frameAt(subject, ms));
        ms = next;
        steps += 1;
      }
      expect(ms).toBe(subject.totalMs);
      expect(steps).toBeLessThan(200);
    },
  );

  it("has nothing left to wait for once the run is over", () => {
    expect(nextChangeAt(run, run.totalMs)).toBe(Infinity);
    expect(nextChangeAt(run, run.totalMs + 1)).toBe(Infinity);
  });

  it("does not show the caller typing while nobody answers", () => {
    const quiet = play({ scenario: wentQuiet });
    const checkIn = quiet.events.filter((event) => event.message?.from === "ringback").at(-1);
    const start = checkIn?.playAtMs ?? 0;
    for (let ms = start; ms <= quiet.totalMs; ms += 100) {
      expect(frameAt(quiet, ms).typing).toBeNull();
    }
  });
});
