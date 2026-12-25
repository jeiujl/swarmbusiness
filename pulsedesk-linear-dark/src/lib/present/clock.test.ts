import { describe, expect, it } from "vitest";
import { BEATS, PITCH_MS, beatStartMs } from "./beats";
import {
  AT_THE_TOP,
  OVERTIME_MS,
  type PitchClock,
  finish,
  moveTo,
  pause,
  play,
  positionAt,
  restart,
  settle,
  step,
  untilNextChange,
} from "./clock";

const [HOOK, PROOF, BOARD, MONEY, ASK] = [0, 1, 2, 3, 4];

/** A clock that has been running since the reading `at`. */
const runningFrom = (at: number): PitchClock => play(AT_THE_TOP, BEATS, at);

describe("the sixty seconds", () => {
  it("adds up to one minute across five beats", () => {
    expect(BEATS.map((beat) => beat.key)).toEqual(["hook", "proof", "board", "money", "ask"]);
    expect(PITCH_MS).toBe(60_000);
    expect([0, 1, 2, 3, 4].map(beatStartMs)).toEqual([0, 10_000, 28_000, 38_000, 50_000]);
  });

  it("waits at the top until it is started", () => {
    expect(settle(AT_THE_TOP, BEATS, 90_000)).toBe(AT_THE_TOP);
    expect(untilNextChange(AT_THE_TOP, BEATS, 90_000)).toBeNull();
  });

  it("moves to each beat exactly when the one before it ends", () => {
    const clock = runningFrom(5_000);
    const beatAfter = (ms: number) => settle(clock, BEATS, 5_000 + ms).beatIndex;
    expect(beatAfter(9_999)).toBe(HOOK);
    expect(beatAfter(10_000)).toBe(PROOF);
    expect(beatAfter(27_999)).toBe(PROOF);
    expect(beatAfter(28_000)).toBe(BOARD);
    expect(beatAfter(38_000)).toBe(MONEY);
    expect(beatAfter(50_000)).toBe(ASK);
    expect(beatAfter(59_999)).toBe(ASK);
  });

  it("knows how long it is until the next change", () => {
    const clock = runningFrom(1_000);
    expect(untilNextChange(clock, BEATS, 1_000)).toBe(10_000);
    expect(untilNextChange(clock, BEATS, 13_500)).toBe(15_500);
    expect(untilNextChange(clock, BEATS, 1_000 + PITCH_MS)).toBe(OVERTIME_MS);
  });
});

describe("pausing", () => {
  it("keeps the position to the millisecond, however long the pause", () => {
    const paused = pause(runningFrom(0), BEATS, 12_345);
    expect(paused).toMatchObject({ phase: "paused", beatIndex: PROOF, positionMs: 12_345 });
    expect(positionAt(paused, 900_000)).toBe(12_345);
    const resumed = play(paused, BEATS, 900_000);
    expect(positionAt(resumed, 900_655)).toBe(13_000);
  });

  it("does not drift over many short stops", () => {
    let clock = runningFrom(0);
    let now = 0;
    for (let i = 0; i < 100; i++) {
      now += 137.25;
      clock = pause(clock, BEATS, now);
      now += 61.5;
      clock = play(clock, BEATS, now);
    }
    expect(positionAt(clock, now)).toBeCloseTo(100 * 137.25, 6);
  });

  it("does nothing when the clock is already standing still", () => {
    expect(pause(AT_THE_TOP, BEATS, 5_000)).toBe(AT_THE_TOP);
    const over = finish(BEATS);
    expect(pause(over, BEATS, 5_000)).toBe(over);
    expect(play(over, BEATS, 5_000)).toBe(over);
  });

  it("ignores a second start while it is running", () => {
    const clock = runningFrom(0);
    expect(play(clock, BEATS, 4_000)).toBe(clock);
  });
});

describe("stepping", () => {
  it("goes to the start of the next beat and carries on from there", () => {
    const moved = step(runningFrom(0), BEATS, 1, 7_200);
    expect(moved).toMatchObject({ phase: "running", beatIndex: PROOF });
    expect(positionAt(moved, 7_200)).toBe(10_000);
    expect(settle(moved, BEATS, 7_200 + 18_000).beatIndex).toBe(BOARD);
  });

  it("goes back to the start of the beat before", () => {
    const moved = step(runningFrom(0), BEATS, -1, 30_000);
    expect(moved.beatIndex).toBe(PROOF);
    expect(positionAt(moved, 30_000)).toBe(10_000);
  });

  it("rewinds the first beat, because there is nothing before it", () => {
    const moved = step(runningFrom(0), BEATS, -1, 6_000);
    expect(moved.beatIndex).toBe(HOOK);
    expect(positionAt(moved, 6_000)).toBe(0);
  });

  it("stays ready or paused when the clock is standing still", () => {
    expect(step(AT_THE_TOP, BEATS, 1, 0)).toMatchObject({ phase: "ready", beatIndex: PROOF });
    const paused = pause(runningFrom(0), BEATS, 12_000);
    expect(step(paused, BEATS, 1, 50_000)).toMatchObject({
      phase: "paused",
      beatIndex: BOARD,
      runningSince: null,
    });
  });

  it("counts from where the pitch really is, not from where it was last seen", () => {
    // Started, then nobody looked for 40 seconds. The next step leaves the money beat.
    const moved = step(runningFrom(0), BEATS, 1, 40_000);
    expect(moved.beatIndex).toBe(ASK);
  });

  it("ends the pitch when stepping on from the last beat, and can step back into it", () => {
    const last = moveTo(runningFrom(0), BEATS, beatStartMs(ASK), 0);
    const over = step(last, BEATS, 1, 3_000);
    expect(over).toEqual(finish(BEATS));
    expect(step(over, BEATS, 1, 4_000)).toEqual(over);
    expect(step(over, BEATS, -1, 4_000)).toMatchObject({
      phase: "paused",
      beatIndex: ASK,
      positionMs: 50_000,
    });
  });
});

describe("running over", () => {
  it("leaves the last words up for a while, then finishes", () => {
    const clock = runningFrom(0);
    expect(settle(clock, BEATS, PITCH_MS)).toMatchObject({ phase: "overtime", beatIndex: ASK });
    expect(settle(clock, BEATS, PITCH_MS + OVERTIME_MS - 1).phase).toBe("overtime");
    expect(settle(clock, BEATS, PITCH_MS + OVERTIME_MS)).toEqual(finish(BEATS));
  });

  it("is over as soon as the caller stops the clock in overtime", () => {
    expect(pause(runningFrom(0), BEATS, PITCH_MS + 2_000)).toEqual(finish(BEATS));
  });

  it("runs normally again after stepping back out of overtime", () => {
    const moved = step(runningFrom(0), BEATS, -1, PITCH_MS + 2_000);
    expect(moved).toMatchObject({ phase: "running", beatIndex: MONEY, positionMs: 38_000 });
  });
});

describe("starting again", () => {
  it("keeps running when it was running", () => {
    const again = restart(runningFrom(0), BEATS, 33_000);
    expect(again).toMatchObject({ phase: "running", beatIndex: HOOK });
    expect(positionAt(again, 34_000)).toBe(1_000);
  });

  it("waits at the top when it was paused or finished", () => {
    expect(restart(pause(runningFrom(0), BEATS, 20_000), BEATS, 25_000)).toBe(AT_THE_TOP);
    expect(restart(finish(BEATS), BEATS, 25_000)).toBe(AT_THE_TOP);
  });
});

describe("a tab whose timers were held back", () => {
  it("lands on the right beat after sleeping through several", () => {
    expect(settle(runningFrom(0), BEATS, 41_234)).toMatchObject({
      phase: "running",
      beatIndex: MONEY,
    });
  });

  it("is finished if it slept through the end", () => {
    expect(settle(runningFrom(0), BEATS, 10 * 60_000)).toEqual(finish(BEATS));
  });

  it("never runs backwards if the clock reading does", () => {
    expect(positionAt(runningFrom(5_000), 4_000)).toBe(0);
  });
});
