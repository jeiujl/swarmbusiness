import { describe, expect, it } from "vitest";
import { perRequest, requestsADay } from "@/lib/roi-fields";
import { defaultsFor } from "@/lib/roi-sources";

describe("the minutes of a line, on a whole request", () => {
  const inputs = defaultsFor("regional", null).inputs;
  const said = (minutesPerLine: number, linesPerRequest: number) => perRequest({ ...inputs, minutesPerLine, linesPerRequest });

  it("are given in minutes a clock would show", () => {
    expect(said(2, 6.3)).toBe("That is 13 minutes for a request of 6.3 lines.");
    expect(said(0.5, 5)).toBe("That is 2.5 minutes for a request of 5 lines.");
    expect(said(1, 1)).toBe("That is 1 minute for a request of 1 line.");
  });

  it("goes with one request a day as one", () => {
    expect([requestsADay(1), requestsADay(40)]).toEqual(["1 request a day", "40 requests a day"]);
  });
});
