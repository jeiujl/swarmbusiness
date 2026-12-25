// @vitest-environment jsdom
import { act, cleanup, createEvent, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ChartPanel } from "@/components/charts/chart-panel";
import { ColumnChart } from "@/components/charts/column-chart";
import { ColumnDrawing, placeWords } from "@/components/charts/column-drawing";
import { RankedBars } from "@/components/charts/ranked-bars";
import { gridlines, RAMP, shadeFor, shades } from "@/components/charts/scale";
import { SplitBars } from "@/components/charts/split-bars";
import { outline, WeekChart } from "@/components/charts/week-chart";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const CALLS = ["missed call", "missed calls"] as const;
const HOURS = [
  { label: "After hours", fill: "var(--color-series-after)" },
  { label: "Business hours", fill: "var(--color-series-open)" },
];

describe("gridlines", () => {
  it("are whole numbers from zero to the largest value, five at the most", () => {
    expect(gridlines(0)).toEqual([0, 1]);
    expect(gridlines(3)).toEqual([0, 1, 2, 3]);
    expect(gridlines(5)).toEqual([0, 2, 4, 6]);
    expect(gridlines(8)).toEqual([0, 2, 4, 6, 8]);
    expect(gridlines(42)).toEqual([0, 20, 40, 60]);
    for (let most = 0; most <= 2500; most += 1) {
      const lines = gridlines(most);
      expect(lines.length, String(most)).toBeLessThanOrEqual(5);
      expect(lines.at(-1), String(most)).toBeGreaterThanOrEqual(most);
      expect(lines.every(Number.isInteger)).toBe(true);
    }
  });
});

describe("shades", () => {
  it("cover every count from one to the most without a gap or an overlap", () => {
    for (let most = 1; most <= 60; most += 1) {
      const scale = shades(most);
      expect(scale.length).toBeLessThanOrEqual(RAMP.length);
      expect([scale[0]?.from, scale.at(-1)?.to]).toEqual([1, most]);
      scale.slice(1).forEach((shade, index) => {
        expect(shade.from).toBe((scale[index]?.to ?? 0) + 1);
      });
      expect(new Set(scale.map((shade) => shade.fill)).size).toBe(scale.length);
    }
  });

  it("leave nothing at all without a shade, and keep the darkest for a real difference", () => {
    expect(shades(0)).toEqual([]);
    expect(shadeFor(0, shades(5))).toBeNull();
    expect(shades(1)[0]?.fill).not.toBe(RAMP.at(-1));
    expect(shades(2).at(-1)?.fill).not.toBe(RAMP.at(-1));
    expect(shadeFor(5, shades(5))).toBe(RAMP.at(-1));
  });
});

describe("the outline of a week", () => {
  const day = { from: 8, to: 18 };
  const length = (lines: ReturnType<typeof outline>, way: "across" | "down") =>
    lines
      .filter((line) => (line.y1 === line.y2) === (way === "across"))
      .reduce((sum, line) => sum + (line.x2 - line.x1) + (line.y2 - line.y1), 0);

  it("goes once around days that share their hours", () => {
    const lines = outline([day, day, day, day, day, null, null]);
    expect(length(lines, "across")).toBe(10);
    expect(length(lines, "down")).toBe(20);
  });

  it("steps where one day opens later or closes earlier", () => {
    const lines = outline([day, { from: 9, to: 14 }]);
    // The left side, one hour of a later start, four of an earlier end, the right side.
    expect(length(lines, "down")).toBe(10 + 1 + 4 + 5);
  });

  it("draws nothing for a week without open doors", () => {
    expect(outline([null, null, null, null, null, null, null])).toEqual([]);
  });
});

function Days({ count = 5 }: { count?: number }) {
  return (
    <ColumnChart
      unit={CALLS}
      series={HOURS}
      linkLabel="Open these calls"
      columns={Array.from({ length: count }, (_, index) => ({
        id: String(index),
        title: `Day ${index + 1}`,
        values: [index, 1],
        href: `/calls?day=${index + 1}`,
      }))}
    />
  );
}
const markOf = (day: number) => screen.getByRole("link", { name: new RegExp(`^Day ${day}:`) });
/** The tooltip, which screen readers skip because the mark says the same. */
const tooltip = () => document.querySelector(".fixed[aria-hidden]")?.textContent ?? null;

describe("ColumnChart", () => {
  it("says each column in words", () => {
    render(<Days count={2} />);
    expect(screen.getAllByRole("link").map((mark) => mark.getAttribute("aria-label"))).toEqual([
      "Day 1: 1 missed call, 0 after hours and 1 business hours.",
      "Day 2: 2 missed calls, 1 after hours and 1 business hours.",
    ]);
  });

  it("is one tab stop on the newest column, with arrows inside it", () => {
    render(<Days />);
    const stop = () =>
      [...document.querySelectorAll("li a")].filter((mark) => mark.matches("[tabindex='0']"));
    expect(stop()).toEqual([markOf(5)]);

    act(() => markOf(5).focus());
    expect(tooltip()).toBe("Day 55missed calls4after hours1business hoursOpen these calls");
    fireEvent.keyDown(markOf(5), { key: "ArrowLeft" });
    expect(document.activeElement).toBe(markOf(4));
    expect(stop()).toEqual([markOf(4)]);
    fireEvent.keyDown(markOf(4), { key: "Home" });
    expect(document.activeElement).toBe(markOf(1));
    fireEvent.keyDown(markOf(1), { key: "ArrowLeft" });
    expect(document.activeElement).toBe(markOf(1));
    fireEvent.keyDown(markOf(1), { key: "End" });
    expect(document.activeElement).toBe(markOf(5));

    fireEvent.keyDown(markOf(5), { key: "Escape" });
    expect(tooltip()).toBeNull();
    expect(document.activeElement).toBe(markOf(5));
  });

  it("leaves up, down and shortcuts to the browser", () => {
    render(<Days />);
    act(() => markOf(5).focus());
    for (const press of [
      { key: "ArrowDown" },
      { key: "ArrowUp" },
      { key: "ArrowLeft", altKey: true },
    ]) {
      const event = createEvent.keyDown(markOf(5), press);
      fireEvent(markOf(5), event);
      expect(event.defaultPrevented, JSON.stringify(press)).toBe(false);
    }
    expect(document.activeElement).toBe(markOf(5));
  });

  it("keeps a tab stop when the period gets shorter", () => {
    const { rerender } = render(<Days count={30} />);
    act(() => markOf(30).focus());
    rerender(<Days count={7} />);
    const stops = screen.getAllByRole("link").filter((mark) => mark.tabIndex === 0);
    expect(stops).toEqual([markOf(7)]);
  });

  it("shows the numbers to a finger first, and gives it a large link", () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 100, 100),
    );
    render(<Days />);
    const plot = markOf(1).closest("ul");
    if (!plot) throw new Error("The marks sit in a list.");
    // The finger is over the fourth of five columns, whatever thin mark it was aimed at.
    const down = createEvent.pointerDown(plot, { bubbles: true });
    Object.defineProperties(down, {
      pointerType: { value: "touch" },
      clientX: { value: 70 },
      clientY: { value: 50 },
    });
    fireEvent(plot, down);
    const tap = createEvent.click(markOf(4));
    fireEvent(markOf(4), tap);
    expect(tap.defaultPrevented).toBe(true);
    const link = screen.getByRole("link", { name: "Open these calls" });
    expect(link.getAttribute("href")).toBe("/calls?day=4");

    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("link", { name: "Open these calls" })).toBeNull();
  });

  it("has no link where there is nothing to open", () => {
    render(
      <ColumnChart
        unit={CALLS}
        series={HOURS}
        columns={[{ id: "a", title: "Sunday, December 20", values: [0, 0] }]}
      />,
    );
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByRole("img").getAttribute("aria-label")).toBe(
      "Sunday, December 20: no missed calls.",
    );
  });
});

describe("the words of two guides", () => {
  const PLOT = 272;
  const wide = (words: string) => 7 + words.length * 5.6;

  it("never have a line running through them on the narrowest phone, and stay on the panel", () => {
    const bins = 17;
    for (let half = 1; half < bins; half += 1) {
      for (let most = half + 1; most <= bins; most += 1) {
        const placed = placeWords(
          [
            { at: half, words: "Half within 8 s" },
            { at: most, words: "9 in 10 within 14 s" },
          ],
          bins,
        ).map(({ guide, row, side }) => {
          const x = (guide.at / bins) * PLOT;
          const reach = wide(guide.words);
          return {
            x,
            row,
            from: side === "left" ? x - reach : x,
            to: side === "left" ? x : x + reach,
          };
        });
        const [first, second] = placed as [(typeof placed)[number], (typeof placed)[number]];
        for (const [words, line] of [
          [first, second],
          [second, first],
        ] as const) {
          // A line reaches down from its own row, so only words on a lower row can be in its way.
          const crossed = words.row > line.row && line.x > words.from && line.x < words.to;
          expect(crossed, `${half} and ${most}`).toBe(false);
          // To the left are the axis labels, 28 px, and on both sides the padding of the panel.
          expect(words.from, `${half} and ${most}`).toBeGreaterThan(-28 - 16);
          expect(words.to, `${half} and ${most}`).toBeLessThan(PLOT + 16);
        }
        expect(first.row).not.toBe(second.row);
      }
    }
  });
});

describe("ColumnDrawing", () => {
  it("is one picture with a sentence for a name, and prints its largest number", () => {
    render(
      <ColumnDrawing
        label="Missed calls by day. 7 calls in all."
        series={HOURS}
        columns={[
          { id: "a", title: "Mon", tick: "Mon 21", values: [1, 1] },
          { id: "b", title: "Tue", tick: "Tue 22", values: [2, 3] },
        ]}
      />,
    );
    const picture = screen.getByRole("img", { name: "Missed calls by day. 7 calls in all." });
    expect(picture.textContent).toContain("5");
    expect(picture.textContent).toContain("Tue 22");
    expect(screen.queryByRole("link")).toBeNull();
  });
});

describe("WeekChart", () => {
  const days = ["Monday", "Tuesday", "Wednesday"].map((name, column) => ({
    name,
    tick: name.slice(0, 3),
    open: { from: 9, to: 10 },
    values: [0, column === 1 ? 4 : 1],
  }));
  const hours = [
    { hour: 9, tick: "9 AM", name: "9 AM to 10 AM" },
    { hour: 10, tick: "10 AM", name: "10 AM to 11 AM" },
  ];
  const cell = (name: string) => screen.getByRole("gridcell", { name });

  it("starts on the busiest hour and moves in both directions, up to the edge", () => {
    render(<WeekChart label="Missed calls" unit={CALLS} hours={hours} days={days} />);
    const peak = cell("Tuesday, 10 AM to 11 AM: 4 missed calls");
    expect(peak.tabIndex).toBe(0);
    expect(screen.getAllByRole("gridcell").filter((one) => one.tabIndex === 0)).toEqual([peak]);

    act(() => peak.focus());
    expect(tooltip()).toBe("Tuesday, 10 AM to 11 AM4missed calls");
    fireEvent.keyDown(peak, { key: "ArrowDown" });
    expect(document.activeElement).toBe(peak);
    fireEvent.keyDown(peak, { key: "ArrowUp" });
    const above = cell("Tuesday, 9 AM to 10 AM: no missed calls");
    expect(document.activeElement).toBe(above);
    fireEvent.keyDown(above, { key: "End" });
    expect(document.activeElement).toBe(cell("Wednesday, 9 AM to 10 AM: no missed calls"));
  });

  it("prints the largest number, unless several hours share it", () => {
    const printed = (values: number[][]) => {
      const week = days.map((day, column) => ({ ...day, values: values[column] ?? [] }));
      render(<WeekChart label="Missed calls" unit={CALLS} hours={hours} days={week} />);
      const numbers = [...document.querySelectorAll("text.font-semibold")];
      cleanup();
      return numbers.map((number) => number.textContent);
    };
    expect(
      printed([
        [0, 1],
        [4, 0],
        [2, 3],
      ]),
    ).toEqual(["4"]);
    expect(
      printed([
        [0, 4],
        [4, 0],
        [2, 3],
      ]),
    ).toEqual([]);
    expect(
      printed([
        [0, 1],
        [0, 0],
        [0, 0],
      ]),
    ).toEqual([]);
  });

  it("can be walked through when there is nothing in it", () => {
    const empty = days.map((day) => ({ ...day, open: null, values: [0, 0] }));
    render(<WeekChart label="Missed calls" unit={CALLS} hours={hours} days={empty} />);
    expect(screen.getAllByRole("gridcell").filter((one) => one.tabIndex === 0)).toHaveLength(1);
    expect(screen.getByText("Shop open")).toBeTruthy();
  });
});

describe("bars", () => {
  it("say their whole row in one link", () => {
    render(
      <RankedBars
        label="Revenue"
        bars={[
          {
            id: "burst",
            label: "Burst pipe",
            value: 2600,
            figure: "$2,600",
            detail: "4 jobs",
            href: "/calls",
            linkLabel: "Open these calls",
          },
          { id: "none", label: "Toilet repair", value: 0, figure: "$0", detail: "1 job" },
        ]}
      />,
    );
    expect(screen.getByRole("link").textContent).toBe(
      "Burst pipe: $2,600, 4 jobs. Open these calls",
    );
    expect(
      screen.getAllByRole("listitem").map((row) => row.querySelectorAll("rect").length),
    ).toEqual([1, 0]);
  });

  it("split in two print both figures, also when one side is empty", () => {
    render(
      <SplitBars
        series={[HOURS[0]!, HOURS[1]!]}
        bars={[
          {
            id: "booked",
            label: "Booked jobs",
            parts: [
              { value: 0, figure: "0" },
              { value: 5, figure: "5" },
            ],
          },
          {
            id: "none",
            label: "Recovered revenue",
            parts: [
              { value: 0, figure: "$0" },
              { value: 0, figure: "$0" },
            ],
          },
        ]}
      />,
    );
    const text = document.body.textContent ?? "";
    expect(text).toContain("Booked jobs");
    expect(text).toMatch(/0.*5/);
    expect(document.body.innerHTML).not.toMatch(/NaN|Infinity/);
  });
});

describe("ChartPanel", () => {
  const table = {
    caption: "Missed calls by day",
    columns: [{ label: "Day" }, { label: "Missed" }],
    rows: [
      { id: "a", cells: ["Mon Dec 21", "2"], href: "/calls?day=a" },
      { id: "b", cells: ["Tue Dec 22", "0"] },
    ],
    total: ["Total", "2"],
  };

  it("swaps the chart for its table and back", () => {
    render(
      <ChartPanel title="Missed calls by day" table={table}>
        <p>The chart</p>
      </ChartPanel>,
    );
    expect(screen.queryByRole("table")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Show the numbers as a table" }));
    expect(screen.getByRole("table").textContent).toContain("Mon Dec 212");
    expect(screen.getByRole("link", { name: "Mon Dec 21" }).getAttribute("href")).toBe(
      "/calls?day=a",
    );
    expect(screen.getByText("The chart").closest(".invisible")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Show the chart" }));
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("says what is missing when there is nothing to draw", () => {
    render(
      <ChartPanel
        title="Recovered revenue"
        table={table}
        empty={{ title: "No booked jobs yet", children: "The first one shows up here." }}
      >
        <p>The chart</p>
      </ChartPanel>,
    );
    expect(screen.getByText("No booked jobs yet")).toBeTruthy();
    expect(screen.queryByText("The chart")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
