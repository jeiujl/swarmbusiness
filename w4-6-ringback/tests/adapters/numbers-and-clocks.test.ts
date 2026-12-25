import { describe, expect, it } from "vitest";
import { maskNumber, optOutWord, toE164, toShopClock } from "@/adapters";
import type { E164 } from "@/adapters";

const number = (typed: string) => toE164(typed) as E164;

describe("toE164", () => {
  it.each([
    "+14165550127",
    "4165550127",
    "14165550127",
    "(416) 555-0127",
    "416.555.0127",
    " +1 416-555-0127 ",
  ])("reads %j", (typed) => {
    expect(toE164(typed)).toBe("+14165550127");
  });

  it("keeps other countries as they are", () => {
    expect(toE164("+44 20 7946 0127")).toBe("+442079460127");
  });

  it.each([
    "",
    "anonymous",
    "911",
    "555-0127",
    "+1416555012",
    "116-555-0127",
    "416-•••-••27",
    "+0123456789",
  ])("turns %j down", (typed) => {
    expect(toE164(typed)).toBeNull();
  });
});

describe("maskNumber", () => {
  it("shows the area code and the last two digits, like the call log", () => {
    expect(maskNumber(number("416-555-0127"))).toBe("416-•••-••27");
  });

  it("gives less away for a number from elsewhere", () => {
    expect(maskNumber(number("+44 20 7946 0127"))).toBe("•••-•••-••27");
  });
});

describe("optOutWord", () => {
  it.each(["STOP", "stop", " Stop. ", "STOP!!", "stop all", "Unsubscribe", "opt-out", "ARRÊT"])(
    "takes %j for a stop",
    (body) => {
      expect(optOutWord(body)).toBe("stop");
    },
  );

  it("knows the way back in, and a call for help", () => {
    expect(optOutWord("START")).toBe("start");
    expect(optOutWord("HELP!!")).toBe("help");
  });

  it.each(["", "please stop texting me", "how do i stop the water", "it wont stop", "yes", "🛑"])(
    "leaves %j to the conversation",
    (body) => {
      expect(optOutWord(body)).toBeNull();
    },
  );
});

describe("toShopClock", () => {
  // Past dates for the western zones: their rules changed in 2026 and not every machine knows it yet.
  it("tells the time on the shop's own wall, whatever zone the server is in", () => {
    expect(toShopClock("2026-12-26T00:42:10Z", "America/Toronto")).toBe("2026-12-25T19:42:10");
    expect(toShopClock("2025-12-26T02:42:10.000Z", "America/Edmonton")).toBe("2025-12-25T19:42:10");
    expect(toShopClock("2025-12-26T03:42:10Z", "America/Vancouver")).toBe("2025-12-25T19:42:10");
  });

  it("knows about summer time", () => {
    expect(toShopClock("2026-07-15T23:42:10Z", "America/Toronto")).toBe("2026-07-15T19:42:10");
  });

  it("writes midnight as 00, not 24", () => {
    expect(toShopClock("2026-12-25T05:00:00Z", "America/Toronto")).toBe("2026-12-25T00:00:00");
  });
});
