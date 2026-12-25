// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BudgetBar, describeBudget } from "@/components/ui/budget-bar";
import "./support";

const BUDGET = { budgetCents: 26_000_00 };

describe("describeBudget", () => {
  it("says what is committed, and whose it is when asked", () => {
    expect(describeBudget({ ...BUDGET, committedCents: 13_000_00 })).toBe("$13,000.00 of $26,000 committed (50%).");
    expect(describeBudget({ ...BUDGET, committedCents: 0, label: "Procurement Agent" })).toBe(
      "Procurement Agent: $0.00 of $26,000 committed (0%).",
    );
  });

  it("adds what is waiting, and whether it would go over", () => {
    expect(describeBudget({ ...BUDGET, committedCents: 13_000_00, waitingCents: 4_800_00 })).toBe(
      "$13,000.00 of $26,000 committed (50%). $4,800.00 waiting for review.",
    );
    expect(describeBudget({ ...BUDGET, committedCents: 21_340_00, waitingCents: 4_800_00 })).toBe(
      "$21,340.00 of $26,000 committed (82%). $4,800.00 waiting for review, which would go $140.00 over.",
    );
  });

  it("says by how much the budget is already over", () => {
    expect(describeBudget({ ...BUDGET, committedCents: 27_300_00, waitingCents: 100_00 })).toBe(
      "$27,300.00 of $26,000 committed (105%). Over budget by $1,300.00. $100.00 waiting for review.",
    );
  });

  it("does not divide by an empty budget", () => {
    expect(describeBudget({ budgetCents: 0, committedCents: 0 })).toBe("$0.00 of $0 committed.");
  });
});

describe("BudgetBar", () => {
  /** The width of each part, in percent, in order. */
  const parts = () => {
    const bar = screen.getByRole("img").firstElementChild!;
    return [...bar.children].map((part) => parseFloat((part as HTMLElement).style.width));
  };
  const total = (widths: number[]) => Math.round(widths.reduce((sum, width) => sum + width, 0));

  it("is a picture with the figures as its name", () => {
    render(<BudgetBar {...BUDGET} committedCents={13_000_00} label="Procurement Agent" />);
    expect(screen.getByRole("img", { name: /^Procurement Agent: \$13,000\.00 of \$26,000/ })).toBeInTheDocument();
  });

  it("shares the budget between committed, waiting and left", () => {
    render(<BudgetBar {...BUDGET} committedCents={13_000_00} waitingCents={6_500_00} />);
    expect(parts()).toEqual([50, 25, 25]);
  });

  it("splits waiting spend at the budget, and always fills its width", () => {
    render(<BudgetBar {...BUDGET} committedCents={20_800_00} waitingCents={10_400_00} />);
    const widths = parts();
    expect(widths).toHaveLength(3);
    expect(widths[1]).toBeCloseTo(widths[2]);
    expect(total(widths)).toBe(100);
  });

  it("shows committed spend past the budget as its own part, before anything waiting", () => {
    render(<BudgetBar {...BUDGET} committedCents={31_200_00} waitingCents={5_200_00} />);
    const widths = parts();
    expect(widths).toHaveLength(3);
    expect(widths[1]).toBeCloseTo(widths[2]);
    expect(total(widths)).toBe(100);
  });

  it("draws an empty bar for an agent that has spent nothing", () => {
    render(<BudgetBar {...BUDGET} committedCents={0} />);
    expect(parts()).toEqual([100]);
  });
});
