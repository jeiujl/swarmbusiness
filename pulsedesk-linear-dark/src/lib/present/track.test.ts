import { describe, expect, it } from "vitest";
import { VERTICAL_LIST } from "@/lib/data";
import { BEATS, PITCH_MS } from "./beats";
import { trackFor } from "./track";

/** Quick, but every word still lands on a bad line. */
const FASTEST_WPM = 180;
/** What the simulator promises on screen. */
const CALL_MS = 4000;

const secondsToSay = (lines: readonly string[]) =>
  (lines.join(" ").trim().split(/\s+/).length / FASTEST_WPM) * 60;

it("the pitch is one minute long", () => {
  expect(PITCH_MS).toBe(60_000);
});

describe.each(VERTICAL_LIST.map((vertical) => [vertical.label, vertical] as const))("the %s pitch", (_, vertical) => {
  const { beats } = trackFor("cold-call", vertical);

  it("has a title, words and something to point at for every beat", () => {
    expect(beats.map(({ key }) => key)).toEqual(BEATS.map(({ key }) => key));
    for (const beat of beats) {
      expect(beat.title, beat.key).not.toBe("");
      expect(beat.cue, beat.key).not.toBe("");
      expect(beat.say.length, beat.key).toBeGreaterThan(1);
    }
  });

  it("can be said in the time each beat has", () => {
    for (const { key, say, seconds, runAtMs } of beats) {
      if (runAtMs === undefined) {
        expect(secondsToSay(say), key).toBeLessThanOrEqual(seconds);
        continue;
      }
      const callEndsAt = (runAtMs + CALL_MS) / 1000;
      expect(secondsToSay(say.slice(0, 1)), `${key}, before the call ends`).toBeLessThanOrEqual(callEndsAt);
      expect(secondsToSay(say.slice(1)), `${key}, after the call`).toBeLessThanOrEqual(seconds - callEndsAt);
    }
  });
});
