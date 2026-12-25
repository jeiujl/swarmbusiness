import { describe, expect, it } from "vitest";
import { clockReading } from "@/features/simulator/clock-words";
import { frameAt, type RunInput } from "@/lib/engine";
import { burstPipe, FRIDAY, makeSettings, NEVER, play, shop } from "../engine/fixtures";

/** What the clock reads `ms` into the burst pipe call. */
function readAt(ms: number, over: Partial<RunInput> = {}) {
  const run = play(over);
  return clockReading({ run, frame: frameAt(run, ms), usualSec: 8, shop });
}

/** Long after the first text went out. */
const LATER = 20_000;

/** The spans are kept in one piece with no-break spaces. */
const plain = (text: string) => text.replaceAll("\u00A0", " ");

describe("before a call", () => {
  it("says how fast this shop's texts normally go out", () => {
    expect(clockReading({ run: null, frame: null, usualSec: 8, shop })).toEqual({
      figure: "8 s",
      words: "is the usual wait for a first text at Northline, over the last 30 days.",
    });
  });

  it("claims nothing when there are no calls to go by", () => {
    expect(clockReading({ run: null, frame: null, usualSec: null, shop })).toEqual({
      figure: "0.0 s",
      words: "The clock starts the moment a call is missed.",
    });
  });
});

describe("during a call", () => {
  it("waits for the ringing to stop, counts, and freezes when the text goes out", () => {
    expect(readAt(1500)).toEqual({
      figure: "0.0 s",
      words: "on the clock. It starts when the ringing stops.",
    });
    expect(readAt(3000 + 3400).figure).toBe("3.4 s");
    expect(readAt(3000 + 8000).figure).toBe("8.0 s");
    expect(readAt(LATER).figure).toBe("8.0 s");
  });

  it("says how long the caller would have waited for the shop to open", () => {
    expect(plain(readAt(5000).words)).toBe("and counting. The shop opens in 12 h 18 m.");
    expect(plain(readAt(LATER).words)).toBe("to text back. The shop opens in 12 h 18 m.");
  });

  it("names the day when opening time is more than a day away", () => {
    expect(readAt(LATER, { demoDay: FRIDAY }).words).toBe(
      "to text back. The shop opens at 8:00 AM Monday.",
    );
  });

  it("talks about the crew while the shop is open", () => {
    const scenario = { ...burstPipe, missedAt: "10:12:00" };
    expect(readAt(5000, { scenario }).words).toBe("and counting. The crew has its hands full.");
    expect(readAt(LATER, { scenario }).words).toBe(
      "to text back. Nobody on the crew had to put a tool down.",
    );
  });

  it("does not promise an opening time to a shop with no hours", () => {
    expect(readAt(LATER, { settings: makeSettings({ hours: NEVER }) }).words).toBe(
      "to text back. The office is closed.",
    );
  });
});
