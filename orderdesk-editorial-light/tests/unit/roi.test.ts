import { beforeEach, describe, expect, it } from "vitest";
import {
  chooseStart,
  dropping,
  editInputs,
  resetCalculator,
  setCompany,
  useCalculator,
} from "@/components/roi/roi-state";
import {
  breakEven,
  calculate,
  payback,
  rounded,
  sensitivity,
  type FieldId,
  type RoiInputs,
} from "@/lib/roi";
import { FIELDS, FIELD_IDS, fieldValue, fitted, fromParams, toParams, withNumbers } from "@/lib/roi-fields";
import { defaultsFor, STARTS, withEdits } from "@/lib/roi-sources";
import { plainText, workings } from "@/lib/roi-workings";

/** Round numbers, so every figure below can be checked in your head. */
const BASE: RoiInputs = {
  requestsPerDay: 40,
  linesPerRequest: 8,
  minutesPerLine: 2,
  minutesPerRequest: 1,
  hourlyCost: 40,
  averageOrder: 1000,
  grossMargin: 30,
  winRate: 40,
  lostToFaster: 5,
  linesUnderFloor: 5,
  pointsLost: 4,
  workingDays: 250,
  monthlyPrice: null,
  cautious: false,
};
const change = (inputs: Partial<RoiInputs>) => ({ ...BASE, ...inputs });

describe("a year, by hand", () => {
  const result = calculate(BASE);

  it("counts hours from the minutes saved on each request", () => {
    // 10,000 requests, 16 minutes by hand, 1 now: 15 saved is 2,500 hours at $40.
    expect(result.requests).toBe(10_000);
    expect(result.hours).toEqual({ byHand: 16, saved: 15, hours: 2500, value: 100_000 });
  });

  it("wins back late requests at the usual rate, not all of them", () => {
    // 500 late, 200 won, $200,000 in sales at 30%.
    expect(result.first).toEqual({ late: 500, orders: 200, sales: 200_000, full: 60_000, value: 60_000 });
  });

  it("keeps margin only on what is won today", () => {
    // 4,000 orders, $4,000,000, $200,000 of it under the floor by 4 points.
    expect(result.margin).toEqual({ orders: 4000, sales: 4_000_000, under: 200_000, full: 8000, value: 8000 });
  });

  it("adds up", () => expect(result.total).toBe(168_000));
});

describe("no dollar is counted twice", () => {
  const part = (inputs: RoiInputs) => {
    const { hours, first, margin } = calculate(inputs);
    return { hours: hours.value, first: first.value, margin: margin.value };
  };
  const base = part(BASE);

  it.each<[FieldId, (keyof typeof base)[]]>([
    ["minutesPerLine", ["hours"]],
    ["linesPerRequest", ["hours"]],
    ["minutesPerRequest", ["hours"]],
    ["hourlyCost", ["hours"]],
    ["lostToFaster", ["first"]],
    ["grossMargin", ["first"]],
    ["linesUnderFloor", ["margin"]],
    ["pointsLost", ["margin"]],
    ["averageOrder", ["first", "margin"]],
    ["winRate", ["first", "margin"]],
    ["requestsPerDay", ["hours", "first", "margin"]],
    ["workingDays", ["hours", "first", "margin"]],
  ])("%s moves only the parts it belongs to", (id, moves) => {
    const after = part({ ...BASE, [id]: BASE[id] * 1.5 });
    const moved = (Object.keys(base) as (keyof typeof base)[]).filter((k) => after[k] !== base[k]);
    expect(moved).toEqual(moves);
  });

  it("leaves orders won back out of the margin kept", () => {
    const none = calculate(change({ lostToFaster: 0 }));
    expect(none.margin).toEqual(calculate(BASE).margin);
  });
});

describe("edges", () => {
  it("never pays for getting slower", () => {
    const slower = calculate(change({ minutesPerRequest: 20 }));
    expect(slower.hours).toMatchObject({ saved: 0, hours: 0, value: 0 });
  });

  it("is zero, not NaN, with nothing entered", () => {
    const nothing = Object.fromEntries(FIELD_IDS.map((id) => [id, 0]));
    const result = calculate({ ...BASE, ...nothing });
    expect(result.total).toBe(0);
    expect(rounded(result).total).toBe(0);
    expect(payback({ ...BASE, ...nothing, monthlyPrice: 500 })).toMatchObject({ needed: Infinity });
  });

  it("halves only the parts that depend on customers", () => {
    const careful = calculate(change({ cautious: true }));
    expect(careful.hours.value).toBe(100_000);
    expect(careful.first.value).toBe(30_000);
    expect(careful.margin.value).toBe(4000);
    expect(careful.first.full).toBe(60_000);
  });
});

describe("rounding", () => {
  it("happens once, and the statement foots", () => {
    for (let requestsPerDay = 1; requestsPerDay < 300; requestsPerDay += 7) {
      const { hours, first, margin, total, step } = rounded(
        calculate(change({ requestsPerDay, averageOrder: 733, grossMargin: 27.5, hourlyCost: 37 })),
      );
      expect(hours + first + margin).toBe(total);
      expect([hours, first, margin].every((value) => value % step === 0)).toBe(true);
    }
  });

  it("stays within one step per part of the exact total", () => {
    const inputs = change({ averageOrder: 733, hourlyCost: 37, requestsPerDay: 43 });
    const exact = calculate(inputs).total;
    const shown = rounded(calculate(inputs));
    expect(Math.abs(shown.total - exact)).toBeLessThanOrEqual(1.5 * shown.step);
  });
});

describe("what would have to be true", () => {
  const priced = change({ monthlyPrice: 1400 });

  it("says nothing about payback without a price", () => expect(payback(BASE)).toBeNull());

  it("works out payback from the price", () => {
    // $16,800 a year against $168,000: a tenth of it, or 25 of 250 days.
    expect(payback(priced)).toMatchObject({ yearly: 16_800, net: 151_200 });
    expect(payback(priced)!.needed).toBeCloseTo(0.1);
    expect(payback(priced)!.days).toBeCloseTo(25);
    // 10,000 requests at $40 an hour: each minute saved is worth $6,667 a year.
    expect(payback(priced)!.minutes).toBeCloseTo(2.52);
  });

  it("finds where each input stops paying", () => {
    const at = breakEven(priced, "requestsPerDay")!;
    expect(at).toBeCloseTo(4);
    expect(calculate({ ...priced, requestsPerDay: at }).total).toBeCloseTo(16_800, 3);
  });

  it("knows when an input cannot sink it alone", () => {
    expect(breakEven(priced, "lostToFaster")).toBeNull();
    expect(breakEven(priced, "minutesPerRequest")).toBeNull();
  });

  it("works for the input where less is better", () => {
    const dear = change({ monthlyPrice: 9000 });
    const at = breakEven(dear, "minutesPerRequest")!;
    expect(at).toBeGreaterThan(BASE.minutesPerRequest);
    expect(calculate({ ...dear, minutesPerRequest: at }).total).toBeCloseTo(108_000, 3);
  });

  it("gives no break-even when it does not pay as entered", () => {
    expect(breakEven(change({ monthlyPrice: 20_000 }), "requestsPerDay")).toBeNull();
  });

  it("ranks inputs by how far they move the total", () => {
    const swings = sensitivity(BASE);
    expect(swings[0].id).toBe("requestsPerDay");
    expect(swings[0]).toMatchObject({ lower: 126_000, higher: 210_000 });
    const sizes = swings.map(({ lower, higher }) => Math.abs(higher - lower));
    expect(sizes).toEqual([...sizes].sort((a, b) => b - a));
    expect(swings.map(({ id }) => id)).not.toContain("workingDays");
  });
});

/** "$1,234 in sales" as 1234, "7.5 min" as 7.5. */
const read = (text: string) => Number(text.replace(/[$,]/g, "").match(/\d+(\.\d+)?/)![0]);

/** Works a printed step out again from nothing but what is printed. */
function redo(step: string): number {
  const [head, ...rest] = step.split(/ (?=[×−÷] )/);
  return rest.reduce((total, piece) => {
    const value = piece.includes("%") || /pts/.test(piece) ? read(piece) / 100 : read(piece);
    if (piece.startsWith("×")) return total * value;
    return piece.startsWith("÷") ? total / value : total - value;
  }, read(head));
}

describe("the working on the page", () => {
  const cases: RoiInputs[] = [
    BASE,
    change({ cautious: true }),
    ...STARTS.map(({ id }) => withEdits(defaultsFor(id, null), {})),
    change({ requestsPerDay: 33, linesPerRequest: 7.4, minutesPerLine: 1.7, minutesPerRequest: 2.3, averageOrder: 640, winRate: 34, grossMargin: 27.5 }),
  ];

  it.each(cases.map((inputs, i) => [i, inputs] as const))("checks out by hand (%i)", (_, inputs) => {
    for (const part of workings(inputs)) {
      for (const { of, gives } of part.steps) {
        const text = plainText(of);
        if (/^(Cautious|Rounded)/.test(text)) continue;
        const [again, printed] = [redo(text), read(gives)];
        // Off by the rounding of what is printed, and never by more.
        expect(Math.abs(again - printed), `${text} = ${gives}`).toBeLessThanOrEqual(
          Math.max(0.6, printed * 0.006),
        );
      }
    }
  });

  it("ends each part on the figure in the statement", () => {
    for (const inputs of cases) {
      const shown = rounded(calculate(inputs));
      for (const part of workings(inputs)) {
        expect(part.value).toBe(shown[part.id]);
        expect(read(part.steps.at(-1)!.gives)).toBe(part.value);
      }
    }
  });

  it("prints every input it uses as something that can be changed", () => {
    const used = workings(BASE).flatMap(({ steps }) =>
      steps.flatMap(({ of }) => of.flatMap((token) => (typeof token === "string" ? [] : [token.field]))),
    );
    expect(new Set(used)).toEqual(new Set(FIELD_IDS));
  });
});

describe("links", () => {
  it("carry every input there and back", () => {
    const inputs = change({ monthlyPrice: 950, cautious: true, linesPerRequest: 7.4 });
    const link = fromParams(new URLSearchParams(toParams(inputs, " Northside Supply ").toString()));
    expect(link).toEqual({ inputs, company: "Northside Supply" });
  });

  it("have a name of their own for every field", () => {
    expect(new Set(FIELD_IDS.map((id) => FIELDS[id].param)).size).toBe(FIELD_IDS.length);
  });

  it("ignore what they cannot read and hold numbers to their limits", () => {
    const link = fromParams(new URLSearchParams("requests=abc&win=900&lines=-4&margin=31&price=0"));
    expect(link!.inputs).toEqual({ winRate: 100, grossMargin: 31, cautious: false });
  });

  it("are not ours without a number in them", () => {
    expect(fromParams(new URLSearchParams("pitch=cold&for=Someone"))).toBeNull();
  });

  it("replace our numbers in an address and leave the rest of it alone", () => {
    const ours = { inputs: change({ requestsPerDay: 90 }), company: "Dorsey Electric" };
    const says = withNumbers("?requests=12&price=500&cautious=yes&for=Someone&pitch=cold", ours);
    const params = new URLSearchParams(says);
    expect(fromParams(params)).toEqual({
      inputs: { ...ours.inputs, monthlyPrice: undefined },
      company: "Dorsey Electric",
    });
    expect(params.getAll("requests")).toEqual(["90"]);
    expect(params.get("pitch")).toBe("cold");
    expect(withNumbers(says, null)).toBe("?pitch=cold");
    expect(withNumbers("?requests=12&for=Someone", null)).toBe("");
  });
});

describe("numbers somebody typed", () => {
  beforeEach(resetCalculator);
  const typed = () => useCalculator.getState();

  it("come back when starting over took them away", () => {
    editInputs({ requestsPerDay: 90, monthlyPrice: 800 });
    setCompany("Dorsey Electric");
    const undo = dropping(resetCalculator)!;
    expect(typed()).toMatchObject({ edits: {}, company: "" });
    undo();
    expect(typed()).toMatchObject({ edits: { requestsPerDay: 90, monthlyPrice: 800 }, company: "Dorsey Electric" });
  });

  it("come back when another size of house replaced them", () => {
    editInputs({ requestsPerDay: 90, monthlyPrice: 800 });
    const undo = dropping(() => chooseStart("house"))!;
    expect(typed()).toMatchObject({ start: "house", edits: { monthlyPrice: 800 } });
    undo();
    expect(typed()).toMatchObject({ start: "regional", edits: { requestsPerDay: 90, monthlyPrice: 800 } });
  });

  it("come back even when an older undo wrote over them", () => {
    editInputs({ requestsPerDay: 41 });
    const older = dropping(resetCalculator)!;
    editInputs({ requestsPerDay: 90 });
    const newer = dropping(older)!;
    expect(typed().edits).toEqual({ requestsPerDay: 41 });
    newer();
    expect(typed().edits).toEqual({ requestsPerDay: 90 });
  });

  it("are not spoken of when there were none", () => {
    editInputs({ monthlyPrice: 800, cautious: true });
    expect(dropping(() => chooseStart("counter"))).toBeNull();
    resetCalculator();
    expect(dropping(resetCalculator)).toBeNull();
  });
});

describe("fields", () => {
  it("read well inside a sentence", () => {
    expect(fieldValue("minutesPerLine", 2)).toBe("2 min");
    expect(fieldValue("grossMargin", 27.5)).toBe("27.5%");
    expect(fieldValue("averageOrder", 1150)).toBe("$1,150");
    expect(fieldValue("linesPerRequest", 7.4)).toBe("7.4");
  });

  it("round to what they can show", () => {
    expect(fitted("linesPerRequest", 7.4444)).toBe(7.4);
    expect(fitted("requestsPerDay", 12.6)).toBe(13);
    expect(fitted("winRate", 140)).toBe(100);
  });

  it("start inside their own limits, for every size of house", () => {
    for (const { id: start } of STARTS) {
      const { inputs, sources } = defaultsFor(start, null);
      for (const id of FIELD_IDS) {
        expect(inputs[id]).toBe(fitted(id, inputs[id]));
        expect(inputs[id]).toBeGreaterThanOrEqual(FIELDS[id].slider[0]);
        expect(inputs[id]).toBeLessThanOrEqual(FIELDS[id].slider[1]);
        expect(sources[id].note.length).toBeGreaterThan(10);
      }
    }
  });
});
