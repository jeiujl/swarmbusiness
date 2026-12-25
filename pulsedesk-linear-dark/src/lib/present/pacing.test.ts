import { describe, expect, it } from "vitest";
import { currentLine } from "./pacing";
import type { TrackBeat } from "./track";

const beat = (say: string[], extra: Partial<TrackBeat> = {}): TrackBeat => ({
  key: "beat",
  route: "/",
  screen: "Overview",
  seconds: 10,
  title: "",
  cue: "",
  say,
  ...extra,
});

describe("an ordinary beat", () => {
  const short = "Four short words here.";
  const long = "This one is twice as long, so it gets about twice the time.";

  it("starts on the first line and ends on the last", () => {
    const words = beat([short, long, short]);
    expect(currentLine(words, 0, null)).toBe(0);
    expect(currentLine(words, 9_999, null)).toBe(2);
    expect(currentLine(words, 14_000, null)).toBe(2);
  });

  it("never goes back a line, and gives long lines more time", () => {
    const words = beat([short, long, short]);
    const lines = Array.from({ length: 100 }, (_, i) => currentLine(words, i * 100, null));
    expect(lines).toEqual([...lines].sort());
    const time = (line: number) => lines.filter((current) => current === line).length;
    expect(time(1)).toBeGreaterThan(time(0) * 1.8);
    expect(Math.abs(time(0) - time(2))).toBeLessThanOrEqual(1);
  });

  it("copes with one line, and with none", () => {
    expect(currentLine(beat(["Only this."]), 8_000, null)).toBe(0);
    expect(currentLine(beat([]), 8_000, null)).toBe(0);
  });
});

describe("the beat with the simulated call", () => {
  const proof = beat(["Watch this.", "That took four seconds.", "Nobody had to pick up."], {
    seconds: 18,
    runAtMs: 2_500,
  });

  it("stays on the line that sets it up until the call comes in", () => {
    expect(currentLine(proof, 0, null)).toBe(0);
    expect(currentLine(proof, 9_000, null)).toBe(0);
  });

  it("says nothing while it runs", () => {
    expect(currentLine(proof, 4_000, { running: true, endsAtMs: 6_500 })).toBeNull();
  });

  it("lets the caller finish a longer first line before it goes quiet", () => {
    const say = ["Watch one come in while everybody is busy with somebody else.", ...proof.say.slice(1)];
    const talkative = { ...proof, say };
    const run = { running: true, endsAtMs: 6_500 };
    expect(currentLine(talkative, 3_000, run)).toBe(0);
    expect(currentLine(talkative, 6_000, run)).toBeNull();
  });

  it("spreads the other lines over what is left", () => {
    const done = { running: false, endsAtMs: 6_500 };
    expect(currentLine(proof, 6_500, done)).toBe(1);
    expect(currentLine(proof, 17_900, done)).toBe(2);
  });

  it("goes straight on if the pitch was paused while the call ran", () => {
    expect(currentLine(proof, 3_000, { running: false, endsAtMs: 6_500 })).toBe(1);
  });

  it("still ends on the last line when there is no time left", () => {
    expect(currentLine(proof, 18_000, { running: false, endsAtMs: 19_000 })).toBe(2);
  });
});
